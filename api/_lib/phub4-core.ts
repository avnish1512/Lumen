import { createHmac, timingSafeEqual } from 'node:crypto'

export const PHUB4_API_BASE = 'https://pornapi.sbs/wp-json/video-library/v1'
export const DEFAULT_PHUB4_PRIMARY_KEY = ''
export const DEFAULT_PHUB4_SECONDARY_KEY = ''

const ALLOWED_VIDEO_PARAMS = [
  'page',
  'per_page',
  'q',
  'tag',
  'channel',
  'network',
  'actor',
  'released_after',
  'released_before',
  'has_4k',
  'updated_after',
  'include',
  'orderby',
  'order',
  'view',
]

export function resolvePhub4ApiKeys(env?: Record<string, string | undefined>): string[] {
  const source = env ?? (typeof process !== 'undefined' ? process.env : undefined)
  const fromEnv = [
    source?.PHUB4_API_KEY,
    source?.PHUB4_API_KEY_FALLBACK,
    DEFAULT_PHUB4_PRIMARY_KEY,
    DEFAULT_PHUB4_SECONDARY_KEY,
  ].filter((k): k is string => Boolean(k && k.trim()))

  return Array.from(new Set(fromEnv.map((k) => k.trim())))
}

export function resolvePhub4AppId(env?: Record<string, string | undefined>): string {
  const source = env ?? (typeof process !== 'undefined' ? process.env : undefined)
  return (source?.PHUB4_APP_ID || source?.VITE_PHUB4_APP_ID || '').trim()
}

export function resolvePhub4WebhookSecret(env?: Record<string, string | undefined>): string {
  const source = env ?? (typeof process !== 'undefined' ? process.env : undefined)
  return (source?.PHUB4_WEBHOOK_SECRET || '').trim()
}

export function buildPhub4EmbedUrl(videoId: string | number, appId?: string): string {
  const cleanId = String(videoId).replace(/^phub4-/, '').trim()
  const base = `https://pornapi.sbs/?vl_embed=${encodeURIComponent(cleanId)}`
  const cleanApp = (appId || '').trim()
  return cleanApp ? `${base}&app=${encodeURIComponent(cleanApp)}` : base
}

