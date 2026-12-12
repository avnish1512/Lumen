export const ADULTEMBED_V1_BASE = 'https://adultembed.com/api/v1'
export const DEFAULT_ADULTEMBED_API_KEY = ''

const ALLOWED_FILTER_PARAMS = [
  'query',
  'orientation',
  'content_type',
  'tags',
  'categories',
  'performers',
  'studios',
  'min_duration',
  'max_duration',
  'lang',
  'updated_since',
  'published_since',
  'quality',
  'sort',
  'page',
  'per_page',
]

export function resolveAdultEmbedApiKey(env?: Record<string, string | undefined>): string {
  const source = env ?? (typeof process !== 'undefined' ? process.env : undefined)
  return (source?.ADULTEMBED_API_KEY || DEFAULT_ADULTEMBED_API_KEY).trim()
}

export function buildAdultEmbedTarget(searchParams: URLSearchParams): {
  url: string
  method: 'GET' | 'POST'
  cacheControl: string
} {
  const action = (searchParams.get('action') || 'search').trim().toLowerCase()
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
    const id = encodeURIComponent((searchParams.get('id') || '').trim())
    copyAllowed(['lang'])
    const qs = out.toString()
    return {
      url: `${ADULTEMBED_V1_BASE}/videos/${id}${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (action === 'related') {
    const id = encodeURIComponent((searchParams.get('id') || '').trim())
    copyAllowed(['limit', 'lang'])
    const qs = out.toString()
    return {
      url: `${ADULTEMBED_V1_BASE}/videos/${id}/related${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 's-maxage=900, stale-while-revalidate=1800',
    }
  }

  if (action === 'status') {
    const id = encodeURIComponent((searchParams.get('id') || '').trim())
    return {
      url: `${ADULTEMBED_V1_BASE}/videos/${id}/status`,
      method: 'GET',
      cacheControl: 'no-store',
    }
  }

  if (action === 'random') {
    copyAllowed([...ALLOWED_FILTER_PARAMS, 'count'])
    const qs = out.toString()
    return {
      url: `${ADULTEMBED_V1_BASE}/videos/random${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 'no-store',
    }
  }

  if (action === 'trending') {
    copyAllowed([...ALLOWED_FILTER_PARAMS, 'period'])
    if (!out.has('per_page')) out.set('per_page', '24')
    if (!out.has('period')) out.set('period', 'week')
    const qs = out.toString()
    return {
      url: `${ADULTEMBED_V1_BASE}/videos/trending?${qs}`,
      method: 'GET',
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (
    action === 'categories' ||
    action === 'tags' ||
    action === 'performers' ||
    action === 'studios'
  ) {
    copyAllowed(['query', 'sort', 'page', 'per_page'])
    if (!out.has('per_page')) out.set('per_page', '24')
    return {
      url: `${ADULTEMBED_V1_BASE}/${action}?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'performer') {
    const slug = encodeURIComponent((searchParams.get('slug') || '').trim())
    return {
      url: `${ADULTEMBED_V1_BASE}/performers/${slug}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'suggest') {
    copyAllowed(['q', 'limit'])
    return {
      url: `${ADULTEMBED_V1_BASE}/suggest?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
    }
  }

  // Default: 'search'
  copyAllowed(ALLOWED_FILTER_PARAMS)
  if (!out.has('per_page')) out.set('per_page', '24')
  if (!out.has('sort')) out.set('sort', 'popular')
  return {
    url: `${ADULTEMBED_V1_BASE}/search?${out.toString()}`,
    method: 'GET',
    cacheControl: 's-maxage=600, stale-while-revalidate=1800',
  }
}

export interface AdultEmbedResolvedPlayer {
  ok: boolean
  videoId: string
  embedUrl: string
  fallbackEmbedUrl: string
  directVideoUrl: string | null
  upstreamUrl: string | null
  activeHost: 'pornalizer.app' | 'adultembed.com'
}

interface ParsedPlayerSource {
  id: number
  label: string
  source_type?: string
}

async function inspectAndResolveEmbedHost(
  host: 'pornalizer.app' | 'adultembed.com',
  cleanId: string,
  timeoutMs: number,
): Promise<{
  healthy: boolean
  embedUrl: string
  directVideoUrl: string | null
  upstreamUrl: string | null
}> {
  const embedUrl = `https://${host}/player/embed/${encodeURIComponent(cleanId)}/`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const pageRes = await fetch(embedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    })
    if (!pageRes.ok) {
      return { healthy: false, embedUrl, directVideoUrl: null, upstreamUrl: null }
    }
    const html = await pageRes.text()
    if (/removed or is temporarily unavailable|video unavailable|not found/i.test(html) && !html.includes('NONCE')) {
      return { healthy: false, embedUrl, directVideoUrl: null, upstreamUrl: null }
    }

    const nonce = html.match(/const NONCE\s*=\s*"([^"]+)"/)?.[1]
    const sourcesRaw = html.match(/const SOURCES\s*=\s*(\[[^\n;]*\])/)?.[1]
    if (!nonce || !sourcesRaw) {
      return { healthy: false, embedUrl, directVideoUrl: null, upstreamUrl: null }
    }

    let sources: ParsedPlayerSource[] = []
    try {
      sources = JSON.parse(sourcesRaw) as ParsedPlayerSource[]
    } catch {
      return { healthy: true, embedUrl, directVideoUrl: null, upstreamUrl: null }
    }

    const cookies =
      typeof pageRes.headers.getSetCookie === 'function'
        ? pageRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
        : ''

    // Prefer Direct CDN sources first so native <video> plays with zero third-party iframe blocks.
    const sortedSources = [...sources].sort((a, b) => {
      const aDirect = a.source_type === 'direct' || /direct/i.test(a.label) ? 0 : 1
      const bDirect = b.source_type === 'direct' || /direct/i.test(b.label) ? 0 : 1
      return aDirect - bDirect
    })

    let firstUpstream: string | null = null
    for (const src of sortedSources) {
      try {
        const resolveRes = await fetch(`https://${host}/player/resolve/${encodeURIComponent(cleanId)}/`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Referer: embedUrl,
            Origin: `https://${host}`,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            ...(cookies ? { Cookie: cookies } : {}),
          },
          body: JSON.stringify({ n: nonce, source_id: src.id }),
        })
        if (!resolveRes.ok) continue
        const resolvedJson = (await resolveRes.json()) as { r?: string; t?: string }
        const redirectPath = resolvedJson.r || (resolvedJson.t ? `/player/r/${resolvedJson.t}/` : '')
        if (!redirectPath) continue

        const tokenRes = await fetch(new URL(redirectPath, `https://${host}`).toString(), {
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Referer: embedUrl,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          },
        })
        const loc = tokenRes.headers.get('location')
        if (!loc) continue
        if (!firstUpstream) firstUpstream = loc
        if (/\.(mp4|m3u8|webm|mov)(\?|#|$)/i.test(loc)) {
          return {
            healthy: true,
            embedUrl,
            directVideoUrl: loc,
            upstreamUrl: loc,
          }
        }
      } catch {
        // try next source
      }
    }

    return {
      healthy: true,
      embedUrl,
      directVideoUrl: null,
      upstreamUrl: firstUpstream,
    }
  } catch {
    return { healthy: false, embedUrl, directVideoUrl: null, upstreamUrl: null }
  } finally {
    clearTimeout(timer)
  }
}

