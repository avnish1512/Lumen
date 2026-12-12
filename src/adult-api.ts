import { normalizeMovie, type Movie } from './omdb'
import { INITIAL_ADULTEMBED_VIDEOS, type AdultEmbedVideo } from './adultembed-api'

export type AdultBrowseVideo = {
  id: number
  title: string
  slug?: string
  description?: string
  thumbnail?: string
  poster?: string | null
  tpdb_background_url?: string | null
  duration?: string | null
  duration_seconds?: number
  resolution?: string | null
  orientation?: 'straight' | 'gay' | 'trans' | 'bi' | string
  content_type?: 'scene' | 'amateur' | string
  view_count?: number
  like_count?: number
  stats?: {
    views?: number
    likes?: number
    dislikes?: number
  }
  categories?: Array<{ id?: number; name: string; slug: string }>
  tags?: Array<{ id?: number; name?: string; slug?: string } | string>
  performers?: Array<{ id?: number; name: string; slug: string }>
  studio?: { id?: number; name: string; slug: string; network_name?: string } | null
  published_at?: string
  last_updated?: string
  primary_source_type?: string
  available_hosts?: string[]
  embed?: {
    url?: string
  }
}

export type AdultCatalogResult = {
  results: AdultBrowseVideo[]
  total: number
  pages: number
  page: number
}

export type AdultCategoryPill = {
  name: string
  slug: string
}

export const DEFAULT_ADULT_CATEGORIES: AdultCategoryPill[] = [
  { name: 'All', slug: '' },
  { name: 'Anal', slug: 'anal' },
  { name: 'Blowjob', slug: 'blowjob' },
  { name: 'Big Tits', slug: 'big-tits' },
  { name: 'Big Ass', slug: 'big-ass' },
  { name: 'Brunette', slug: 'brunette' },
  { name: 'Blonde', slug: 'blonde' },
  { name: 'Amateur', slug: 'amateur' },
  { name: 'Asian', slug: 'asian' },
  { name: 'Creampie', slug: 'creampie' },
  { name: 'Milf', slug: 'milf' },
  { name: 'Latina', slug: 'latina' },
  { name: 'Cumshot', slug: 'cumshot' },
  { name: 'Small Tits', slug: 'small-tits' },
]

function convertLegacyVideo(v: AdultEmbedVideo): AdultBrowseVideo {
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    thumbnail: v.thumbnail,
    poster: v.poster,
    duration: v.duration,
    duration_seconds: v.duration_seconds,
    resolution: v.resolution,
    orientation: v.orientation,
    content_type: v.content_type,
    stats: v.stats,
    view_count: v.stats?.views,
    categories: v.categories,
    tags: v.tags,
    performers: v.performers,
    studio: v.studio,
    published_at: v.published_at,
    embed: v.embed,
  }
}

export const INITIAL_ADULT_VIDEOS: AdultBrowseVideo[] = [
  {
    id: 3579910,
    title: 'Blacked - Tiny Beauty Can Barely Fit His Cock',
    slug: 'blacked250113emirimomotatinybeautycanbarelyfithiscockxxx',
    description: 'Studio feature starring Mannie Coco and Emiri Momota.',
    thumbnail: 'https://adultembed.com/media/thumbnails/webp/pz-3579910.webp',
    duration: '39:42',
    duration_seconds: 2382,
    orientation: 'straight',
    content_type: 'scene',
    view_count: 14200,
    tags: ['Blowjob', 'Big Dick', 'Deepthroat', 'Cumshot'],
    categories: [{ name: 'Blowjob', slug: 'blowjob' }],
    performers: [{ name: 'Mannie Coco', slug: 'mannie-coco' }],
    studio: { name: 'Blacked', slug: 'blacked', network_name: 'Vixen Media Group' },
    published_at: '2026-07-20T00:43:44.627422Z',
  },
  ...INITIAL_ADULTEMBED_VIDEOS.slice(0, 11).map(convertLegacyVideo),
]

const STORAGE_PREFIX = 'lumen.adult.cache.v1.'
const MEMORY_TTL_MS = 15 * 60 * 1000
const STORAGE_TTL_MS = 2 * 60 * 60 * 1000