export function buildPhub4Target(searchParams: URLSearchParams): {
  url: string
  cacheControl: string
} {
  const action = (searchParams.get('action') || 'videos').trim().toLowerCase()
  const out = new URLSearchParams()

  const copyAllowed = (keys: string[]) => {
    for (const k of keys) {
      const val = searchParams.get(k)
      if (val !== null && val.trim() !== '') {
        out.set(k, val.trim())
      }
    }
  }

  if (action === 'video') {
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^phub4-/, '').trim())
    return {
      url: `${PHUB4_API_BASE}/videos/${id}`,
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (action === 'player') {
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^phub4-/, '').trim())
    return {
      url: `${PHUB4_API_BASE}/player/${id}`,
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
    }
  }

  if (action === 'search') {
    copyAllowed(['q', 'page', 'per_page'])
    if (!out.has('per_page')) out.set('per_page', '24')
    return {
      url: `${PHUB4_API_BASE}/search?${out.toString()}`,
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
    }
  }

  if (action === 'taxonomies') {
    copyAllowed(['include', 'limit', 'orderby', 'order'])
    if (!out.has('limit')) out.set('limit', '30')
    return {
      url: `${PHUB4_API_BASE}/taxonomies?${out.toString()}`,
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'tags' || action === 'channels' || action === 'networks' || action === 'actors') {
    copyAllowed(['page', 'per_page', 'q', 'orderby', 'order'])
    return {
      url: `${PHUB4_API_BASE}/${action}?${out.toString()}`,
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'stats') {
    return {
      url: `${PHUB4_API_BASE}/stats`,
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  // Default: 'videos'
  copyAllowed(ALLOWED_VIDEO_PARAMS)
  if (!out.has('per_page')) out.set('per_page', '24')
  if (!out.has('orderby')) out.set('orderby', 'views')
  if (!out.has('order')) out.set('order', 'desc')
  return {
    url: `${PHUB4_API_BASE}/videos?${out.toString()}`,
    cacheControl: 's-maxage=600, stale-while-revalidate=1800',
  }
}

export interface Phub4QualityStream {
  quality: string
  url: string
}

export interface Phub4ResolvedPlayer {
  ok: boolean
  videoId: string
  title?: string
  poster?: string
  embedUrl: string
  defaultUrl: string | null
  defaultQuality: string | null
  streams: Phub4QualityStream[]
}

async function probeVideoUrlHealthy(url: string, timeoutMs = 2500): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    })
    const ct = res.headers.get('content-type') || ''
    return res.ok && (ct.startsWith('video/') || ct.includes('mpegurl') || ct.includes('octet-stream'))
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Fetches the pornapi.sbs embed player with approved Referer header, parses the embedded
 * CFG.sources quality map (4k / 1080p / 720p / 480p), and probes mirror candidates so
 * broken CDN endpoints (e.g. HTTP 500) are skipped in favor of working MP4 streams.
 */
export async function resolvePhub4Player(
  rawId: string,
  timeoutMs = 5000,
  appId?: string,
): Promise<Phub4ResolvedPlayer> {
  const cleanId = rawId.replace(/^phub4-/, '').trim()
  const embedUrl = buildPhub4EmbedUrl(cleanId, appId)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(embedUrl, {
      signal: controller.signal,
      headers: {
        Referer: 'https://pornapi.sbs/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    })
    if (!res.ok) {
      return {
        ok: false,
        videoId: cleanId,
        embedUrl,
        defaultUrl: null,
        defaultQuality: null,
        streams: [],
      }
    }
    const html = await res.text()
    const cfgMarker = 'var CFG='
    const cfgIdx = html.indexOf(cfgMarker)
    if (cfgIdx === -1) {
      return {
        ok: false,
        videoId: cleanId,
        embedUrl,
        defaultUrl: null,
        defaultQuality: null,
        streams: [],
      }
    }

    const jsonStart = html.indexOf('{', cfgIdx)
    const endMarker = ';var '
    let endIdx = html.indexOf(';', jsonStart)
    // Walk balanced braces so embedded semicolons inside URLs never truncate CFG JSON
    let depth = 0
    let inStr = false
    let escaped = false
    for (let i = jsonStart; i < html.length; i++) {
      const ch = html[i]
      if (escaped) {
        escaped = false
        continue
      }
      if (ch === '\\') {
        escaped = true
        continue
      }
      if (ch === '"') {
        inStr = !inStr
        continue
      }
      if (!inStr) {
        if (ch === '{') depth++
        else if (ch === '}') {
          depth--
          if (depth === 0) {
            endIdx = i + 1
            break
          }
        }
      }
    }
    void endMarker

    const cfg = JSON.parse(html.slice(jsonStart, endIdx)) as {
      title?: string
      poster?: string
      sources?: Record<string, Array<{ u?: string; p?: number }>>
    }

    const qualityOrder = ['4k', '1080p', '720p', '480p', '360p']
    const availableKeys = Object.keys(cfg.sources || {}).sort((a, b) => {
      const ia = qualityOrder.indexOf(a.toLowerCase())
      const ib = qualityOrder.indexOf(b.toLowerCase())
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })

    const streams: Phub4QualityStream[] = []
    for (const qKey of availableKeys) {
      const candidates = (cfg.sources?.[qKey] || [])
        .map((c) => c?.u?.trim())
        .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)))
      if (candidates.length === 0) continue

      // Prefer workers.dev / working endpoint via fast parallel HEAD checks
      let pickedUrl = candidates.find((u) => u.includes('workers.dev')) || candidates[0]
      if (candidates.length > 1) {
        const checks = await Promise.all(
          candidates.map(async (u) => ({ u, ok: await probeVideoUrlHealthy(u, 2200) })),
        )
        const healthy = checks.find((c) => c.ok)
        if (healthy) pickedUrl = healthy.u
      }
      streams.push({ quality: qKey, url: pickedUrl })
    }

    const defaultStream =
      streams.find((s) => s.quality.toLowerCase() === '720p') ||
      streams.find((s) => s.quality.toLowerCase() === '4k') ||
      streams[0] ||
      null

    return {
      ok: streams.length > 0,
      videoId: cleanId,
      title: cfg.title,
      poster: cfg.poster,
      embedUrl,
      defaultUrl: defaultStream?.url || null,
      defaultQuality: defaultStream?.quality || null,
      streams,
    }
  } catch {
    return {
      ok: false,
      videoId: cleanId,
      embedUrl,
      defaultUrl: null,
      defaultQuality: null,
      streams: [],
    }
  } finally {
    clearTimeout(timer)
  }
}

const PASSTHROUGH_HEADERS = [
  'etag',
  'retry-after',
  'x-ratelimit-limit',
  'x-ratelimit-remaining',
  'x-ratelimit-reset',
  'x-quota-limit',
  'x-quota-remaining',
  'x-quota-reset',
] as const

export interface Phub4ProxyResult {
  status: number
  cacheControl: string
  headers?: Record<string, string>
  data: unknown
}

