# Asura Downloader & Crawler API

A modular, orchestrated web crawler for manhwa/manga, built with Node.js, Fastify, and Puppeteer. It features a domain-driven API that abstracts the complexity of different manga sources.

## 🚀 Features

- **Parent/Child Orchestration**: Search across multiple sources with a single request.
- **Stealth Browsing**: Integrated `puppeteer-extra` with `stealth` plugin to bypass anti-bot systems.
- **Modular Sources**: Easily add new manga sites via the Source Registry.
- **Robust Task Queue**: In-memory queue with status tracking and error handling.
- **RESTful API**: Fastify-based API with Zod validation.

## 🛠️ Architecture

The system operates in three layers:
1.  **API Layer**: Receives domain-level requests (Search, Details, Chapters).
2.  **Orchestrator Layer**: Translates domain requests into specific scraping tasks and manages their lifecycle.
3.  **Worker/Scraper Layer**: Executes Puppeteer-based scraping logic for each specific source.

## 📖 API Documentation

### 1. Global Search
Search for a title across all registered sources.
- **POST** `/api/search`
- **Body**: `{ "query": "Reaper" }`
- **Returns**: `searchId` for polling.

### 2. Poll Search Results
Get aggregated results from all sources.
- **GET** `/api/search/:id`
- **Returns**: Progress and combined results from all sites.

### 3. Manga Details
Get full metadata and chapter list for a specific manga.
- **POST** `/api/details`
- **Body**: `{ "source": "asurascans", "slug": "manga-slug-here" }`
- **Returns**: `taskId`.

### 4. Chapter Images
Get all image URLs for a specific chapter.
- **POST** `/api/chapters`
- **Body**: `{ "source": "asurascans", "mangaSlug": "...", "chapter": "135" }`
- **Returns**: `taskId`.

### 5. General Task Polling
Check result for Details or Chapter tasks.
- **GET** `/api/tasks/:id`

## 🖥️ Web Interface

The project includes a centralized React-based frontend for a personal reading experience.

### Features
- **Global Search**: Search across all sources from a single bar.
- **Manga Hub**: View metadata, synopsis, and full chapter lists.
- **Modern Reader**: Distraction-free, scroll-based reading mode.
- **Responsive**: Fully optimized for mobile and desktop.

### How to Run
1.  **Start the API**: `npm run dev`
2.  **Start the Frontend**: `npm run web:dev`
3.  Access at `http://localhost:5173`

## 🧪 Testing

An Insomnia collection is provided in the root: `insomnia_collection.json`. 
It features **Response Chaining** for a fully automated testing flow (Search -> Details -> Chapters).

## ⚙️ Getting Started

1.  **Install dependencies**:
    ```bash
    npm install
    ```
2.  **Run in development**:
    ```bash
    npm run dev
    ```
3.  **Type check**:
    ```bash
    npm run type-check
    ```

## 📂 Project Structure

- `src/modules/queue`: Cluster management, Task Queue, and Worker logic.
- `src/modules/http`: Fastify server and API routes.
- `src/modules/sources`: Site-specific scraping logic and Source Registry.
- `src/modules/common`: Shared types and schemas.
