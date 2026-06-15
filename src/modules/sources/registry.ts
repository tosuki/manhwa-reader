export type SourceDefinition = {
    id: string
    name: string
    buildSearchUrl: (query: string) => string
    buildDetailsUrl: (slug: string) => string
    buildChapterUrl: (mangaSlug: string, chapter: string | number) => string
}

export const sourceRegistry: SourceDefinition[] = [
    {
        id: "asurascans",
        name: "Asura Scans",
        buildSearchUrl: (query) => `https://asurascans.com/browse?search=${encodeURIComponent(query)}`,
        buildDetailsUrl: (slug) => `https://asurascans.com/comics/${slug}`,
        buildChapterUrl: (mangaSlug, chapter) => `https://asurascans.com/comics/${mangaSlug}/chapter/${chapter}`
    }
]
