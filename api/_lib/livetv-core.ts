// Server-side helper for the "Streamed" live-sports API. The upstream domain
// rotates often (streamed.pk / streamed.su / streamed.watch / ...), and calling
// it directly from the browser left the app hanging on a dead host with no
// timeout (an endless "loading" spinner, worst on mobile networks).
//
// This proxy fixes that: it runs server-side (same-origin for the client, so no
// CORS/WebView issues), times out fast, and tries a list of known mirror hosts
// until one answers. Override the host list with STREAMED_API_BASE (a single
// site base like "https://streamed.pk") when you know the current one.

const DEFAULT_SITES = [
  'https://streamed.pk',
  'https://streamed.watch',
  'https://streamed.su',
  'https://streamed.st',
]

const DADDYLIVE_CANDIDATE_URLS = [
  'https://daddylive.mov/api/events',
  'https://daddylive.mov/api/schedule',
  'https://daddylive.mov/schedule/schedule-generated.json',
]

export type DaddyLiveChannel = {
  channel_name?: string
  url?: string
}

export type DaddyLiveEventItem = {
  time?: string
  event?: string
  channels?: DaddyLiveChannel[]
  source?: string
}

export type DaddyLiveSchedulePayload = {
  categories?: Record<string, DaddyLiveEventItem[]>
  total_events?: number
}

export const SEED_DADDYLIVE_PAYLOAD: DaddyLiveSchedulePayload = {
  categories: {
    'Live Events': [
      {
        time: 'Live',
        event: 'A Lyga : Siauliai vs FK Panevezys',
        channels: [
          {
            channel_name: 'Link - 1',
            url: 'https://daddylive.mov/player/embed.php?id=4816553%2Fsiauliai-fk-panevezys%2Fregular%2F1&source=tv3',
          },
          {
            channel_name: 'Link - 2',
            url: 'https://daddylive.mov/player/embed.php?id=4816553%2Fsiauliai-fk-panevezys%2Fregular%2F2&source=tv3',
          },
        ],
        source: 'tv3',
      },
    ],
    'Coppa Italia': [
      {
        time: '16:00',
        event: 'Pisa vs Empoli',
        channels: [
          {
            channel_name: 'Link - 1',
            url: 'https://daddylive.mov/player/embed.php?id=a3f9c&source=tv6',
          },
          {
            channel_name: 'Link - 2',
            url: 'https://daddylive.mov/player/embed.php?id=b72de&source=tv6',
          },
        ],
        source: 'tv6',
      },
    ],
  },
  total_events: 50,
}

const requestTimeoutMs = 3500
const daddyliveTimeoutMs = 2000
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const SPORTS_CACHE_TTL = 30 * 60 * 1000 // 30 minutes
const MATCH_CACHE_TTL = 30 * 1000 // 30 seconds (live data)
const STREAM_CACHE_TTL = 20 * 1000 // 20 seconds
const DADDYLIVE_CACHE_TTL = 60 * 1000 // 60 seconds
const DEAD_HOST_COOLDOWN_MS = 2 * 60 * 1000 // 2 minutes

type Env = Record<string, string | undefined>

type CachedEntry = { body: unknown; expiresAt: number }
const cache = new Map<string, CachedEntry>()

type NormalizedLiveMatch = {
  id: string
  title: string
  category: string
  date: number
  poster?: string
  popular: boolean
  sources: Array<{ source: string; id: string }>
}

type NormalizedLiveStream = {
  id: string
  streamNo: number
  language: string
  hd: boolean
  embedUrl: string
  source: string
}

let daddyliveMatchesCache: {
  matches: NormalizedLiveMatch[]
  streamsById: Map<string, NormalizedLiveStream[]>
  expiresAt: number
} | null = null
let daddyliveNegativeUntil = 0

