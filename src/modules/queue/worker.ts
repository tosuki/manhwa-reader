import { queue } from "./queue"
import { cluster } from "./cluster"
import { execute_asurascans_task } from "../sources/asura"
import { execute_hivescans_task } from "../sources/hivescans"

class Worker {
    private idleInterval: NodeJS.Timeout | null = null
    private waitingInterval: NodeJS.Timeout | null = null
    private isProcessing = false

    private async processTasks() {
        if (this.isProcessing) return
        this.isProcessing = true

        try {
            const task = this.findNextIdleTask()
            if (!task) return

            queue.updateStatus(task.id, { state: "RUNNING" })

            try {
                switch (task.source) {
                    case "asurascans":
                        await execute_asurascans_task(task)
                        break
                    case "hivescans":
                        await execute_hivescans_task(task)
                        break
                    default:
                        queue.updateStatus(task.id, {
                            state: "FAILED",
                            data: { error: true, message: `Source '${task.source}' not supported` }
                        })
                }
            } catch (error: any) {
                console.error(`[Worker] Error processing task ${task.id}:`, error)
                queue.updateStatus(task.id, {
                    state: "FAILED",
                    data: { error: true, message: error.message || "Unknown error" }
                })
            }
        } finally {
            this.isProcessing = false
        }
    }

    private findNextIdleTask() {
        return queue.getAll().find(t => t.state === "IDLE" && t.type !== "group")
    }

    private checkWaitingTasks() {
        const waiting = queue.getWaitingTasks()
        const now = Date.now()

        waiting.forEach(task => {
            if (task.putToWaitAt && task.waitingLimit && now - task.putToWaitAt > task.waitingLimit) {
                queue.updateStatus(task.id, { state: "IDLE" })
            }
        })
    }

    start(idleMs = 1000, waitingMs = 5000) {
        if (this.idleInterval) return

        this.idleInterval = setInterval(() => this.processTasks(), idleMs)
        this.waitingInterval = setInterval(() => this.checkWaitingTasks(), waitingMs)
        
        console.log("[Worker] Started")
    }

    stop() {
        if (this.idleInterval) clearInterval(this.idleInterval)
        if (this.waitingInterval) clearInterval(this.waitingInterval)
        this.idleInterval = null
        this.waitingInterval = null
        
        console.log("[Worker] Stopped")
    }
}

export const worker = new Worker()
export const start_worker = () => worker.start()
export const stop_worker = () => worker.stop()
