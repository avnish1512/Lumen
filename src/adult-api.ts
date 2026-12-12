import { normalizeMovie, type Movie } from './omdb'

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

export const INITIAL_ADULT_VIDEOS: AdultBrowseVideo[] = [
  {
    id: 7197519,
    title: 'Blaze and Darling',
    description: 'Dee Williams and Blaze 4559 star in a 27-minute studio production.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7197519.webp',
    poster: 'https://cdn.theporndb.net/scene/29/0a/c5/dce9bd9b23fc9393fd45d4fa9a80739/background/bg-water-bondage-blaze-and-darling.jpg',
    duration: '00:26:46',
    duration_seconds: 1606,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 95,
    tags: ['BDSM', 'Big Tits', 'Blonde Hair', 'Bondage', 'Brown Hair'],
    categories: [{ name: 'HD', slug: 'hd' }, { name: 'Long', slug: 'long' }],
    performers: [
      { name: 'Blaze 4559', slug: 'blaze-4559' },
      { name: 'Dee Williams', slug: 'dee-williams' },
    ],
    studio: { name: 'Water Bondage', slug: 'water-bondage' },
    published_at: '2026-11-14T00:00:00Z',
  },
  {
    id: 7202462,
    title: 'Rough Treatment',
    description: 'Dolly Darkley takes center stage in a 25-minute Czech production featuring intense BDSM and anal play.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7202462.webp',
    poster: 'https://cdn.theporndb.net/scene/72/71/05/eb3b5cb0067a270aee249d8de805218/background/bg-subspaceland-rough-treatment.jpg',
    duration: '00:24:49',
    duration_seconds: 1489,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 88,
    tags: ['Anal', 'BDSM', 'Blowjob', 'Brown Hair', 'Deepthroat'],
    categories: [{ name: 'Anal', slug: 'anal' }],
    performers: [{ name: 'Dolly Darkley', slug: 'dolly-darkley' }],
    studio: { name: 'Subspaceland', slug: 'subspaceland' },
    published_at: '2026-11-16T00:00:00Z',
  },
  {
    id: 7183944,
    title: 'Babe Enjoys Fucking a Mature Lady with an Strapon',
    description: 'Zuzie takes charge with a strap-on in a 31-minute encounter.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7183944.webp',
    poster: 'https://cdn.theporndb.net/scene/d3/9e/82/4ab9a4e570309df757b75328ccd6d01/background/bg-mature-nl-babe-enjoys-fucking-a-mature-lady-with-an-strapon.jpg',
    duration: '00:30:38',
    duration_seconds: 1838,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 78,
    tags: ['Domination', 'Femdom', 'Lesbian', 'Masturbation'],
    categories: [{ name: 'Strapon', slug: 'strapon-russian' }],
    performers: [{ name: 'Zuzie', slug: 'zuzie' }],
    studio: { name: 'Mature NL', slug: 'mature-nl' },
    published_at: '2026-11-05T00:00:00Z',
  },
  {
    id: 7216074,
    title: "Torture Galaxy - Julia's Tits In Trouble",
    description: 'Julia Power stars in a 19-minute studio session.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7216074.webp',
    poster: 'https://cdn.theporndb.net/scene/b2/46/68/39f919a9fc972e158415b9c2cf38dda/background/bg-toaxxx-julias-tits-in-trouble.jpg',
    duration: '00:18:43',
    duration_seconds: 1123,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 71,
    tags: ['BDSM', 'Bondage', 'Fetish'],
    categories: [{ name: 'Fetish', slug: 'tit-torture-maledom-pain-long' }],
    performers: [{ name: 'Julia Power', slug: 'julia-power' }],
    studio: { name: 'TOAXXX', slug: 'toaxxx' },
    published_at: '2026-11-22T00:00:00Z',
  },
  {
    id: 7187602,
    title: 'Grow a Pair',
    description: 'Dani Daniels anchors this 48-minute production.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7187602.webp',
    poster: 'https://cdn.theporndb.net/scene/13/9b/2f/833b71f3fa1901aa30c2a8286aadc38/background/bg-hogtied-grow-a-pair.jpg',
    duration: '00:47:45',
    duration_seconds: 2865,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 65,
    tags: ['BDSM', 'Bondage', 'Brown Hair', 'Domination'],
    categories: [{ name: 'Bondage', slug: 'bondage-long' }, { name: 'HD', slug: 'hd' }],
    performers: [{ name: 'Dani Daniels', slug: 'dani-daniels' }],
    studio: { name: 'Hogtied', slug: 'hogtied' },
    published_at: '2026-11-07T00:00:00Z',
  },
  {
    id: 7190500,
    title: 'Tokyo Bondage - Alda Mcewen And Mina Salome Two Nurses In Distress Part 2',
    description: 'Alda Mcewen and Mina Salome in a 20-minute Japanese production.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7190500.webp',
    poster: 'https://cdn.theporndb.net/scene/8b/dd/a9/af727ae6570c89e13a7b289da4c5764/background/bg-hollyrope-alda-mcewen-and-mina-salome-two-nurses-in-distress-part-2.jpg',
    duration: '00:19:38',
    duration_seconds: 1178,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 58,
    tags: ['Bondage', 'Gags', 'Ropebondage'],
    categories: [{ name: 'Japanese', slug: 'japanese-bondage-long-hd' }],
    performers: [
      { name: 'Alda Mcewen', slug: 'alda-mcewen' },
      { name: 'Mina Salome', slug: 'mina-salome' },
    ],
    studio: { name: 'HollyRope', slug: 'hollyrope' },
    published_at: '2026-11-09T00:00:00Z',
  },
  {
    id: 7222026,
    title: 'INFERNAL RESTRAINTS - Rivalry',
    description: 'Luna Rival stars in a 46-minute Inferno studio production.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7222026.webp',
    poster: 'https://cdn.theporndb.net/scene/df/28/81/512d3c37bca5c034d5f9fa3b40fac08/background/bg-infernal-restraints-rivalry.webp',
    duration: '00:45:46',
    duration_seconds: 2746,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 41,
    tags: ['Ass Fetish', 'BDSM', 'Bondage'],
    categories: [{ name: 'HD', slug: 'hd' }],
    performers: [{ name: 'Luna Rival', slug: 'luna-rival' }],
    studio: { name: 'Infernal Restraints', slug: 'infernal-restraints' },
    published_at: '2026-11-25T00:00:00Z',
  },
  {
    id: 7187681,
    title: 'Cute 20 Yr Old Girl Next Door, Bound with Legs Up & Spread',
    description: 'Hope Howell stars in this 14-minute studio encounter.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7187681.webp',
    poster: 'https://cdn.theporndb.net/scene/10/0d/20/a3945b5fc8391c8e3bd880610c11079/background/bg-hogtied-cute-20-yr-old-girl-next-door-bound-with-legs-up-spread-foot-torment-caning-finger-ban.jpg',
    duration: '00:13:34',
    duration_seconds: 814,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 40,
    tags: ['BDSM', 'Bondage', 'Brown Hair', 'Curvy'],
    categories: [{ name: 'Bondage', slug: 'bondage' }, { name: 'HD', slug: 'hd' }],
    performers: [{ name: 'Hope Howell', slug: 'hope-howell' }],
    studio: { name: 'Hogtied', slug: 'hogtied' },
    published_at: '2026-11-07T00:00:00Z',
  },
  {
    id: 7194583,
    title: 'Bad Girl Self Punishment',
    description: 'Jade Margot in a solo session.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7194583.webp',
    poster: 'https://cdn.theporndb.net/scene/c8/a6/71/630fdb4f31ee6e9f942801e0af3604c/background/bg-manyvids-jade-margot-bad-girl-self-punishment.jpg',
    duration: '00:02:02',
    duration_seconds: 122,
    orientation: 'straight',
    content_type: 'amateur',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 36,
    tags: ['Fingering', 'Foot Fetish', 'Solo'],
    categories: [{ name: 'Amateur', slug: 'amateur' }],
    performers: [{ name: 'Jade Margot', slug: 'jade-margot' }],
    studio: { name: 'Manyvids: Jade Margot', slug: 'manyvids-jade-margot' },
    published_at: '2026-11-12T00:00:00Z',
  },
  {
    id: 7222004,
    title: 'Human Ashtrays In The Wild',
    description: 'Mistress Tess studio release.',
    thumbnail: 'https://pornalizer.app/media/thumbnails/webp/pz-7222004.webp',
    poster: 'https://cdn.theporndb.net/scene/33/d4/8a/0036ea6444ed03b953746f971218056/background/bg-i-want-clips-mistress-tess-human-ashtrays-in-the-wild-stripped-naked-used-outside-these-two-dir.jpg',
    duration: '00:12:21',
    duration_seconds: 741,
    orientation: 'straight',
    content_type: 'scene',
    primary_source_type: 'direct',
    available_hosts: ['Direct CDN'],
    view_count: 34,
    tags: ['Domination', 'Femdom'],
    categories: [{ name: 'Lesbian', slug: 'lesbian-long' }],
    performers: [{ name: 'Mistress Tess', slug: 'mistress-tess' }],
    studio: { name: 'I Want Clips: Mistress Tess', slug: 'i-want-clips-mistress-tess' },
    published_at: '2026-11-25T00:00:00Z',
  },
]