const memoryCache = new Map<string, { result: AdultCatalogResult; timestamp: number }>()
const inFlightRequests = new Map<string, Promise<AdultCatalogResult>>()
let cachedCategories: { items: AdultCategoryPill[]; timestamp: number } | null = null

export interface AdultQuery {
  query?: string
  categories?: string
  tags?: string
  performers?: string
  studios?: string
  orientation?: 'all' | 'straight' | 'gay' | 'trans' | 'bi'
  contentType?: '' | 'scene' | 'amateur'
  sort?: 'popular' | 'newest' | 'longest' | 'views' | 'trending'
  page?: number
  perPage?: number
  signal?: AbortSignal
}

function getCacheKey(q: AdultQuery): string {
  return JSON.stringify({
    query: (q.query || '').trim().toLowerCase(),
    categories: q.categories || '',
    tags: q.tags || '',
    performers: q.performers || '',
    studios: q.studios || '',
    orientation: q.orientation || 'all',
    contentType: q.contentType || '',
    sort: q.sort || 'popular',
    page: q.page || 1,
    perPage: q.perPage || 24,
  })
}

function readStorageCache(key: string): AdultCatalogResult | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { result: AdultCatalogResult; timestamp: number }
    if (
      parsed?.result?.results?.length > 0 &&
      Date.now() - parsed.timestamp < STORAGE_TTL_MS
    ) {
      return parsed.result
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function writeStorageCache(key: string, result: AdultCatalogResult): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    if (result.results.length === 0) return
    window.localStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ result, timestamp: Date.now() }),
    )
  } catch {
    // ignore quota errors
  }
}

export function buildAdultSectionPlayerUrl(video: Pick<AdultBrowseVideo, 'id' | 'embed'>): string {
  return video.embed?.url || `https://adultembed.com/player/embed/${video.id}/`
}

export function formatAdultVideoDuration(video: Pick<AdultBrowseVideo, 'duration' | 'duration_seconds'>): string {
  const fmt = (video.duration || '').trim()
  if (fmt) {
    return fmt.startsWith('00:') ? fmt.slice(3) : fmt
  }
  const sec = Number(video.duration_seconds || 0)
  if (sec > 0) {
    const mins = Math.floor(sec / 60)
    const rem = Math.floor(sec % 60)
    return `${mins}:${String(rem).padStart(2, '0')}`
  }
  return 'Full Video'
}

export function adultVideoToMovie(video: AdultBrowseVideo): Movie {
  const categoryNames = (video.categories || [])
    .map((c) => c.name)
    .filter((name) => name && name.toLowerCase() !== 'hentai')
  const tagNames = (video.tags || [])
    .map((t) => (typeof t === 'string' ? t : t?.name || ''))
    .filter((name) => name && name.toLowerCase() !== 'hentai')
  const genres =
    categoryNames.length > 0 ? categoryNames.slice(0, 4) : tagNames.slice(0, 4)
  const performers = (video.performers || []).map((p) => p.name).filter(Boolean)
  const thumbImg = video.thumbnail || video.poster || video.tpdb_background_url || ''
  const backdropImg = video.tpdb_background_url || video.poster || thumbImg
  const year = video.published_at ? video.published_at.slice(0, 4) : '2026'
  const views = video.stats?.views ?? video.view_count

  return normalizeMovie({
    id: `adult-${video.id}`,
    title: video.title,
    label: 'Adult',
    type: 'Adult Video',
    genres: genres.length > 0 ? genres : ['Studio'],
    year,
    runtime: formatAdultVideoDuration(video),
    rating: video.resolution || 'HD',
    maturity: '18+',
    poster: thumbImg,
    still: backdropImg,
    hero: backdropImg,
    synopsis:
      video.description ||
      `${video.title}${video.studio?.name ? ` · Studio: ${video.studio.name}` : ''}`,
    cast: performers.length > 0 ? performers : ['Verified Creator'],
    director: video.studio?.name || 'Adult',
    hentaiSlug: `adult-${video.id}`,
    embedUrl: buildAdultSectionPlayerUrl(video),
    boxOffice: typeof views === 'number' && views > 0 ? String(views) : undefined,
    isHentaiOcean: false,
    isJav: false,
    badges: [
      video.content_type === 'amateur' ? 'AMATEUR' : 'SCENE',
      video.resolution || 'HD',
      ...(video.orientation && video.orientation !== 'straight'
        ? [video.orientation.toUpperCase()]
        : []),
    ],
  })
}

