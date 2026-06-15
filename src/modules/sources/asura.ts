import { Page } from "puppeteer";
import { cluster } from "../queue/cluster";
import { queue } from "../queue/queue";
import { Task } from "../queue/queue";

const search_asurascans_task = async (task: Task, page: Page): Promise<unknown> => {
    return page.evaluate(() => {
        const links = Array.from(document.querySelectorAll('a[href^="/comics/"]'));
        const map = new Map<string, any>();

        links.forEach(link => {
            const url = link.getAttribute('href');
            if (!url || url.includes('/chapter/')) return;

            const fullUrl = url.startsWith('http') ? url : window.location.origin + url;
            const slug = url.split('/').pop() || '';

            if (!map.has(fullUrl)) {
                map.set(fullUrl, { name: '', url: fullUrl, slug, image: '', description: '', chapters: '' });
            }
            
            const data = map.get(fullUrl);
            const title = (link.querySelector('h3') as HTMLElement)?.innerText || (link.querySelector('h1') as HTMLElement)?.innerText;
            if (title) data.name = title;
            
            const img = link.querySelector('img')?.getAttribute('src');
            if (img) data.image = img;

            if (!data.name && (link as HTMLElement).innerText?.trim()) {
                data.name = (link as HTMLElement).innerText.trim().split('\n')[0];
            }
        });

        return Array.from(map.values()).filter(m => m.name);
    });
}

const details_asurascans_task = async (task: Task, page: Page): Promise<unknown> => {
    return page.evaluate(() => {
        const name = (document.querySelector('h1') as HTMLElement)?.innerText || '';
        const description = (document.querySelector('article p') as HTMLElement)?.innerText || '';
        const image = document.querySelector('main img')?.getAttribute('src') || '';
        
        const infoElements = Array.from(document.querySelectorAll('main div')) as HTMLElement[];
        let status = '';
        let type = '';
        let author = '';
        let artist = '';
        
        infoElements.forEach(el => {
            const text = el.innerText.toLowerCase();
            if (text.includes('status')) status = el.innerText.replace(/status/i, '').trim();
            if (text.includes('type')) type = el.innerText.replace(/type/i, '').trim();
        });

        const authorLink = document.querySelector('a[href*="author="]') as HTMLElement;
        if (authorLink) author = authorLink.innerText.trim();

        const artistLink = document.querySelector('a[href*="artist="]') as HTMLElement;
        if (artistLink) artist = artistLink.innerText.trim();

        const genres = Array.from(document.querySelectorAll('a[href*="genres="]')).map(a => (a as HTMLElement).innerText.trim());

        const chapterLinks = Array.from(document.querySelectorAll('a[href*="/chapter/"]'));
        const chapters = chapterLinks.map(link => {
            const url = link.getAttribute('href');
            const fullUrl = url?.startsWith('http') ? url : window.location.origin + url;
            const name = (link as HTMLElement).innerText.split('\n')[0].trim();
            const date = (link as HTMLElement).innerText.split('\n').pop()?.trim() || '';
            
            return { name, url: fullUrl, date };
        }).filter((c, i, self) => c.url && self.findIndex(t => t.url === c.url) === i);

        return {
            name,
            description,
            image,
            status,
            type,
            author,
            artist,
            genres,
            chapters
        };
    });
}

const chapter_asurascans_task = async (task: Task, page: Page): Promise<unknown> => {
    return page.evaluate(() => {
        const imgElements = Array.from(document.querySelectorAll('main img'));
        return imgElements
            .map(img => img.getAttribute('src'))
            .filter(src => src && (src.includes('asura-images') || src.includes('cdn')));
    });
}

const execute_asurascans_task = async (task: Task): Promise<void> => {
    const container = await cluster.wait_for_instance();
    const page = await container.instance.newPage();

    try {
        await page.goto(task.url, { waitUntil: 'networkidle2', timeout: 60000 });
        
        let resultData: any;
        switch (task.type) {
            case "search":
            case "latest":
                resultData = await search_asurascans_task(task, page);
                break;
            case "details":
                resultData = await details_asurascans_task(task, page);
                break;
            case "chapter":
            case "download":
                resultData = await chapter_asurascans_task(task, page);
                break;
            default:
                throw new Error(`Task type ${task.type} not supported`);
        }

        queue.updateStatus(task.id, {
            state: "COMPLETED",
            data: { error: false, data: resultData }
        });
    } catch (error: any) {
        console.error(`[AsuraScans] Task ${task.id} failed:`, error.message);
        queue.updateStatus(task.id, {
            state: "FAILED",
            data: { error: true, message: error.message }
        });
    } finally {
        await page.close();
        cluster.release(container);
    }
}

export { execute_asurascans_task }
