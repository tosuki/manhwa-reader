import { v4 as uuid } from "uuid"
import { Nullable } from "../../types/utils"

export type TaskState =
    | { state: "COMPLETED", data: unknown, waitingLimit?: never, putToWaitAt?: never, waitingReason?: never }
    | { state: "IDLE", data?: never, waitingLimit?: never, putToWaitAt?: never, waitingReason?: never }
    | { state: "RUNNING", data?: never, waitingLimit?: never, putToWaitAt?: never, waitingReason?: never }
    | { state: "WAITING", data?: never, waitingLimit: number, putToWaitAt: number, waitingReason: string }
    | { state: "FAILED", data: { error: true, message: string }, waitingLimit?: never, putToWaitAt?: never, waitingReason?: never }

export type Task = TaskState & {
    id: string
    name: string
    description: string
    url: string
    type: "download" | "search" | "details" | "chapter" | "group" | "latest"
    source: string
    parentId?: string
}

class TaskQueue {
    private tasks: Task[] = []

    create(base: Omit<Task, keyof TaskState | "id">): Task {
        const task: Task = {
            id: uuid(),
            state: "IDLE",
            ...base,
        }
        this.tasks.push(task)
        return task
    }

    findById(id: string): Task | null {
        return this.tasks.find(t => t.id === id) || null
    }

    findChildren(parentId: string): Task[] {
        return this.tasks.filter(t => t.parentId === parentId)
    }

    getAll(): Task[] {
        return [...this.tasks]
    }

    updateStatus(id: string, stateData: TaskState): Nullable<Task> {
        const index = this.tasks.findIndex(t => t.id === id)
        if (index < 0) return null

        const task = this.tasks[index]
        
        // Reset dynamic properties while preserving base identity and hierarchy
        const { id: taskId, name, description, url, type, source, parentId } = task
        const baseTask = { id: taskId, name, description, url, type, source, parentId }

        this.tasks[index] = { ...baseTask, ...stateData } as Task
        
        return this.tasks[index]
    }

    getNextIdle(): Nullable<Task> {
        return this.tasks.find(t => t.state === "IDLE") || null
    }

    getWaitingTasks(): Task[] {
        return this.tasks.filter(t => t.state === "WAITING")
    }
}

export const queue = new TaskQueue()
