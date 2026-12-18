import { normalizeMovie, type Movie } from './omdb'
import { normalizeHttpsImageUrl } from './posters'

export type Phub4NamedSlug = {
  name: string
  slug: string
  video_count?: number
}

export type Phub4Video = {
  id: number
  title: string
  description?: string
  embed_url?: string
  duration_seconds?: number
  duration_formatted?: string
  release_date?: string
  tags?: string[]
  channel?: Phub4NamedSlug | null
  network?: Phub4NamedSlug | null
  actors?: Phub4NamedSlug[]
  poster?: {
    local_url?: string
  } | null
  views?: number
  updated_at?: string
  has_4k?: boolean
}

export type Phub4CatalogResult = {
  items: Phub4Video[]
  pagination: {
    page: number
    per_page: number
    total: number
    total_pages: number
    has_prev?: boolean
    has_next?: boolean
  }
}

export type Phub4CategoryPill = {
  name: string
  slug: string
}

export const PHUB4_PAGE_SIZE = 24

export const DEFAULT_PHUB4_CATEGORIES: Phub4CategoryPill[] = [
  { name: 'All', slug: '' },
  { name: '4K', slug: '__4k__' },
  { name: 'Brunette', slug: 'brunette' },
  { name: 'Blowjob', slug: 'blowjob' },
  { name: 'Big Tits', slug: 'big-tits' },
  { name: 'Blonde', slug: 'blonde' },
  { name: 'Pussy Licking', slug: 'pussy-licking' },
  { name: 'Deepthroat', slug: 'deepthroat' },
  { name: 'Cumshot', slug: 'cumshot' },
  { name: 'Facial', slug: 'facial' },
  { name: 'Doggystyle', slug: 'doggystyle' },
  { name: 'Big Cock', slug: 'big-cock' },
  { name: 'Big Ass', slug: 'big-ass' },
  { name: 'Natural Tits', slug: 'natural-tits' },
  { name: 'Small Tits', slug: 'small-tits' },
  { name: 'Cowgirl', slug: 'cowgirl' },
]