export interface Phub4WebhookPayload {
  event?: string
  sent_at?: string
  latest_updated_at?: string
  total_videos?: number
}

export interface Phub4SyncState {
  lastSyncAt: string | null
  latestUpdatedAt: string
  totalVideos: number | null
  lastEvent: string | null
  lastDeliveryId: string | null
  lastEtag: string | null
  updatedItemsById: Map<number, Record<string, unknown>>
}

const phub4SyncState: Phub4SyncState = {
  lastSyncAt: null,
  latestUpdatedAt: '1970-01-01T00:00:00Z',
  totalVideos: null,
  lastEvent: null,
  lastDeliveryId: null,
  lastEtag: null,
  updatedItemsById: new Map(),
}

export function getPhub4SyncSnapshot() {
  return {
    lastSyncAt: phub4SyncState.lastSyncAt,
    latestUpdatedAt: phub4SyncState.latestUpdatedAt,
    totalVideos: phub4SyncState.totalVideos,
    lastEvent: phub4SyncState.lastEvent,
    lastDeliveryId: phub4SyncState.lastDeliveryId,
    lastEtag: phub4SyncState.lastEtag,
    cachedDeltaCount: phub4SyncState.updatedItemsById.size,
  }
}

export function verifyPhub4WebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  const cleanSecret = secret.trim()
  const provided = (signatureHeader || '').trim()
  if (!cleanSecret || !provided.startsWith('sha256=')) {
    return false
  }
  const expected =
    'sha256=' + createHmac('sha256', cleanSecret).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(provided, 'utf8')
  if (a.length !== b.length) {
    return false
  }
  return timingSafeEqual(a, b)
}

export async function syncPhub4Incremental(options: {
  since?: string
  ifNoneMatch?: string
  env?: Record<string, string | undefined>
  timeoutMs?: number
} = {}): Promise<Phub4ProxyResult> {
  const since = (options.since || phub4SyncState.latestUpdatedAt || '1970-01-01T00:00:00Z').trim()
  const params = new URLSearchParams({
    action: 'videos',
    per_page: '100',
    orderby: 'updated',
    order: 'asc',
    updated_after: since,
  })
  const res = await proxyPhub4Request({
    searchParams: params,
    env: options.env,
    ifNoneMatch: options.ifNoneMatch ?? phub4SyncState.lastEtag ?? undefined,
    timeoutMs: options.timeoutMs ?? 4500,
  })

  if (res.headers?.etag) {
    phub4SyncState.lastEtag = res.headers.etag
  }
  phub4SyncState.lastSyncAt = new Date().toISOString()

  if (res.status === 200 && res.data && typeof res.data === 'object') {
    const payload = res.data as { items?: Array<Record<string, unknown>> }
    const items = Array.isArray(payload.items) ? payload.items : []
    for (const item of items) {
      const idNum = Number(item?.id)
      if (Number.isFinite(idNum) && idNum > 0) {
        phub4SyncState.updatedItemsById.set(idNum, item)
      }
    }
    const lastItem = items[items.length - 1]
    if (lastItem && typeof lastItem.updated_at === 'string' && lastItem.updated_at) {
      phub4SyncState.latestUpdatedAt = lastItem.updated_at
    }
    if (phub4SyncState.updatedItemsById.size > 500) {
      const trimCount = phub4SyncState.updatedItemsById.size - 500
      let removed = 0
      for (const k of phub4SyncState.updatedItemsById.keys()) {
        phub4SyncState.updatedItemsById.delete(k)
        if (++removed >= trimCount) break
      }
    }
    return {
      ...res,
      data: {
        ok: true,
        notModified: false,
        since,
        latest_updated_at: phub4SyncState.latestUpdatedAt,
        etag: phub4SyncState.lastEtag,
        items,
      },
    }
  }

  if (res.status === 304) {
    return {
      status: 304,
      cacheControl: res.cacheControl,
      headers: res.headers,
      data: null,
    }
  }

  return res
}

