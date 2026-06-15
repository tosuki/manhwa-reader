# HTTP API Implementation Plan

## Goal
Expose the crawler's capabilities through a RESTful API to allow external control and result retrieval.

## Endpoints

### 1. Task Management
- **POST `/tasks`**: Create a new task.
  - **Body**: `{ name, description, url, type, source }`
  - **Returns**: `{ id, state }`
- **GET `/tasks/:id`**: Get the current state and data of a specific task.
  - **Returns**: Full task object (including `data` if completed).
- **GET `/tasks`**: List all current tasks in the queue.

### 2. System Status
- **GET `/status`**: Check worker and cluster health.

## Implementation Steps

1.  **Refactor `src/modules/http/server.ts`**:
    - Add Zod validation for request bodies.
    - Implement the routes using the existing `queue.ts` functions (`create_task`, `find_task_by_id`).
2.  **Concurrency Management**:
    - Update `src/app.ts` to start the Fastify server along with the worker cycles.
3.  **Persistence (Optional/Future)**:
    - Currently, the queue is in-memory. Consider adding a lightweight storage if persistence is needed between restarts.

## Next Steps
1. Implement the POST and GET routes in `server.ts`.
2. Update `app.ts` to boot the server.
