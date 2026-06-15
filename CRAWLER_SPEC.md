# Crawler Project Specification

## Project Overview
This project is a modular web crawler for manhwa/manga, specifically targeting Asura Scans. It uses Puppeteer for browser automation and a custom task queue/worker system to manage scraping jobs.

## Current Structure

### Core Modules
- **`src/index.ts`**: Application entry point.
- **`src/app.ts`**: High-level orchestration. Sets up initial tasks and starts the worker.
- **`src/modules/queue/cluster.ts`**: 
    - Manages a pool of Puppeteer browser instances (`PuppeteerContainer`).
    - Configurable `max_instances` (default: 5).
    - Functions: `acquire_puppeteer_instance`, `release_puppeteer_instance`, `wait_for_puppeteer_instance`.
- **`src/modules/queue/queue.ts`**:
    - Manages tasks in-memory.
    - Task States: `IDLE`, `RUNNING`, `WAITING`, `COMPLETED`.
    - Task Types: `download`, `search`.
- **`src/modules/queue/worker.ts`**:
    - Implements an idle cycle that polls the queue for `IDLE` tasks.
    - Dispatches tasks to specific source handlers (e.g., `execute_asurascans_task`).
- **`src/modules/sources/asura.ts`**:
    - Scraper logic for Asura Scans.
    - Currently implements a partial `search_asurascans_task`.
- **`src/types/utils.d.ts`**: Common utility types (`Nullable`, `NullableAsync`).

## Asura Scans Crawler Implementation Plan

### 1. Search Logic (`search_asurascans_task`)
- **URL**: `https://asurascans.com/browse?search={query}`
- **Target**: Find series cards and extract metadata.
- **Selectors**:
    - Series Card: `.series-card` (or links containing `/comics/`).
    - Title: `h3` inside the card.
    - URL: `href` of the card link.
    - Image: `img` inside the card.
    - Chapters: Text indicating chapter count.

### 2. Manga Details Logic (To be implemented)
- **URL**: `https://asurascans.com/comics/{id}`
- **Target**: Extract full metadata and chapter list.
- **Selectors**:
    - Description: `article p` or specifically the paragraph with the synopsis.
    - Status: Elements containing "status" (e.g., "hiatus", "ongoing").
    - Chapters: Links matching `/comics/{id}/chapter/{num}`.

### 3. Chapter Extraction Logic (To be implemented)
- **URL**: `https://asurascans.com/comics/{id}/chapter/{num}`
- **Target**: Extract all image URLs for the chapter.
- **Selectors**:
    - Images: `img` tags inside the main reader container (look for `Page X` alt text).

## Next Steps
1. Refactor `search_asurascans_task` to correctly map the results to `ManhwaSearchResult`.
2. Implement `get_manhwa_details_task` to extract chapter lists.
3. Implement `download_chapter_task` to fetch image URLs.
4. Improve error handling and retry logic in the worker.
