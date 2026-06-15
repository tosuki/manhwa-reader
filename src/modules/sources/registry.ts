export type SourceDefinition = {
    id: string
    name: string
    buildSearchUrl: (query: string) => string
    buildDetailsUrl: (slug: string) => string
    buildChapterUrl: (mangaSlug: string, chapter: string | number) => string
    buildLatestUrl: () => string
}

export const sourceRegistry: SourceDefinition[] = [
    {
        id: "asurascans",
        name: "Asura Scans",
        buildSearchUrl: (query) => `https://asurascans.com/browse?search=${encodeURIComponent(query)}`,
        buildDetailsUrl: (slug) => `https://asurascans.com/comics/${slug}`,
        buildChapterUrl: (mangaSlug, chapter) => `https://asurascans.com/comics/${mangaSlug}/chapter/${chapter}`,
        buildLatestUrl: () => "https://asurascans.com/"
    },
    {
        id: "hivescans",
        name: "Hive Scans",
        buildSearchUrl: (query) => `https://hivetoons.org/series?search=${encodeURIComponent(query)}`,
        buildDetailsUrl: (slug) => `https://hivetoons.org/series/${slug}`,
        buildChapterUrl: (mangaSlug, chapter) => `https://hivetoons.org/series/${mangaSlug}/chapter-${chapter}`,
        buildLatestUrl: () => "https://hivetoons.org/"
    }
]
