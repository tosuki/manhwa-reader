import { Page } from "puppeteer";
import { cluster } from "../queue/cluster";
import { queue } from "../queue/queue";
import { Task } from "../queue/queue";

const search_hivescans_task = async (task: Task, page: Page): Promise<unknown> => {
    return page.evaluate(() => {
        const grid = document.querySelector('main > div > div:last-child');
        if (!grid) return [];

        const cards = Array.from(grid.querySelectorAll('div > div:has(a[href^="/series/"])'));
        const map = new Map<string, any>();

        cards.forEach(card => {
            const link = card.querySelector('a[href^="/series/"]');
            const url = link?.getAttribute('href');
            if (!url || url.includes('/chapter-')) return;

            const fullUrl = url.startsWith('http') ? url : window.location.origin + url;
            const slug = url.split('/').filter(Boolean).pop() || '';

            if (!map.has(fullUrl)) {
                map.set(fullUrl, { name: '', url: fullUrl, slug, image: '', description: '', chapters: '' });
            }

            const data = map.get(fullUrl);
            const title = (card.querySelector('h1') as HTMLElement)?.innerText || (card.querySelector('h2') as HTMLElement)?.innerText || (link as HTMLElement)?.innerText;
            if (title) data.name = title.trim();

            const img = card.querySelector('img')?.getAttribute('src');
            if (img) data.image = img;
        });

        return Array.from(map.values()).filter(m => m.name);
    });
}

const details_hivescans_task = async (task: Task, page: Page): Promise<unknown> => {
    // Click Synopsis tab if needed to load it, but usually it might be in DOM
    await page.evaluate(() => {
        const tabs = Array.from(document.querySelectorAll('button[role="tab"]')) as HTMLElement[];
        const synopsisTab = tabs.find(t => t.innerText.includes('Synopsis'));
        if (synopsisTab) synopsisTab.click();
    });

    return page.evaluate(() => {
        const name = (document.querySelector('h1') as HTMLElement)?.innerText || '';
        const description = (document.querySelector('div[role="tabpanel"]') as HTMLElement)?.innerText 
                         || (document.querySelector('p:has(span:contains("Synopsis"))')?.parentElement?.innerText)
                         || '';
        
        const image = document.querySelector('main img[alt*="Cover of"]')?.getAttribute('src') || '';
        
        const infoElements = Array.from(document.querySelectorAll('main h1')) as HTMLElement[];
        let status = '';
        let type = '';
        
        infoElements.forEach(el => {
            const text = el.innerText.toLowerCase();
            const value = el.parentElement?.querySelector('p')?.innerText || el.parentElement?.innerText.replace(el.innerText, '').trim();
            if (text.includes('status')) status = value || '';
            if (text.includes('type')) type = value || '';
        });

        // Genres are usually tags
        const genres = Array.from(document.querySelectorAll('a[href*="genres="]')).map(a => (a as HTMLElement).innerText.trim());

        const chapterLinks = Array.from(document.querySelectorAll('a[href*="/chapter-"]'));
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
            author: '', // Harder to find on this layout sometimes
            artist: '',
            genres,
            chapters
        };
    });
}

const chapter_hivescans_task = async (task: Task, page: Page): Promise<unknown> => {
    return page.evaluate(() => {
        const imgElements = Array.from(document.querySelectorAll('figure img'));
        return imgElements
            .map(img => img.getAttribute('src'))
            .filter(src => src && (src.includes('hivetoon') || src.includes('cdn') || src.includes('wp-content')));
    });
}

const execute_hivescans_task = async (task: Task): Promise<void> => {
    const container = await cluster.wait_for_instance();
    const page = await container.instance.newPage();

    try {
        await page.goto(task.url, { waitUntil: 'networkidle2', timeout: 60000 });
        
        let resultData: any;
        switch (task.type) {
            case "search":
            case "latest":
                resultData = await search_hivescans_task(task, page);
                break;
            case "details":
                resultData = await details_hivescans_task(task, page);
                break;
            case "chapter":
            case "download":
                resultData = await chapter_hivescans_task(task, page);
                break;
            default:
                throw new Error(`Task type ${task.type} not supported`);
        }

        queue.updateStatus(task.id, {
            state: "COMPLETED",
            data: { error: false, data: resultData }
        });
    } catch (error: any) {
        console.error(`[HiveScans] Task ${task.id} failed:`, error.message);
        queue.updateStatus(task.id, {
            state: "FAILED",
            data: { error: true, message: error.message }
        });
    } finally {
        await page.close();
        cluster.release(container);
    }
}

export { execute_hivescans_task }
