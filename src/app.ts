import {
    start_worker,
} from "./modules/queue/worker"
import server from "./modules/http/server"

const main = async () => {
    console.log("Starting Crawler Worker...")
    start_worker()

    console.log("Starting HTTP Server...")
    try {
        await server.run({
            port: Number(process.env.PORT) || 3000,
            hostname: process.env.HOSTNAME || "0.0.0.0"
        })
    } catch (error) {
        console.error("Failed to start server:", error)
        process.exit(1)
    }
}

export default { run: main }
