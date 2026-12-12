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
): Promise<Phub4ResolvedPlayer> {
  const cleanId = rawId.replace(/^phub4-/, '').trim()
  const embedUrl = `https://pornapi.sbs/?vl_embed=${encodeURIComponent(cleanId)}`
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

export async function proxyPhub4Request(options: {
  searchParams: URLSearchParams
  env?: Record<string, string | undefined>
  timeoutMs?: number
}): Promise<{ status: number; cacheControl: string; data: unknown }> {
  const action = (options.searchParams.get('action') || 'videos').trim().toLowerCase()
  if (action === 'resolve-player') {
    const id = (options.searchParams.get('id') || '').trim()
    if (!id) {
      return { status: 400, cacheControl: 'no-store', data: { ok: false, error: 'Missing id.' } }
    }
    const resolved = await resolvePhub4Player(id, options.timeoutMs ?? 5000)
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
  let lastData: unknown = { error: 'PHub 4 upstream error.' }

  for (const apiKey of keys) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 4500)
    try {
      const upstream = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      })
      const data = (await upstream.json().catch(() => ({}))) as unknown
      if (upstream.ok) {
        return { status: upstream.status, cacheControl, data }
      }
      lastStatus = upstream.status
      lastData = data
      if (upstream.status !== 401 && upstream.status !== 403 && upstream.status !== 429) {
        break
      }
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return { status: lastStatus, cacheControl: 'no-store', data: lastData }
}
