import puppeteer from "puppeteer-extra"
import StealthPlugin from "puppeteer-extra-plugin-stealth"
import { Browser } from "puppeteer"
import { NullableAsync } from "../../types/utils"

puppeteer.use(StealthPlugin())

export type PuppeteerClusterConfig = {
    max_instances: number
    headless: boolean
}

export type PuppeteerContainer = {
    instance: Browser
    is_busy: boolean
    id: string
}

class PuppeteerCluster {
    private instances: PuppeteerContainer[] = []
    private config: PuppeteerClusterConfig = {
        max_instances: 5,
        headless: false,
    }

    private async create_instance(): Promise<PuppeteerContainer> {
        const browser = await puppeteer.launch({
            headless: this.config.headless as any,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        })

        const container: PuppeteerContainer = {
            instance: browser,
            is_busy: false,
            id: Math.random().toString(36).substring(7)
        }

        // Handle browser disconnect
        browser.on('disconnected', () => {
            console.warn(`Browser instance ${container.id} disconnected. Removing from cluster.`)
            this.instances = this.instances.filter(i => i.id !== container.id)
        })

        return container
    }

    async acquire(): NullableAsync<PuppeteerContainer> {
        let container = this.instances.find(i => !i.is_busy)

        if (!container && this.instances.length < this.config.max_instances) {
            container = await this.create_instance()
            this.instances.push(container)
        }

        if (container) {
            container.is_busy = true
            return container
        }

        return null
    }

    release(container: PuppeteerContainer): void {
        const found = this.instances.find(i => i.id === container.id)
        if (found) {
            found.is_busy = false
        }
    }

    async wait_for_instance(timeout_ms = 60000, retry_delay_ms = 500): Promise<PuppeteerContainer> {
        const started_at = Date.now()

        while (Date.now() - started_at < timeout_ms) {
            const instance = await this.acquire()
            if (instance) return instance
            await new Promise(r => setTimeout(r, retry_delay_ms))
        }

        throw new Error("Timeout waiting for a free puppeteer instance")
    }

    async shutdown(): Promise<void> {
        const jobs = this.instances.map(c => c.instance.close())
        await Promise.allSettled(jobs)
        this.instances = []
    }
}

export const cluster = new PuppeteerCluster()
