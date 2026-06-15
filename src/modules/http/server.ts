import fastify from "fastify"
import cors from "@fastify/cors"
import { z } from "zod"
import NodeCache from "node-cache"
import { queue } from "../queue/queue"
import { sourceRegistry } from "../sources/registry"

const app = fastify({
    logger: {
        level: 'info',
        transport: {
            target: 'pino-pretty'
        }
    }
})

// Initialize Cache (1 hour default TTL)
const appCache = new NodeCache({ stdTTL: 3600 });

app.register(cors, {
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    methods: ["GET", "POST", "PUT", "DELETE"]
})

// Domain Schemas
const GlobalSearchSchema = z.object({
    query: z.string().min(1)
})

const DetailsSchema = z.object({
    source: z.string(),
    slug: z.string().min(1)
})

const ChapterSchema = z.object({
    source: z.string(),
    mangaSlug: z.string().min(1),
    chapter: z.union([z.string(), z.number()])
})

// Routes
app.get("/", async () => ({ ok: true, version: "2.2.0 (Cached & Optimized)" }))

/**
 * Global Search Endpoint
 */
app.post("/api/search", async (request, reply) => {
    const result = GlobalSearchSchema.safeParse(request.body)
    
    if (!result.success) {
        return reply.status(400).send({ 
            error: "Validation Error", 
            details: result.error.issues 
        })
    }

    const { query } = result.data
    const cacheKey = `search:${query.toLowerCase()}`;
    const cachedData = appCache.get(cacheKey);

    // 1. Create Parent Task
    const parentTask = queue.create({
        name: `Global Search: ${query}`,
        description: `Searching for '${query}' across all sources`,
        type: "group",
        url: "",
        source: "orchestrator"
    })

    if (cachedData) {
        app.log.info(`[Cache] Hit for search: ${query}`);
        queue.updateStatus(parentTask.id, { state: "COMPLETED", data: cachedData });
        return reply.status(202).send({ id: parentTask.id, type: "search", status: "ACCEPTED" })
    }

    // 2. Spawn Child Tasks for each registered source
    sourceRegistry.forEach(source => {
        queue.create({
            name: `${source.name} Search: ${query}`,
            description: `Child search task for ${source.name}`,
            type: "search",
            url: source.buildSearchUrl(query),
            source: source.id,
            parentId: parentTask.id
        })
    })

    return reply.status(202).send({ 
        id: parentTask.id,
        type: "search",
        status: "ACCEPTED"
    })
})

/**
 * Latest Updates Endpoint (Orchestrated)
 */
app.post("/api/latest", async (request, reply) => {
    const cacheKey = "latest_updates";
    const cachedData = appCache.get(cacheKey);

    const parentTask = queue.create({
        name: `Latest Updates`,
        description: `Fetching latest releases across all sources`,
        type: "group",
        url: "",
        source: "orchestrator"
    })

    if (cachedData) {
        app.log.info(`[Cache] Hit for latest updates`);
        queue.updateStatus(parentTask.id, { state: "COMPLETED", data: cachedData });
        return reply.status(202).send({ id: parentTask.id, type: "latest", status: "ACCEPTED" })
    }

    sourceRegistry.forEach(source => {
        queue.create({
            name: `${source.name} Latest`,
            description: `Child latest task for ${source.name}`,
            type: "latest",
            url: source.buildLatestUrl(),
            source: source.id,
            parentId: parentTask.id
        })
    })

    return reply.status(202).send({ 
        id: parentTask.id,
        type: "latest",
        status: "ACCEPTED"
    })
})

/**
 * Manga Details Endpoint
 */
app.post("/api/details", async (request, reply) => {
    const result = DetailsSchema.safeParse(request.body)
    if (!result.success) return reply.status(400).send({ error: "Validation Error", details: result.error.issues })

    const { source: sourceId, slug } = result.data
    const cacheKey = `details:${sourceId}:${slug}`;
    const cachedData = appCache.get(cacheKey);

    if (cachedData) {
        const task = queue.create({
            name: `Details: ${slug}`,
            description: `Extracting metadata for ${slug}`,
            type: "details",
            url: "",
            source: sourceId
        })
        queue.updateStatus(task.id, { state: "COMPLETED", data: { error: false, data: cachedData } });
        return reply.status(202).send({ id: task.id, status: "ACCEPTED" })
    }

    const source = sourceRegistry.find(s => s.id === sourceId)
    if (!source) return reply.status(404).send({ error: `Source '${sourceId}' not found` })

    const task = queue.create({
        name: `Details: ${slug}`,
        description: `Extracting metadata for ${slug} from ${source.name}`,
        type: "details",
        url: source.buildDetailsUrl(slug),
        source: sourceId
    })

    return reply.status(202).send({ id: task.id, status: "ACCEPTED" })
})

/**
 * Chapter Extraction Endpoint
 */