export const INITIAL_PHUB4_VIDEOS: Phub4Video[] = [
  {
    id: 135569,
    title: "My Pervy Family - Ethan Seeks - Indica Marie - You're Not Going To Let Me Say No, Are You??",
    description: "Full Length My Pervy Family - Ethan Seeks - Indica Marie - You're Not Going To Let Me Say No, Are You??",
    embed_url: 'https://pornapi.sbs/?vl_embed=135569',
    duration_seconds: 1650,
    duration_formatted: '27:30',
    release_date: '2026-11-06T00:00:00Z',
    tags: ['4K', 'Big Tits', 'Blowjob', 'Brunette', 'Deepthroat'],
    channel: { name: 'My Pervy Family', slug: 'my-pervy-family' },
    actors: [
      { name: 'Ethan Seeks', slug: 'ethan-seeks' },
      { name: 'Indica Marie', slug: 'indica-marie' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93822987.jpg' },
    views: 1633,
    has_4k: true,
  },
  {
    id: 135574,
    title: 'New Sensations - Dorian Del Isla - Chloe Rose - Seducing My Stepdad',
    description: 'Full Length New Sensations - Dorian Del Isla - Chloe Rose - Seducing My Stepdad',
    embed_url: 'https://pornapi.sbs/?vl_embed=135574',
    duration_seconds: 2148,
    duration_formatted: '35:48',
    release_date: '2026-11-06T00:00:00Z',
    tags: ['4K', 'Blonde', 'Deepthroat', 'Small Tits'],
    channel: { name: 'New Sensations', slug: 'new-sensations' },
    actors: [
      { name: 'Chloe Rose', slug: 'chloe-rose' },
      { name: 'Dorian Del Isla', slug: 'dorian-del-isla' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93822982.jpg' },
    views: 1497,
    has_4k: true,
  },
  {
    id: 135823,
    title: 'MILFY - Isiah Maxwell - Koda Monroe - Voluptuous MILF Craves Big Cock',
    description: 'Full Length MILFY - Isiah Maxwell - Koda Monroe - Voluptuous MILF Craves Big Cock',
    embed_url: 'https://pornapi.sbs/?vl_embed=135823',
    duration_seconds: 2357,
    duration_formatted: '39:17',
    release_date: '2026-11-18T00:00:00Z',
    tags: ['4K', 'Big Ass', 'Big Tits', 'Blonde', 'Blowjob'],
    channel: { name: 'MILFY', slug: 'milfy' },
    actors: [
      { name: 'Isiah Maxwell', slug: 'isiah-maxwell' },
      { name: 'Koda Monroe', slug: 'koda-monroe' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823263.jpg' },
    views: 788,
    has_4k: true,
  },
  {
    id: 135607,
    title: "Office POV - Reina O'Hara - The Woman Behind Madam Mori",
    description: "Full Length Office POV - Reina O'Hara - The Woman Behind Madam Mori",
    embed_url: 'https://pornapi.sbs/?vl_embed=135607',
    duration_seconds: 2566,
    duration_formatted: '42:46',
    release_date: '2026-11-09T00:00:00Z',
    tags: ['4K', 'Petite'],
    channel: { name: 'Office POV', slug: 'office-pov' },
    actors: [{ name: 'Reina Ohara', slug: 'reina-ohara' }],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823041.jpg' },
    views: 464,
    has_4k: true,
  },
  {
    id: 135645,
    title: 'BLACKED RAW - Scarlet Skies - Mannie Coco - Flexible Red Head Gives Sloppy Top',
    description: 'Full Length BLACKED RAW - Scarlet Skies - Mannie Coco',
    embed_url: 'https://pornapi.sbs/?vl_embed=135645',
    duration_seconds: 2079,
    duration_formatted: '34:39',
    release_date: '2026-11-12T00:00:00Z',
    tags: ['4K', 'Blowjob', 'Cowgirl', 'Deepthroat', 'Doggystyle'],
    channel: { name: 'BLACKED RAW', slug: 'blacked-raw' },
    actors: [
      { name: 'Mannie Coco', slug: 'mannie-coco' },
      { name: 'Scarlet Skies', slug: 'scarlet-skies' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823106.jpg' },
    views: 297,
    has_4k: true,
  },
  {
    id: 135692,
    title: 'BBC Pie - Kaby Snow - CC Wilde - Our New Roommate Agreement',
    description: 'Full Length BBC Pie - Kaby Snow - CC Wilde',
    embed_url: 'https://pornapi.sbs/?vl_embed=135692',
    duration_seconds: 3071,
    duration_formatted: '51:11',
    release_date: '2026-07-25T00:00:00Z',
    tags: ['4K', 'Big Cock', 'Interracial'],
    channel: { name: 'BBC Pie', slug: 'bbc-pie' },
    actors: [
      { name: 'CC Wilde', slug: 'cc-wilde' },
      { name: 'Kaby Snow', slug: 'kaby-snow' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823069.jpg' },
    views: 286,
    has_4k: true,
  },
  {
    id: 135594,
    title: 'TUSHY RAW - Eve Sweet - Parker Ambrose - Eve Stretches Her Little Hole',
    description: 'Full Length TUSHY RAW - Eve Sweet - Parker Ambrose',
    embed_url: 'https://pornapi.sbs/?vl_embed=135594',
    duration_seconds: 1817,
    duration_formatted: '30:17',
    release_date: '2026-11-08T00:00:00Z',
    tags: ['4K', 'Anal', 'Blowjob', 'Cowgirl', 'Doggystyle'],
    channel: { name: 'TUSHY RAW', slug: 'tushy-raw' },
    actors: [
      { name: 'Eve Sweet', slug: 'eve-sweet' },
      { name: 'Parker Ambrose', slug: 'parker-ambrose' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823032.jpg' },
    views: 285,
    has_4k: true,
  },
  {
    id: 135651,
    title: 'New Sensations - Tiffany Watson - Macy Meadows - Adira Allure - Squirting #10',
    description: 'Full Length New Sensations - Squirting #10',
    embed_url: 'https://pornapi.sbs/?vl_embed=135651',
    duration_seconds: 1089,
    duration_formatted: '18:09',
    release_date: '2026-11-12T00:00:00Z',
    tags: ['4K', 'Compilation', 'Squirt'],
    channel: { name: 'New Sensations', slug: 'new-sensations' },
    actors: [
      { name: 'Adira Allure', slug: 'adira-allure' },
      { name: 'Tiffany Watson', slug: 'tiffany-watson' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823082.jpg' },
    views: 284,
    has_4k: true,
  },
  {
    id: 164333,
    title: "Scarlett Rosewood, Maria May – Hot Stepmom Fucks Stepdaughter's Tutor – MomIsHorny",
    description: "Full Length Scarlett Rosewood, Maria May – Hot Stepmom Fucks Stepdaughter's Tutor",
    embed_url: 'https://pornapi.sbs/?vl_embed=164333',
    duration_seconds: 2375,
    duration_formatted: '39:35',
    release_date: '2026-12-11T21:36:25Z',
    tags: ['Big Ass', 'Big Tits', 'MILF'],
    channel: { name: 'MomIsHorny', slug: 'momishorny' },
    actors: [
      { name: 'Maria May', slug: 'maria-may' },
      { name: 'Scarlett Rosewood', slug: 'scarlett-rosewood' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/s2v97179.webp' },
    views: 240,
    has_4k: false,
  },
  {
    id: 135595,
    title: 'Mature.nl - Bruno Baxter - Marty Booby - 57 Year Old Granny Seduction',
    description: 'Full Length Mature.nl - Bruno Baxter - Marty Booby',
    embed_url: 'https://pornapi.sbs/?vl_embed=135595',
    duration_seconds: 1658,
    duration_formatted: '27:38',
    release_date: '2026-11-08T00:00:00Z',
    tags: ['4K', 'Big Ass', 'Big Tits', 'Blonde', 'Blowjob'],
    channel: { name: 'Mature.nl', slug: 'mature-nl' },
    actors: [
      { name: 'Bruno Baxter', slug: 'bruno-baxter' },
      { name: 'Marty Booby', slug: 'marty-booby' },
    ],
    poster: { local_url: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93823036.jpg' },
    views: 360,
    has_4k: true,
  },
]

const STORAGE_PREFIX = 'lumen.phub4.cache.v1.'
const SYNC_LAST_AT_KEY = 'lumen.phub4.lastSync'
const SYNC_ETAG_KEY = 'lumen.phub4.lastEtag'
const SYNC_ITEMS_KEY = 'lumen.phub4.syncedItems.v1'
const MEMORY_TTL_MS = 15 * 60 * 1000
const STORAGE_TTL_MS = 2 * 60 * 60 * 1000

const memoryCache = new Map<string, { result: Phub4CatalogResult; etag?: string; timestamp: number }>()
const inFlightRequests = new Map<string, Promise<Phub4CatalogResult>>()
let cachedCategories: { items: Phub4CategoryPill[]; timestamp: number } | null = null

export function getPhub4AppId(): string {
  try {
    const metaEnv =
      typeof import.meta !== 'undefined' && (import.meta as any).env
        ? ((import.meta as any).env as Record<string, string | undefined>)
        : undefined
    const procEnv =
      typeof process !== 'undefined' && process?.env
        ? (process.env as Record<string, string | undefined>)
        : undefined
    return (
      metaEnv?.VITE_PHUB4_APP_ID ||
      metaEnv?.PHUB4_APP_ID ||
      procEnv?.VITE_PHUB4_APP_ID ||
      procEnv?.PHUB4_APP_ID ||
      ''
    ).trim()
  } catch {
    return ''
  }
}

export function buildPhub4EmbedUrl(
  videoId: number | string,
  existingEmbedUrl?: string,
  appId = getPhub4AppId(),
): string {
  const cleanId = String(videoId).replace(/^phub4-/, '').trim()
  const rawBase =
    (existingEmbedUrl || '').trim() ||
    `https://pornapi.sbs/?vl_embed=${encodeURIComponent(cleanId)}`
  if (!appId) return rawBase
  try {
    const u = new URL(rawBase)
    if (!u.searchParams.has('app')) {
      u.searchParams.set('app', appId)
    }
    return u.toString()
  } catch {
    const sep = rawBase.includes('?') ? '&' : '?'
    return rawBase.includes('app=') ? rawBase : `${rawBase}${sep}app=${encodeURIComponent(appId)}`
  }
}

export interface Phub4Query {
  query?: string
  tagSlug?: string
  has4kOnly?: boolean
  orderby?: 'views' | 'release_date' | 'duration'
  page?: number
  perPage?: number
  signal?: AbortSignal
}

function getCacheKey(q: Phub4Query): string {
  return JSON.stringify({
    query: (q.query || '').trim().toLowerCase(),
    tagSlug: q.tagSlug || '',
    has4kOnly: Boolean(q.has4kOnly),
    orderby: q.orderby || 'views',
    page: q.page || 1,
    perPage: q.perPage || 24,
  })
}

function readStorageCache(key: string): Phub4CatalogResult | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { result: Phub4CatalogResult; timestamp: number }
    if (
      parsed?.result?.items?.length > 0 &&
      Date.now() - parsed.timestamp < STORAGE_TTL_MS
    ) {
      return parsed.result
    }
  } catch {
    // ignore
  }
  return null
}

function writeStorageCache(key: string, result: Phub4CatalogResult): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    if (result.items.length === 0) return
    window.localStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ result, timestamp: Date.now() }),
    )
  } catch {
    // ignore
  }
}

export function formatPhub4Duration(video: Pick<Phub4Video, 'duration_formatted' | 'duration_seconds'>): string {
  const fmt = (video.duration_formatted || '').trim()
  if (fmt) {
    return fmt.startsWith('00:') ? fmt.slice(3) : fmt
  }
  const sec = Number(video.duration_seconds || 0)
  if (sec > 0) {
    const mins = Math.floor(sec / 60)
    const rem = sec % 60
    return `${mins}:${String(rem).padStart(2, '0')}`
  }
  return 'Full Video'
}

export function phub4ToMovie(video: Phub4Video): Movie {
  const posterUrl = normalizeHttpsImageUrl(video.poster?.local_url || '')
  const tags = (video.tags || [])
    .filter((t) => t && t.toLowerCase() !== 'hentai')
    .slice(0, 4)
  const actors = (video.actors || []).map((a) => a.name).filter(Boolean)
  const channelName = video.channel?.name || video.network?.name || 'PHub 4'
  const releaseYear = video.release_date ? video.release_date.slice(0, 4) : '2026'
  const embedUrl = buildPhub4EmbedUrl(video.id, video.embed_url)

  return normalizeMovie({
    id: `phub4-${video.id}`,
    title: video.title,
    label: 'PHub 4',
    type: 'PHub 4 Video',
    genres: tags.length > 0 ? tags : [channelName],
    year: releaseYear,
    runtime: formatPhub4Duration(video),
    rating: video.has_4k ? '4K' : 'HD',
    maturity: '18+',
    poster: posterUrl,
    still: posterUrl,
    hero: posterUrl,
    synopsis: video.description || `${video.title} · ${channelName}`,
    cast: actors.length > 0 ? actors : ['Verified Creator'],
    director: channelName,
    hentaiSlug: `phub4-${video.id}`,
    embedUrl,
    boxOffice: typeof video.views === 'number' && video.views > 0 ? String(video.views) : undefined,
    isHentaiOcean: false,
    isJav: false,
    badges: [video.has_4k ? '4K' : 'HD', channelName],
  })
}

export function getCachedPhub4Catalog(query: Phub4Query): Phub4CatalogResult | null {
  const key = getCacheKey(query)
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.timestamp < MEMORY_TTL_MS && mem.result.items.length > 0) {
    return mem.result
  }

  const stored = readStorageCache(key)
  if (stored) {
    memoryCache.set(key, { result: stored, timestamp: Date.now() })
    return stored
  }

  const isDefault =
    !(query.query || '').trim() &&
    !(query.tagSlug || '').trim() &&
    !query.has4kOnly &&
    (!query.orderby || query.orderby === 'views') &&
    (!query.page || query.page === 1)

  if (isDefault) {
    const fallbackItems = normalizePhub4PageVideos(INITIAL_PHUB4_VIDEOS, {
      targetCount: PHUB4_PAGE_SIZE,
      fallbackPool: getPhub4FallbackPool(),
      page: 1,
    })
    return {
      items: fallbackItems,
      pagination: {
        page: 1,
        per_page: PHUB4_PAGE_SIZE,
        total: fallbackItems.length,
        total_pages: Math.max(1, Math.ceil(fallbackItems.length / PHUB4_PAGE_SIZE)),
        has_prev: false,
        has_next: fallbackItems.length > PHUB4_PAGE_SIZE,
      },
    }
  }

  return null
}

export function getPhub4FallbackPool(): Phub4Video[] {
  const seen = new Set<number>()
  const merged: Phub4Video[] = []

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(SYNC_ITEMS_KEY)
      if (raw) {
        const synced = JSON.parse(raw) as Phub4Video[]
        if (Array.isArray(synced)) {
          for (const item of synced) {
            if (item?.id && !seen.has(item.id)) {
              seen.add(item.id)
              merged.push(item)
            }
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  for (const item of INITIAL_PHUB4_VIDEOS) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id)
      merged.push(item)
    }
  }

  return merged
}

/**
 * Filters and sorts a pool of PHub 4 videos locally (used for instant search/filter
 * previews and as a reliable fallback when upstream search/catalog fails).
 */
export function filterPhub4VideosLocally(
  pool: Phub4Video[],
  options: {
    query?: string
    tagSlug?: string
    has4kOnly?: boolean
    orderby?: 'views' | 'release_date' | 'duration'
  } = {},
): Phub4Video[] {
  const cleanQuery = (options.query || '').trim().toLowerCase()
  const terms = cleanQuery ? cleanQuery.split(/\s+/).filter(Boolean) : []
  const cleanTag = (options.tagSlug || '').trim().toLowerCase()

  const seen = new Set<number>()
  const filtered: Phub4Video[] = []
  for (const item of pool) {
    if (!item || !item.id || seen.has(item.id)) continue
    seen.add(item.id)

    if (options.has4kOnly && !item.has_4k) continue

    if (cleanTag) {
      const tagSlugs = (item.tags || []).map((t) => t.toLowerCase().replace(/\s+/g, '-'))
      const tagNames = (item.tags || []).map((t) => t.toLowerCase())
      if (!tagSlugs.includes(cleanTag) && !tagNames.includes(cleanTag.replace(/-/g, ' '))) {
        continue
      }
    }

    if (terms.length > 0) {
      const haystack = [
        item.title,
        item.description,
        item.channel?.name,
        item.network?.name,
        ...(item.tags || []),
        ...(item.actors || []).map((a) => a.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!terms.every((term) => haystack.includes(term))) {
        continue
      }
    }

    filtered.push(item)
  }

  const orderby = options.orderby || 'views'
  return filtered.sort((a, b) => {
    if (orderby === 'duration') {
      return (b.duration_seconds || 0) - (a.duration_seconds || 0)
    }
    if (orderby === 'release_date') {
      return Date.parse(b.release_date || '') - Date.parse(a.release_date || '')
    }
    return (b.views || 0) - (a.views || 0)
  })
}

/**
 * Deduplicates and orders unique Adult videos for a page (up to 24 cards =
 * 8 rows x 3 columns when available) without ever duplicating/repeating items.
 */
export function normalizePhub4PageVideos(
  items: Phub4Video[],
  options: {
    targetCount?: number
    fallbackPool?: Phub4Video[]
    tagSlug?: string
    has4kOnly?: boolean
    isSearch?: boolean
    page?: number
    query?: string
    orderby?: 'views' | 'release_date' | 'duration'
  } = {},
): Phub4Video[] {
  const targetCount = options.targetCount ?? PHUB4_PAGE_SIZE
  const base = Array.isArray(items) ? items.filter(Boolean) : []

  const deduped: Phub4Video[] = []
  const seen = new Set<number>()
  for (const item of base) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id)
      deduped.push(item)
    }
  }

  // Never mix page-1 fallback items into search results or page 2+ responses.
  if (options.isSearch || (options.page ?? 1) > 1) {
    return deduped.slice(0, targetCount)
  }

  const pool =
    Array.isArray(options.fallbackPool) && options.fallbackPool.length > 0
      ? options.fallbackPool
      : INITIAL_PHUB4_VIDEOS

  if (deduped.length < targetCount) {
    const cleanTag = (options.tagSlug || '').trim().toLowerCase()
    const matchesFilters = (v: Phub4Video) => {
      if (options.has4kOnly && !v.has_4k) return false
      if (cleanTag) {
        const tagSlugs = (v.tags || []).map((t) => t.toLowerCase().replace(/\s+/g, '-'))
        const tagNames = (v.tags || []).map((t) => t.toLowerCase())
        return tagSlugs.includes(cleanTag) || tagNames.includes(cleanTag.replace(/-/g, ' '))
      }
      return true
    }

    for (const candidate of pool) {
      if (deduped.length >= targetCount) break
      if (candidate?.id && !seen.has(candidate.id) && matchesFilters(candidate)) {
        seen.add(candidate.id)
        deduped.push(candidate)
      }
    }
  }

  return deduped.slice(0, targetCount)
}

export async function fetchPhub4Catalog(query: Phub4Query = {}): Promise<Phub4CatalogResult> {
  const key = getCacheKey(query)
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.timestamp < MEMORY_TTL_MS && mem.result.items.length > 0) {
    return mem.result
  }

  const pending = inFlightRequests.get(key)
  if (pending) return pending

  const fetchPromise = (async () => {
    const params = new URLSearchParams()
    params.set('action', 'videos')
    params.set('page', String(query.page || 1))
    params.set('per_page', String(query.perPage || 24))
    params.set('orderby', query.orderby || 'views')
    params.set('order', 'desc')
    if (query.query?.trim()) {
      params.set('q', query.query.trim())
    }
    if (query.tagSlug === '__4k__' || query.has4kOnly) {
      params.set('has_4k', 'true')
    } else if (query.tagSlug?.trim()) {
      params.set('tag', query.tagSlug.trim())
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4500)
    const onExternalAbort = () => controller.abort()
    if (query.signal) {
      if (query.signal.aborted) controller.abort()
      query.signal.addEventListener('abort', onExternalAbort, { once: true })
    }

    try {
      const cachedEtag = mem?.etag
      const headers: Record<string, string> = { Accept: 'application/json' }
      if (cachedEtag) {
        headers['If-None-Match'] = cachedEtag
      }
      let response = await fetch(`/api/phub4?${params.toString()}`, {
        signal: controller.signal,
        headers,
      })
      if (response.status === 304 && mem?.result) {
        memoryCache.set(key, {
          result: mem.result,
          etag: cachedEtag,
          timestamp: Date.now(),
        })
        return mem.result
      }
      if (
        !response.ok &&
        typeof window !== 'undefined' &&
        window.location?.hostname &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        const directParams = new URLSearchParams(params)
        directParams.delete('action')
        const directRes = await fetch(
          `https://pornapi.sbs/wp-json/video-library/v1/videos?${directParams.toString()}`,
          { signal: controller.signal, headers: { Accept: 'application/json' } },
        ).catch(() => null)
        if (directRes && directRes.ok) {
          response = directRes
        }
      }
      if (!response.ok) {
        throw new Error(`PHub 4 HTTP ${response.status}`)
      }
      const nextEtag = response.headers?.get?.('etag') || undefined
      const data = (await response.json()) as Partial<Phub4CatalogResult>
      const items = Array.isArray(data.items) ? data.items : []
      const result: Phub4CatalogResult = {
        items,
        pagination: {
          page: data.pagination?.page ?? query.page ?? 1,
          per_page: data.pagination?.per_page ?? query.perPage ?? 24,
          total: data.pagination?.total ?? items.length,
          total_pages: data.pagination?.total_pages ?? 1,
          has_prev: data.pagination?.has_prev ?? false,
          has_next: data.pagination?.has_next ?? false,
        },
      }
      if (result.items.length > 0) {
        memoryCache.set(key, { result, etag: nextEtag, timestamp: Date.now() })
        writeStorageCache(key, result)
      }
      return result
    } catch (err) {
      const fallback = getCachedPhub4Catalog(query)
      if (fallback) return fallback
      throw err
    } finally {
      clearTimeout(timeoutId)
      if (query.signal) {
        query.signal.removeEventListener('abort', onExternalAbort)
      }
      inFlightRequests.delete(key)
    }
  })()

  inFlightRequests.set(key, fetchPromise)
  return fetchPromise
}

export async function fetchPhub4Categories(): Promise<Phub4CategoryPill[]> {
  if (cachedCategories && Date.now() - cachedCategories.timestamp < 30 * 60 * 1000) {
    return cachedCategories.items
  }
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 2500)
  try {
    let res = await fetch(
      '/api/phub4?action=taxonomies&include=tags&orderby=count&order=desc&limit=18',
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    )
    if (
      !res.ok &&
      typeof window !== 'undefined' &&
      window.location?.hostname &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      const directRes = await fetch(
        'https://pornapi.sbs/wp-json/video-library/v1/taxonomies?include=tags&orderby=count&order=desc&limit=18',
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      ).catch(() => null)
      if (directRes && directRes.ok) {
        res = directRes
      }
    }
    if (!res.ok) return DEFAULT_PHUB4_CATEGORIES
    const data = (await res.json()) as {
      tags?: { items?: Array<{ name: string; slug: string }> }
    }
    const rawTags = data?.tags?.items
    if (Array.isArray(rawTags) && rawTags.length > 0) {
      const items: Phub4CategoryPill[] = [
        { name: 'All', slug: '' },
        { name: '4K', slug: '__4k__' },
        ...rawTags
          .filter((t) => t?.slug && t?.name && t.slug !== '4k' && t.name.toLowerCase() !== 'hentai')
          .slice(0, 14)
          .map((t) => ({ name: t.name, slug: t.slug })),
      ]
      cachedCategories = { items, timestamp: Date.now() }
      return items
    }
    return DEFAULT_PHUB4_CATEGORIES
  } catch {
    return DEFAULT_PHUB4_CATEGORIES
  } finally {
    clearTimeout(timeoutId)
  }
}

export interface Phub4ResolvedPlayerResult {
  ok: boolean
  videoId: string
  title?: string
  poster?: string
  embedUrl: string
  defaultUrl: string | null
  defaultQuality: string | null
  streams: Array<{ quality: string; url: string }>
}

const resolvedPhub4PlayerCache = new Map<
  string,
  { data: Phub4ResolvedPlayerResult; timestamp: number }
>()

export async function fetchPhub4ResolvedPlayer(
  videoId: number | string,
  signal?: AbortSignal,
): Promise<Phub4ResolvedPlayerResult | null> {
  const cleanId = String(videoId).replace(/^phub4-/, '').trim()
  if (!cleanId) return null

  const cached = resolvedPhub4PlayerCache.get(cleanId)
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) {
    return cached.data
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5500)
  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    const res = await fetch(
      `/api/phub4?action=resolve-player&id=${encodeURIComponent(cleanId)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return null
    const data = (await res.json()) as Phub4ResolvedPlayerResult
    if (data) {
      resolvedPhub4PlayerCache.set(cleanId, { data, timestamp: Date.now() })
      return data
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort)
    }
  }
}

function scorePhub4Relevance(
  candidate: Movie,
  current: Pick<Movie, 'id' | 'genres' | 'director'> & Partial<Pick<Movie, 'cast' | 'title'>>,
): number {
  let score = 0
  if (current.director && candidate.director === current.director) {
    score += 45
  }
  const targetGenres = new Set((current.genres || []).map((g) => g.toLowerCase()))
  for (const g of candidate.genres || []) {
    if (targetGenres.has(g.toLowerCase())) score += 22
  }
  const targetCast = new Set((current.cast || []).map((c) => c.toLowerCase()))
  for (const c of candidate.cast || []) {
    if (targetCast.has(c.toLowerCase())) score += 35
  }
  const words = (current.title || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3)
  const candTitle = (candidate.title || '').toLowerCase()
  for (const w of words) {
    if (candTitle.includes(w)) score += 6
  }
  return score
}

export async function fetchPhub4Related(
  movie: Pick<Movie, 'id' | 'genres' | 'director'> & Partial<Pick<Movie, 'cast' | 'title'>>,
  limit = 16,
): Promise<Movie[]> {
  const cleanTargetId = String(movie.id || '').replace(/^phub4-/, '')
  const fallbackPool = getPhub4FallbackPool().map(phub4ToMovie)
  let liveMovies: Movie[] = []

  try {
    const tag = (movie.genres || []).find((g) => g && g.toLowerCase() !== 'studio' && g !== '4k')
    const catalog = await fetchPhub4Catalog({
      tagSlug: tag ? tag.toLowerCase().replace(/\s+/g, '-') : undefined,
      perPage: Math.max(limit + 4, PHUB4_PAGE_SIZE),
      orderby: 'views',
    })
    if (Array.isArray(catalog.items) && catalog.items.length > 0) {
      liveMovies = catalog.items.map(phub4ToMovie)
    } else if (tag) {
      const broad = await fetchPhub4Catalog({
        perPage: Math.max(limit + 4, PHUB4_PAGE_SIZE),
        orderby: 'views',
      })
      if (Array.isArray(broad.items) && broad.items.length > 0) {
        liveMovies = broad.items.map(phub4ToMovie)
      }
    }
  } catch {
    // fallbackPool handles offline / unauthorized catalog cleanly below
  }

  const seen = new Set<string>()
  const combined: Movie[] = []
  for (const candidate of [...liveMovies, ...fallbackPool]) {
    const candCleanId = String(candidate.id || '').replace(/^phub4-/, '')
    if (!candCleanId || candCleanId === cleanTargetId || seen.has(candCleanId)) {
      continue
    }
    seen.add(candCleanId)
    combined.push(candidate)
  }

  return combined
    .sort((a, b) => scorePhub4Relevance(b, movie) - scorePhub4Relevance(a, movie))
    .slice(0, limit)
}

export async function syncPhub4IncrementalUpdates(
  signal?: AbortSignal,
): Promise<{ notModified: boolean; updatedItems: Phub4Video[]; lastSync: string }> {
  const storage = typeof window !== 'undefined' ? window.localStorage : null
  let since = '1970-01-01T00:00:00Z'
  let lastEtag = ''
  try {
    since = storage?.getItem(SYNC_LAST_AT_KEY) || since
    lastEtag = storage?.getItem(SYNC_ETAG_KEY) || ''
  } catch {
    // ignore storage read errors
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (lastEtag) {
    headers['If-None-Match'] = lastEtag
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 4500)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    const res = await fetch(
      `/api/phub4?action=videos&per_page=100&orderby=updated&order=asc&updated_after=${encodeURIComponent(since)}`,
      { signal: controller.signal, headers },
    )
    if (res.status === 304) {
      return { notModified: true, updatedItems: [], lastSync: since }
    }
    if (!res.ok) {
      return { notModified: false, updatedItems: [], lastSync: since }
    }
    const nextEtag = res.headers?.get?.('etag') || ''
    const payload = (await res.json()) as Partial<Phub4CatalogResult>
    const items = Array.isArray(payload.items) ? payload.items : []

    if (items.length > 0) {
      const nextSince = items[items.length - 1]?.updated_at || since
      try {
        const existingRaw = storage?.getItem(SYNC_ITEMS_KEY)
        const existing: Phub4Video[] = existingRaw ? (JSON.parse(existingRaw) as Phub4Video[]) : []
        const byId = new Map<number, Phub4Video>()
        for (const item of existing) {
          if (item?.id) byId.set(item.id, item)
        }
        for (const item of items) {
          if (item?.id) byId.set(item.id, item)
        }
        const merged = Array.from(byId.values()).slice(-120)
        storage?.setItem(SYNC_ITEMS_KEY, JSON.stringify(merged))
        storage?.setItem(SYNC_LAST_AT_KEY, nextSince)
        if (nextEtag) storage?.setItem(SYNC_ETAG_KEY, nextEtag)
      } catch {
        // ignore storage quota errors
      }
      return { notModified: false, updatedItems: items, lastSync: nextSince }
    }

    if (nextEtag) {
      try {
        storage?.setItem(SYNC_ETAG_KEY, nextEtag)
      } catch {
        // ignore
      }
    }
    return { notModified: false, updatedItems: [], lastSync: since }
  } catch {
    return { notModified: false, updatedItems: [], lastSync: since }
  } finally {
    clearTimeout(timeoutId)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}

export function prefetchPhub4Catalog(): void {
  if (typeof window === 'undefined') return
  void fetchPhub4Catalog({ orderby: 'views', page: 1 }).catch(() => {})
}