export async function handlePhub4Webhook(options: {
  rawBody: string | Buffer
  signatureHeader?: string
  eventHeader?: string
  deliveryHeader?: string
  env?: Record<string, string | undefined>
}): Promise<{ status: number; data: unknown }> {
  const secret = resolvePhub4WebhookSecret(options.env)
  if (!secret) {
    return {
      status: 503,
      data: { ok: false, error: 'PHUB4_WEBHOOK_SECRET is not configured on the server.' },
    }
  }
  if (!verifyPhub4WebhookSignature(options.rawBody, options.signatureHeader, secret)) {
    return { status: 401, data: { ok: false, error: 'Invalid webhook signature.' } }
  }

  let parsed: Phub4WebhookPayload = {}
  try {
    const rawStr = typeof options.rawBody === 'string'
      ? options.rawBody
      : options.rawBody.toString('utf8')
    parsed = rawStr ? (JSON.parse(rawStr) as Phub4WebhookPayload) : {}
  } catch {
    return { status: 400, data: { ok: false, error: 'Malformed webhook JSON.' } }
  }

  phub4SyncState.lastEvent = options.eventHeader || parsed.event || 'videos.updated'
  phub4SyncState.lastDeliveryId = options.deliveryHeader || null
  if (typeof parsed.total_videos === 'number') {
    phub4SyncState.totalVideos = parsed.total_videos
  }
  if (typeof parsed.latest_updated_at === 'string' && parsed.latest_updated_at) {
    // Keep cursor just before latest_updated_at if never synced so delta fetch pulls it.
    if (!phub4SyncState.lastSyncAt) {
      phub4SyncState.latestUpdatedAt = parsed.latest_updated_at
    }
  }

  // Kick off incremental delta sync in the background so webhook replies well within 5s.
  void syncPhub4Incremental({ env: options.env, timeoutMs: 4000 }).catch(() => {})

  return {
    status: 200,
    data: {
      ok: true,
      received: true,
      event: phub4SyncState.lastEvent,
      deliveryId: phub4SyncState.lastDeliveryId,
      sync: getPhub4SyncSnapshot(),
    },
  }
}

export async function proxyPhub4Request(options: {
  searchParams: URLSearchParams
  env?: Record<string, string | undefined>
  ifNoneMatch?: string
  timeoutMs?: number
}): Promise<Phub4ProxyResult> {
  const action = (options.searchParams.get('action') || 'videos').trim().toLowerCase()
  if (action === 'sync-state') {
    return {
      status: 200,
      cacheControl: 'no-store',
      data: {
        ok: true,
        ...getPhub4SyncSnapshot(),
        recentUpdatedItems: Array.from(phub4SyncState.updatedItemsById.values()).slice(-24),
      },
    }
  }

  if (action === 'sync') {
    return syncPhub4Incremental({
      since: options.searchParams.get('since') || options.searchParams.get('updated_after') || undefined,
      ifNoneMatch: options.ifNoneMatch,
      env: options.env,
      timeoutMs: options.timeoutMs ?? 4500,
    })
  }

  if (action === 'resolve-player') {
    const id = (options.searchParams.get('id') || '').trim()
    if (!id) {
      return { status: 400, cacheControl: 'no-store', data: { ok: false, error: 'Missing id.' } }
    }
    const appId = resolvePhub4AppId(options.env)
    const resolved = await resolvePhub4Player(id, options.timeoutMs ?? 5000, appId)
    return {
      status: 200,
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
      data: resolved,
    }
  }

  const { url, cacheControl } = buildPhub4Target(options.searchParams)
  const keys = resolvePhub4ApiKeys(options.env)
  if (keys.length === 0) {
    return {
      status: 503,
      cacheControl: 'no-store',
      data: { ok: false, error: 'PHUB4_API_KEY is not configured on the server.' },
    }
  }

  let lastStatus = 502
  let lastHeaders: Record<string, string> = {}
  let lastData: unknown = { error: 'PHub 4 upstream error.' }

  for (const apiKey of keys) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 4500)
    try {
      const reqHeaders: Record<string, string> = {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      }
      if (options.ifNoneMatch) {
        reqHeaders['If-None-Match'] = options.ifNoneMatch
      }
      const upstream = await fetch(url, {
        signal: controller.signal,
        headers: reqHeaders,
      })

      const outHeaders: Record<string, string> = {}
      for (const hName of PASSTHROUGH_HEADERS) {
        const val = upstream.headers?.get?.(hName)
        if (val) outHeaders[hName] = val
      }

      if (upstream.status === 304) {
        return {
          status: 304,
          cacheControl,
          headers: outHeaders,
          data: null,
        }
      }

      const data = (await upstream.json().catch(() => ({}))) as unknown
      if (upstream.ok) {
        return { status: upstream.status, cacheControl, headers: outHeaders, data }
      }
      lastStatus = upstream.status
      lastHeaders = outHeaders
      lastData = data
      if (
        upstream.status !== 401 &&
        upstream.status !== 402 &&
        upstream.status !== 403 &&
        upstream.status !== 429
      ) {
        break
      }
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return { status: lastStatus, cacheControl: 'no-store', headers: lastHeaders, data: lastData }
}