export async function resolveAdultEmbedPlayer(
  rawId: string,
  timeoutMs = 4200,
): Promise<AdultEmbedResolvedPlayer> {
  const cleanId = rawId.replace(/^adult-|^ae-/, '').trim()
  const primary = await inspectAndResolveEmbedHost('pornalizer.app', cleanId, timeoutMs)
  if (primary.healthy && primary.directVideoUrl) {
    return {
      ok: true,
      videoId: cleanId,
      embedUrl: primary.embedUrl,
      fallbackEmbedUrl: `https://adultembed.com/player/embed/${encodeURIComponent(cleanId)}/`,
      directVideoUrl: primary.directVideoUrl,
      upstreamUrl: primary.upstreamUrl,
      activeHost: 'pornalizer.app',
    }
  }

  const mirror = await inspectAndResolveEmbedHost('adultembed.com', cleanId, timeoutMs)
  if (mirror.healthy && (mirror.directVideoUrl || !primary.healthy)) {
    return {
      ok: true,
      videoId: cleanId,
      embedUrl: mirror.embedUrl,
      fallbackEmbedUrl: `https://pornalizer.app/player/embed/${encodeURIComponent(cleanId)}/`,
      directVideoUrl: mirror.directVideoUrl,
      upstreamUrl: mirror.upstreamUrl,
      activeHost: 'adultembed.com',
    }
  }

  if (primary.healthy && primary.upstreamUrl) {
    return {
      ok: true,
      videoId: cleanId,
      embedUrl: primary.embedUrl,
      fallbackEmbedUrl: `https://adultembed.com/player/embed/${encodeURIComponent(cleanId)}/`,
      directVideoUrl: primary.directVideoUrl,
      upstreamUrl: primary.upstreamUrl,
      activeHost: 'pornalizer.app',
    }
  }

  return {
    ok: primary.healthy,
    videoId: cleanId,
    embedUrl: primary.embedUrl,
    fallbackEmbedUrl: `https://adultembed.com/player/embed/${encodeURIComponent(cleanId)}/`,
    directVideoUrl: null,
    upstreamUrl: primary.upstreamUrl,
    activeHost: 'pornalizer.app',
  }
}

export async function proxyAdultEmbedRequest(options: {
  searchParams: URLSearchParams
  apiKey?: string
  siteUrl?: string
  timeoutMs?: number
}): Promise<{ status: number; cacheControl: string; data: unknown }> {
  const action = (options.searchParams.get('action') || 'search').trim().toLowerCase()
  if (action === 'resolve-player') {
    const id = (options.searchParams.get('id') || '').trim()
    if (!id) {
      return {
        status: 400,
        cacheControl: 'no-store',
        data: { ok: false, error: 'Missing id parameter.' },
      }
    }
    const resolved = await resolveAdultEmbedPlayer(id, options.timeoutMs ?? 4200)
    return {
      status: 200,
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
      data: resolved,
    }
  }

  const { url, method, cacheControl } = buildAdultEmbedTarget(options.searchParams)
  const apiKey = options.apiKey || resolveAdultEmbedApiKey()
  if (!apiKey) {
    return {
      status: 503,
      cacheControl: 'no-store',
      data: { ok: false, error: 'ADULTEMBED_API_KEY is not configured on the server.' },
    }
  }
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 4500)

  try {
    const upstream = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-API-Key': apiKey,
        ...(options.siteUrl ? { 'X-Site-URL': options.siteUrl } : {}),
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
    })
    const data = await upstream.json()
    return {
      status: upstream.status,
      cacheControl,
      data,
    }
  } finally {
    clearTimeout(timeoutId)
  }
}