app.post("/api/chapters", async (request, reply) => {
    const result = ChapterSchema.safeParse(request.body)
    if (!result.success) return reply.status(400).send({ error: "Validation Error", details: result.error.issues })

    const { source: sourceId, mangaSlug, chapter } = result.data
    const cacheKey = `chapter:${sourceId}:${mangaSlug}:${chapter}`;
    const cachedData = appCache.get(cacheKey);

    if (cachedData) {
        const task = queue.create({
            name: `Chapter: ${mangaSlug} - ${chapter}`,
            description: `Extracting images`,
            type: "chapter",
            url: "",
            source: sourceId
        })
        queue.updateStatus(task.id, { state: "COMPLETED", data: { error: false, data: cachedData } });
        return reply.status(202).send({ id: task.id, status: "ACCEPTED" })
    }

    const source = sourceRegistry.find(s => s.id === sourceId)
    if (!source) return reply.status(404).send({ error: `Source '${sourceId}' not found` })

    const task = queue.create({
        name: `Chapter: ${mangaSlug} - ${chapter}`,
        description: `Extracting images from ${source.name}`,
        type: "chapter",
        url: source.buildChapterUrl(mangaSlug, chapter),
        source: sourceId
    })

    return reply.status(202).send({ id: task.id, status: "ACCEPTED" })
})

/**
 * General Task Lookup (for Details and Chapters)
 */
app.get("/api/tasks/:id", async (request, reply) => {
    const { id } = request.params as { id: string }
    const task = queue.findById(id)

    if (!task) return reply.status(404).send({ error: "Task not found" })
    
    if (task.type === "group") {
        return reply.status(400).send({ error: "This is a global task. Use /api/search/:id or /api/latest/:id instead." })
    }

    // Cache specific task result when completed
    if (task.state === "COMPLETED") {
        if (task.type === "details") appCache.set(`details:${task.source}:${task.url.split('/').pop()}`, (task.data as any)?.data, 21600); // 6h
        if (task.type === "chapter") {
            const parts = task.url.split('/');
            const chap = parts.pop();
            const slug = parts[parts.length - 2] === 'chapter' ? parts[parts.length - 3] : parts.pop();
            appCache.set(`chapter:${task.source}:${slug}:${chap}`, (task.data as any)?.data, 86400); // 24h
        }
    }

    return {
        id: task.id,
        type: task.type,
        state: task.state,
        data: task.state === "COMPLETED" ? (task.data as any)?.data : null,
        error: task.state === "FAILED" ? (task.data as any)?.message : null
    }
})

/**
 * Aggregated Result Endpoint (Search and Latest)
 */
app.get("/api/search/:id", async (request, reply) => {
    return aggregateGroupTask(request, reply, "search");
})

app.get("/api/latest/:id", async (request, reply) => {
    return aggregateGroupTask(request, reply, "latest");
})

async function aggregateGroupTask(request: any, reply: any, type: "search" | "latest") {
    const { id } = request.params as { id: string }
    const parent = queue.findById(id)

    if (!parent || parent.type !== "group") {
        return reply.status(404).send({ error: "Session not found" })
    }

    const children = queue.findChildren(id)
    
    if (children.length === 0 && parent.state !== "COMPLETED") {
        return { id: parent.id, status: "ERROR", results: {} }
    }

    const results: Record<string, any> = {}
    let completedCount = 0

    children.forEach(child => {
        const isDone = child.state === "COMPLETED" || child.state === "FAILED"
        if (isDone) completedCount++

        results[child.source] = {
            state: child.state,
            data: child.state === "COMPLETED" ? (child.data as any)?.data : null,
            error: child.state === "FAILED" ? (child.data as any)?.message : null
        }
    })

    const allDone = completedCount === children.length
    
    if (allDone && parent.state !== "COMPLETED") {
        queue.updateStatus(parent.id, { state: "COMPLETED", data: results })
        
        // Cache global results
        if (type === "search") appCache.set(`search:${parent.name.replace("Global Search: ", "").toLowerCase()}`, results, 3600);
        if (type === "latest") appCache.set("latest_updates", results, 1800); // 30 mins
    }

    return {
        id: parent.id,
        query: type === "search" ? parent.name.replace("Global Search: ", "") : "Latest Updates",
        status: (allDone || parent.state === "COMPLETED") ? "COMPLETED" : "PROCESSING",
        progress: `${completedCount}/${children.length}`,
        results: parent.state === "COMPLETED" ? parent.data : results
    }
}


// Keep raw tasks access for debugging
app.get("/admin/tasks", async () => queue.getAll())

const run = async (opts: { port?: number, hostname: string }) => {
    try {
        const address = await app.listen({ 
            port: opts.port || 3000, 
            host: opts.hostname 
        })
        app.log.info(`Server listening at ${address}`)
        return address
    } catch (err) {
        app.log.error(err)
        throw err
    }
}

export default { run }
