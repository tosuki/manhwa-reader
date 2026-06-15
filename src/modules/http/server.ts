import fastify from "fastify"
import cors from "@fastify/cors"
import { z } from "zod"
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
app.get("/", async () => ({ ok: true, version: "2.1.0 (Extended Orchestrator)" }))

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

    // 1. Create Parent Task
    const parentTask = queue.create({
        name: `Global Search: ${query}`,
        description: `Searching for '${query}' across all sources`,
        type: "group",
        url: "",
        source: "orchestrator"
    })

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
 * Manga Details Endpoint
 */
app.post("/api/details", async (request, reply) => {
    const result = DetailsSchema.safeParse(request.body)
    if (!result.success) return reply.status(400).send({ error: "Validation Error", details: result.error.issues })

    const { source: sourceId, slug } = result.data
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
    
    // If it's a group task, redirect or suggest using the search endpoint
    if (task.type === "group") {
        return reply.status(400).send({ error: "This is a global search task. Use /api/search/:id instead." })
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
 * Aggregated Result Endpoint (Search only)
 */
app.get("/api/search/:id", async (request, reply) => {
    const { id } = request.params as { id: string }
    const parent = queue.findById(id)

    if (!parent || parent.type !== "group") {
        return reply.status(404).send({ error: "Search session not found" })
    }

    const children = queue.findChildren(id)
    
    if (children.length === 0) {
        return {
            id: parent.id,
            query: parent.name.replace("Global Search: ", ""),
            status: "ERROR",
            progress: "0/0",
            message: "No child tasks found for this search session",
            results: {}
        }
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
    }

    return {
        id: parent.id,
        query: parent.name.replace("Global Search: ", ""),
        status: allDone ? "COMPLETED" : "PROCESSING",
        progress: `${completedCount}/${children.length}`,
        results
    }
})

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
