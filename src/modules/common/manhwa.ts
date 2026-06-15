export type ManhwaSearchResult = {
    name: string
    description: string
    image: string
    chapters: string
    url: string
    slug: string
}

export type Chapter = {
    name: string
    url: string
    date: string
}

export type ManhwaDetails = {
    name: string
    description: string
    image: string
    status: string
    type: string
    author: string
    artist: string
    genres: string[]
    chapters: Chapter[]
}