function slugifyId(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function parseDaddyLiveTimeMs(rawTime?: string, nowMs = Date.now()): { date: number; isLive: boolean } {
  const trimmed = (rawTime || '').trim()
  if (!trimmed || trimmed.toLowerCase() === 'live') {
    return { date: nowMs, isLive: true }
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (match) {
    const d = new Date(nowMs)
    d.setHours(Number(match[1]), Number(match[2]), 0, 0)
    return { date: d.getTime(), isLive: d.getTime() <= nowMs }
  }
  return { date: nowMs, isLive: false }
}

export function parseDaddyLiveSchedule(
  payload: DaddyLiveSchedulePayload,
  nowMs = Date.now(),
): {
  matches: NormalizedLiveMatch[]
  streamsById: Map<string, NormalizedLiveStream[]>
} {
  const matches: NormalizedLiveMatch[] = []
  const streamsById = new Map<string, NormalizedLiveStream[]>()
  const categories = payload?.categories
  if (!categories || typeof categories !== 'object') {
    return { matches, streamsById }
  }

  for (const [categoryName, items] of Object.entries(categories)) {
    if (!Array.isArray(items)) continue
    items.forEach((item, index) => {
      const eventTitle = (item?.event || '').trim()
      if (!eventTitle) return
      const validChannels = (item.channels || []).filter(
        (ch) => typeof ch?.url === 'string' && /^https?:\/\//i.test(ch.url.trim()),
      )
      if (validChannels.length === 0) return

      const eventId = `dl-${slugifyId(categoryName || 'live')}-${slugifyId(eventTitle)}-${index}`
      const { date, isLive } = parseDaddyLiveTimeMs(item.time, nowMs)
      const sourceLabel = (item.source || 'daddylive').trim()

      matches.push({
        id: eventId,
        title: eventTitle,
        category: categoryName,
        date,
        popular: isLive,
        sources: [{ source: 'daddylive', id: eventId }],
      })

      streamsById.set(
        eventId,
        validChannels.map((ch, idx) => ({
          id: `${eventId}-ch-${idx + 1}`,
          streamNo: idx + 1,
          language: (ch.channel_name || `Link - ${idx + 1}`).trim(),
          hd: true,
          embedUrl: ch.url!.trim(),
          source: sourceLabel,
        })),
      )
    })
  }

  return { matches, streamsById }
}

async function loadDaddyLiveData(env: Env): Promise<{
  matches: NormalizedLiveMatch[]
  streamsById: Map<string, NormalizedLiveStream[]>
}> {
  if (daddyliveMatchesCache && daddyliveMatchesCache.expiresAt > Date.now()) {
    return daddyliveMatchesCache
  }

  if (env.DADDYLIVE_EVENTS_JSON) {
    try {
      const parsedJson = JSON.parse(env.DADDYLIVE_EVENTS_JSON) as DaddyLiveSchedulePayload
      const parsed = parseDaddyLiveSchedule(parsedJson)
      if (parsed.matches.length > 0) {
        daddyliveMatchesCache = { ...parsed, expiresAt: Date.now() + DADDYLIVE_CACHE_TTL }
        return daddyliveMatchesCache
      }
    } catch {
      // ignore malformed override JSON
    }
  }

  const candidateUrls = env.DADDYLIVE_API_URL
    ? [env.DADDYLIVE_API_URL.trim()]
    : DADDYLIVE_CANDIDATE_URLS

  let upstreamMatches: NormalizedLiveMatch[] = []
  let upstreamStreams = new Map<string, NormalizedLiveStream[]>()

  if (Date.now() >= daddyliveNegativeUntil || env.DADDYLIVE_API_URL) {
    // Race all DaddyLive candidate endpoints in parallel with a short 2s timeout
    // so blocked ISP sinkholes fail fast in <= 2s instead of N * timeout sequentially.
    try {
      const winner = await Promise.any(
        candidateUrls.map(async (url) => {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(new Error('DaddyLive timeout')), daddyliveTimeoutMs)
          try {
            const res = await fetch(url, {
              signal: controller.signal,
              headers: { Accept: 'application/json', 'User-Agent': BROWSER_UA },
            })
            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            const data = (await res.json()) as DaddyLiveSchedulePayload
            const parsed = parseDaddyLiveSchedule(data)
            if (parsed.matches.length === 0) throw new Error('Empty DaddyLive schedule')
            return parsed
          } finally {
            clearTimeout(timer)
          }
        }),
      )
      upstreamMatches = winner.matches
      upstreamStreams = winner.streamsById
      daddyliveNegativeUntil = 0
    } catch {
      daddyliveNegativeUntil = Date.now() + DEAD_HOST_COOLDOWN_MS
    }
  }

  const seedParsed = parseDaddyLiveSchedule(SEED_DADDYLIVE_PAYLOAD)
  const seenTitles = new Set(upstreamMatches.map((m) => m.title.toLowerCase()))
  const mergedMatches = [...upstreamMatches]
  const mergedStreams = new Map(upstreamStreams)

  for (const seedMatch of seedParsed.matches) {
    if (!seenTitles.has(seedMatch.title.toLowerCase())) {
      mergedMatches.push(seedMatch)
      const s = seedParsed.streamsById.get(seedMatch.id)
      if (s) mergedStreams.set(seedMatch.id, s)
    }
  }

  daddyliveMatchesCache = {
    matches: mergedMatches,
    streamsById: mergedStreams,
    expiresAt: Date.now() + DADDYLIVE_CACHE_TTL,
  }
  return daddyliveMatchesCache
}

// Remember the last host that answered so we don't re-probe dead mirrors on
// every request.
let resolvedSite: string | null = null

function siteList(env: Env): string[] {
  if (env.STREAMED_API_BASE) {
    return [env.STREAMED_API_BASE.replace(/\/+$/, '')]
  }
  const ordered = resolvedSite
    ? [resolvedSite, ...DEFAULT_SITES.filter((s) => s !== resolvedSite)]
    : DEFAULT_SITES
  return ordered
}

function readCache(key: string) {
  const entry = cache.get(key)
  if (entry && entry.expiresAt > Date.now()) return entry.body
  if (entry) cache.delete(key)
  return null
}

function writeCache(key: string, body: unknown, ttl: number) {
  cache.set(key, { body, expiresAt: Date.now() + ttl })
}

let streamedNegativeUntil = 0

async function fetchWithTimeout(url: string, accept: string): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(new Error('Streamed upstream timeout')), requestTimeoutMs)
  try {
    return await fetch(url, {
      headers: { Accept: accept, 'User-Agent': BROWSER_UA },
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }
}

// Fetch a JSON API path (e.g. "matches/live"), racing all mirrors in parallel
// so unreachable mirrors fail in <= 3.5s instead of 4 * 8s = 32s sequentially.
async function requestJson(env: Env, path: string, ttl: number): Promise<unknown> {
  const cacheKey = `json:${path}`
  const cached = readCache(cacheKey)
  if (cached) return cached

  if (Date.now() < streamedNegativeUntil && !env.STREAMED_API_BASE) {
    throw new Error('Streamed mirrors temporarily unreachable.')
  }

  const sites = siteList(env)
  try {
    const winner = await Promise.any(
      sites.map(async (site) => {
        const response = await fetchWithTimeout(`${site}/api/${path}`, 'application/json')
        if (!response.ok) {
          throw new Error(`${site} returned ${response.status}.`)
        }
        const body = (await response.json()) as unknown
        return { site, body }
      }),
    )
    resolvedSite = winner.site
    streamedNegativeUntil = 0
    writeCache(cacheKey, winner.body, ttl)
    return winner.body
  } catch (error) {
    streamedNegativeUntil = Date.now() + DEAD_HOST_COOLDOWN_MS
    if (error instanceof AggregateError && error.errors.length > 0) {
      const first = error.errors[0]
      throw first instanceof Error ? first : new Error('All Streamed mirrors are unreachable.')
    }
    throw error instanceof Error ? error : new Error('All Streamed mirrors are unreachable.')
  }
}

export async function fetchLiveSports(env: Env) {
  let streamedSports: Array<{ id: string; name: string }> = []
  try {
    const res = await requestJson(env, 'sports', SPORTS_CACHE_TTL)
    if (Array.isArray(res)) {
      streamedSports = res as Array<{ id: string; name: string }>
    }
  } catch {
    // Keep DaddyLive available even when Streamed mirrors fail
  }
  const hasDaddyLive = streamedSports.some((s) => s.id === 'daddylive')
  return hasDaddyLive
    ? streamedSports
    : [{ id: 'daddylive', name: 'DaddyLive' }, ...streamedSports]
}

export async function fetchLiveMatches(env: Env, scope: string) {
  const safeScope = (scope || 'live').trim()
  if (safeScope === 'daddylive') {
    const dlData = await loadDaddyLiveData(env)
    return dlData.matches
  }

  const path =
    safeScope === 'live'
      ? 'matches/live'
      : safeScope === 'all-today'
        ? 'matches/all-today'
        : safeScope === 'all'
          ? 'matches/all'
          : `matches/${encodeURIComponent(safeScope)}`

  const [dlResult, streamedResult] = await Promise.allSettled([
    loadDaddyLiveData(env),
    requestJson(env, path, MATCH_CACHE_TTL),
  ])

  const dlData =
    dlResult.status === 'fulfilled'
      ? dlResult.value
      : { matches: [] as NormalizedLiveMatch[], streamsById: new Map<string, NormalizedLiveStream[]>() }

  const streamedMatches =
    streamedResult.status === 'fulfilled' && Array.isArray(streamedResult.value)
      ? (streamedResult.value as NormalizedLiveMatch[])
      : []

  if (safeScope === 'live') {
    const liveDl = dlData.matches.filter((m) => m.popular)
    if (liveDl.length > 0 || streamedMatches.length > 0) {
      return [...liveDl, ...streamedMatches]
    }
  } else if (safeScope === 'all-today' || safeScope === 'all') {
    if (dlData.matches.length > 0 || streamedMatches.length > 0) {
      return [...dlData.matches, ...streamedMatches]
    }
  } else if (streamedMatches.length > 0) {
    return streamedMatches
  }

  if (streamedResult.status === 'rejected' && dlData.matches.length === 0) {
    throw streamedResult.reason
  }
  return streamedMatches
}

export async function fetchLiveStreams(env: Env, source: string, id: string) {
  if (source === 'daddylive' || id.startsWith('dl-')) {
    const dlData = await loadDaddyLiveData(env)
    return dlData.streamsById.get(id) ?? []
  }
  return requestJson(
    env,
    `stream/${encodeURIComponent(source)}/${encodeURIComponent(id)}`,
    STREAM_CACHE_TTL,
  )
}

export type LiveImage = {
  body: ArrayBuffer
  contentType: string
}

// Proxy a badge/poster image by its site-relative path (e.g.
// "/api/images/badge/abc.webp"), trying each mirror until one serves it.
export async function fetchLiveImage(env: Env, path: string): Promise<LiveImage | null> {
  if (!path.startsWith('/')) return null

  for (const site of siteList(env)) {
    try {
      const response = await fetchWithTimeout(`${site}${path}`, 'image/webp,image/*,*/*;q=0.8')
      if (!response.ok) continue
      const contentType = response.headers.get('content-type') ?? 'image/webp'
      if (!contentType.startsWith('image/')) continue
      resolvedSite = site
      return { body: await response.arrayBuffer(), contentType }
    } catch {
      // try next mirror
    }
  }
  return null
}