const STORAGE_PREFIX = 'lumen.adult.cache.v2.'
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
      // Prefer Direct CDN MP4 videos so playback works cleanly without third-party Doodstream/Playmogo blocks
      params.set('source_type', 'direct')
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
      const fetchJson = async (searchParams: URLSearchParams) => {
        const res = await fetch(`/api/adult?${searchParams.toString()}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!res.ok) throw new Error(`Adult API HTTP ${res.status}`)
        return (await res.json()) as {
          results?: AdultBrowseVideo[]
          count?: number
          total?: number
          pages?: number
          page?: number
        }
      }

      let data = await fetchJson(params)
      let list = Array.isArray(data.results) ? data.results : []

      // If a narrow search or category has 0 Direct CDN entries, retry once without source_type
      if (list.length === 0 && params.has('source_type') && (query.query?.trim() || query.categories?.trim())) {
        const fallbackParams = new URLSearchParams(params)
        fallbackParams.delete('source_type')
        data = await fetchJson(fallbackParams)
        list = Array.isArray(data.results) ? data.results : []
      }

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
    // Prefer Direct CDN MP4 videos so Watch Page "More Videos" cards play natively without third-party blocks
    const browseRes = await fetch(
      `/api/adult?action=browse&source_type=direct&orientation=all&sort=popular&page_size=${limit + 2}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    )
    if (browseRes.ok) {
      const browseData = (await browseRes.json()) as { results?: AdultBrowseVideo[] }
      const browseList = Array.isArray(browseData?.results)
        ? browseData.results.filter((v) => String(v.id) !== cleanId)
        : []
      if (browseList.length > 0) {
        return browseList.slice(0, limit)
      }
    }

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