export function getCachedAdultCatalog(query: AdultQuery): AdultCatalogResult | null {
  const key = getCacheKey(query)
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.timestamp < MEMORY_TTL_MS && mem.result.results.length > 0) {
    return mem.result
  }

  const stored = readStorageCache(key)
  if (stored) {
    memoryCache.set(key, { result: stored, timestamp: Date.now() })
    return stored
  }

  const isDefault =
    !(query.query || '').trim() &&
    !(query.categories || '').trim() &&
    !(query.tags || '').trim() &&
    !(query.performers || '').trim() &&
    !(query.studios || '').trim() &&
    (!query.orientation || query.orientation === 'all') &&
    !(query.contentType || '').trim() &&
    (!query.sort || query.sort === 'popular') &&
    (!query.page || query.page === 1)

  if (isDefault) {
    return {
      results: INITIAL_ADULT_VIDEOS,
      total: 256482,
      pages: 10686,
      page: 1,
    }
  }

  return null
}

export async function fetchAdultCatalog(query: AdultQuery = {}): Promise<AdultCatalogResult> {
  const key = getCacheKey(query)
  const mem = memoryCache.get(key)
  if (mem && Date.now() - mem.timestamp < MEMORY_TTL_MS && mem.result.results.length > 0) {
    return mem.result
  }

  const pending = inFlightRequests.get(key)
  if (pending) return pending

  const fetchPromise = (async () => {
    const params = new URLSearchParams()
    const perPage = query.perPage || 24
    const page = query.page || 1

    if (query.sort === 'trending') {
      params.set('action', 'trending')
      params.set('period', 'week')
      params.set('per_page', String(perPage))
      params.set('page', String(page))
      if (query.query?.trim()) params.set('query', query.query.trim())
    } else {
      params.set('action', 'browse')
      params.set('page', String(page))
      params.set('page_size', String(perPage))
      params.set('sort', query.sort || 'popular')
      if (query.query?.trim()) params.set('search', query.query.trim())
    }

    params.set('orientation', query.orientation || 'all')
    if (query.categories?.trim()) params.set('categories', query.categories.trim())
    if (query.tags?.trim()) params.set('tags', query.tags.trim())
    if (query.performers?.trim()) params.set('performers', query.performers.trim())
    if (query.studios?.trim()) params.set('studios', query.studios.trim())
    if (query.contentType) params.set('content_type', query.contentType)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4500)
    const onExternalAbort = () => controller.abort()
    if (query.signal) {
      if (query.signal.aborted) controller.abort()
      query.signal.addEventListener('abort', onExternalAbort, { once: true })
    }

    try {
      const res = await fetch(`/api/adult?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`Adult API HTTP ${res.status}`)
      const data = (await res.json()) as {
        results?: AdultBrowseVideo[]
        count?: number
        total?: number
        pages?: number
        page?: number
      }
      const list = Array.isArray(data.results) ? data.results : []
      const total = data.total ?? data.count ?? list.length
      const pages = data.pages ?? Math.max(1, Math.ceil(total / perPage))
      const normalized: AdultCatalogResult = {
        results: list,
        total,
        pages,
        page: data.page ?? page,
      }
      if (normalized.results.length > 0) {
        memoryCache.set(key, { result: normalized, timestamp: Date.now() })
        writeStorageCache(key, normalized)
      }
      return normalized
    } catch (err) {
      const fallback = getCachedAdultCatalog(query)
      if (fallback) return fallback
      throw err
    } finally {
      clearTimeout(timeoutId)
      if (query.signal) query.signal.removeEventListener('abort', onExternalAbort)
      inFlightRequests.delete(key)
    }
  })()

  inFlightRequests.set(key, fetchPromise)
  return fetchPromise
}

export async function fetchAdultCategories(): Promise<AdultCategoryPill[]> {
  if (cachedCategories && Date.now() - cachedCategories.timestamp < 30 * 60 * 1000) {
    return cachedCategories.items
  }
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 2500)
  try {
    const res = await fetch('/api/adult?action=categories&sort=popular&per_page=18', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return DEFAULT_ADULT_CATEGORIES
    const data = (await res.json()) as { results?: Array<{ name: string; slug: string }> }
    if (Array.isArray(data.results) && data.results.length > 0) {
      const items: AdultCategoryPill[] = [
        { name: 'All', slug: '' },
        ...data.results
          .filter((c) => c?.slug && c?.name && c.name.toLowerCase() !== 'hentai')
          .slice(0, 15)
          .map((c) => ({ name: c.name, slug: c.slug })),
      ]
      cachedCategories = { items, timestamp: Date.now() }
      return items
    }
    return DEFAULT_ADULT_CATEGORIES
  } catch {
    return DEFAULT_ADULT_CATEGORIES
  } finally {
    clearTimeout(timeoutId)
  }
}

export interface AdultResolvedPlayerResult {
  ok: boolean
  videoId: string
  embedUrl: string
  fallbackEmbedUrl: string
  signedPlayerUrl: string | null
  directVideoUrl: string | null
  upstreamUrl: string | null
  activeHost: 'pornalizer.app' | 'adultembed.com'
}

const resolvedPlayerCache = new Map<
  string,
  { data: AdultResolvedPlayerResult; timestamp: number }
>()

export async function fetchAdultResolvedPlayer(
  videoId: number | string,
  signal?: AbortSignal,
): Promise<AdultResolvedPlayerResult | null> {
  const cleanId = String(videoId).replace(/^adult-|^ae-/, '').trim()
  if (!cleanId) return null

  const cached = resolvedPlayerCache.get(cleanId)
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) {
    return cached.data
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    const res = await fetch(
      `/api/adult?action=resolve-player&id=${encodeURIComponent(cleanId)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return null
    const data = (await res.json()) as AdultResolvedPlayerResult
    if (data) {
      resolvedPlayerCache.set(cleanId, { data, timestamp: Date.now() })
      return data
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}

export async function fetchAdultRelated(
  videoId: number | string,
  limit = 16,
): Promise<AdultBrowseVideo[]> {
  const cleanId = String(videoId).replace(/^adult-|^ae-/, '').trim()
  if (!cleanId) return INITIAL_ADULT_VIDEOS.slice(0, limit)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 3500)
  try {
    const res = await fetch(
      `/api/adult?action=related&id=${encodeURIComponent(cleanId)}&limit=${limit}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return INITIAL_ADULT_VIDEOS.slice(0, limit)
    const data = (await res.json()) as { results?: AdultBrowseVideo[] } | AdultBrowseVideo[]
    const list = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
    return list.length > 0 ? list : INITIAL_ADULT_VIDEOS.slice(0, limit)
  } catch {
    return INITIAL_ADULT_VIDEOS.slice(0, limit)
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function fetchAdultSuggestions(
  q: string,
  limit = 5,
  signal?: AbortSignal,
): Promise<{
  performers: Array<{ name: string; slug: string; video_count?: number }>
  categories: Array<{ name: string; slug: string; video_count?: number }>
  tags: Array<{ name: string; slug: string; video_count?: number }>
}> {
  const clean = q.trim()
  if (clean.length < 2) return { performers: [], categories: [], tags: [] }
  try {
    const res = await fetch(
      `/api/adult?action=suggest&q=${encodeURIComponent(clean)}&limit=${limit}`,
      { signal, headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return { performers: [], categories: [], tags: [] }
    const data = (await res.json()) as {
      performers?: Array<{ name: string; slug: string; video_count?: number }>
      categories?: Array<{ name: string; slug: string; video_count?: number }>
      tags?: Array<{ name: string; slug: string; video_count?: number }>
    }
    return {
      performers: Array.isArray(data.performers) ? data.performers : [],
      categories: Array.isArray(data.categories) ? data.categories : [],
      tags: Array.isArray(data.tags) ? data.tags : [],
    }
  } catch {
    return { performers: [], categories: [], tags: [] }
  }
}

export function prefetchAdultCatalog(): void {
  if (typeof window === 'undefined') return
  void fetchAdultCatalog({ sort: 'popular', page: 1 }).catch(() => {})
}
