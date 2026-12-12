import { resolveAdultEmbedPlayer, type AdultEmbedResolvedPlayer } from './adultembed-core.js'

export const ADULT_API_BASE = 'https://adultembed.com/api'
export const ADULT_V1_BASE = 'https://adultembed.com/api/v1'

export function resolveAdultSectionApiKey(env?: Record<string, string | undefined>): string {
  const source = env ?? (typeof process !== 'undefined' ? process.env : undefined)
  return (source?.ADULT_API_KEY || source?.ADULTEMBED_API_KEY || '').trim()
}

const ALLOWED_V1_SEARCH_PARAMS = [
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
] as const

const ALLOWED_BROWSE_PARAMS = [
  'orientation',
  'categories',
  'tags',
  'performers',
  'studios',
  'content_type',
  'source_type',
  'search',
  'sort',
  'page',
  'page_size',
  'per_page',
] as const

const ALLOWED_PERFORMER_FIND_PARAMS = [
  'hair',
  'ethnicity',
  'nationality',
  'eyes',
  'min_height',
  'max_height',
  'fake_boobs',
  'query',
  'min_videos',
  'page',
  'per_page',
] as const

export function buildAdultSectionTarget(searchParams: URLSearchParams): {
  url: string
  method: 'GET' | 'POST'
  cacheControl: string
} {
  const action = (searchParams.get('action') || 'browse').trim().toLowerCase()
  const out = new URLSearchParams()

  const copyAllowed = (keys: readonly string[]) => {
    for (const k of keys) {
      const val = searchParams.get(k)
      if (val !== null && val.trim() !== '') {
        out.set(k, val.trim())
      }
    }
  }

  if (action === 'get-embed') {
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^adult-/, '').trim())
    return {
      url: `${ADULT_API_BASE}/videos/${id}/get-embed/`,
      method: 'POST',
      cacheControl: 'no-store',
    }
  }

  if (action === 'track-view') {
    return {
      url: `${ADULT_API_BASE}/track/view/`,
      method: 'POST',
      cacheControl: 'no-store',
    }
  }

  if (action === 'search') {
    copyAllowed(ALLOWED_V1_SEARCH_PARAMS)
    if (!out.has('per_page')) out.set('per_page', '24')
    if (!out.has('sort')) out.set('sort', 'popular')
    return {
      url: `${ADULT_V1_BASE}/search?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (action === 'video') {
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^adult-/, '').trim())
    copyAllowed(['lang'])
    const qs = out.toString()
    return {
      url: `${ADULT_V1_BASE}/videos/${id}${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (action === 'videos') {
    copyAllowed(['ids', 'lang'])
    return {
      url: `${ADULT_V1_BASE}/videos?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
    }
  }

  if (action === 'related') {
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^adult-/, '').trim())
    copyAllowed(['limit', 'lang'])
    const qs = out.toString()
    return {
      url: `${ADULT_V1_BASE}/videos/${id}/related${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 's-maxage=900, stale-while-revalidate=1800',
    }
  }

  if (action === 'status') {
    const ids = searchParams.get('ids')
    if (ids && ids.trim()) {
      out.set('ids', ids.trim())
      return {
        url: `${ADULT_API_BASE}/videos/status/?${out.toString()}`,
        method: 'GET',
        cacheControl: 'no-store',
      }
    }
    const id = encodeURIComponent((searchParams.get('id') || '').replace(/^adult-/, '').trim())
    return {
      url: `${ADULT_V1_BASE}/videos/${id}/status`,
      method: 'GET',
      cacheControl: 'no-store',
    }
  }

  if (action === 'removed') {
    copyAllowed(['since', 'page', 'per_page'])
    const qs = out.toString()
    return {
      url: `${ADULT_V1_BASE}/videos/removed${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 's-maxage=900, stale-while-revalidate=1800',
    }
  }

  if (action === 'random') {
    copyAllowed([...ALLOWED_V1_SEARCH_PARAMS, 'count'])
    const qs = out.toString()
    return {
      url: `${ADULT_V1_BASE}/videos/random${qs ? `?${qs}` : ''}`,
      method: 'GET',
      cacheControl: 'no-store',
    }
  }

  if (action === 'trending') {
    copyAllowed([...ALLOWED_V1_SEARCH_PARAMS, 'period'])
    if (!out.has('per_page')) out.set('per_page', '24')
    if (!out.has('period')) out.set('period', 'week')
    return {
      url: `${ADULT_V1_BASE}/videos/trending?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=600, stale-while-revalidate=1800',
    }
  }

  if (action === 'suggest') {
    copyAllowed(['q', 'limit'])
    return {
      url: `${ADULT_V1_BASE}/suggest?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
    }
  }

  if (action === 'performers-find') {
    copyAllowed(ALLOWED_PERFORMER_FIND_PARAMS)
    if (!out.has('per_page')) out.set('per_page', '24')
    return {
      url: `${ADULT_V1_BASE}/performers/find?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=900, stale-while-revalidate=1800',
    }
  }

  if (action === 'performers-attributes') {
    return {
      url: `${ADULT_V1_BASE}/performers/attributes`,
      method: 'GET',
      cacheControl: 's-maxage=3600, stale-while-revalidate=7200',
    }
  }

  if (action === 'performer') {
    const slug = encodeURIComponent((searchParams.get('slug') || '').trim())
    return {
      url: `${ADULT_V1_BASE}/performers/${slug}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'category') {
    const slug = encodeURIComponent((searchParams.get('slug') || '').trim())
    return {
      url: `${ADULT_V1_BASE}/categories/${slug}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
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
      url: `${ADULT_V1_BASE}/${action}?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'metadata') {
    copyAllowed(['type', 'limit'])
    return {
      url: `${ADULT_API_BASE}/database/metadata/?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=1800, stale-while-revalidate=3600',
    }
  }

  if (action === 'changelog') {
    copyAllowed([...ALLOWED_BROWSE_PARAMS, 'since'])
    return {
      url: `${ADULT_API_BASE}/changelog/?${out.toString()}`,
      method: 'GET',
      cacheControl: 's-maxage=60, stale-while-revalidate=120',
    }
  }

  if (action === 'stats') {
    return {
      url: `${ADULT_API_BASE}/stats/`,
      method: 'GET',
      cacheControl: 'no-store',
    }
  }

  // Default: 'browse' (GET /api/database/browse/)
  copyAllowed(ALLOWED_BROWSE_PARAMS)
  if (!out.has('orientation')) out.set('orientation', 'all')
  if (!out.has('page_size') && !out.has('per_page')) out.set('page_size', '24')
  if (!out.has('sort')) out.set('sort', 'popular')
  return {
    url: `${ADULT_API_BASE}/database/browse/?${out.toString()}`,
    method: 'GET',
    cacheControl: 's-maxage=600, stale-while-revalidate=1800',
  }
}

export interface AdultSectionResolvedPlayer extends AdultEmbedResolvedPlayer {
  signedPlayerUrl: string | null
}

async function fetchSignedEmbedUrl(
  cleanId: string,
  siteUrl: string | undefined,
  apiKey: string,
  timeoutMs: number,
): Promise<string | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${ADULT_API_BASE}/videos/${encodeURIComponent(cleanId)}/get-embed/`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(apiKey ? { 'X-API-Key': apiKey } : {}),
        ...(siteUrl ? { 'X-Site-URL': siteUrl } : {}),
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
    })
    if (!res.ok) return null
    const data = (await res.json().catch(() => null)) as { player_url?: string } | null
    return data?.player_url || null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function resolveAdultSectionPlayer(
  rawId: string,
  options: { siteUrl?: string; apiKey?: string; timeoutMs?: number } = {},
): Promise<AdultSectionResolvedPlayer> {
  const cleanId = rawId.replace(/^adult-|^ae-/, '').trim()
  const timeoutMs = options.timeoutMs ?? 4200
  const [resolved, signedPlayerUrl] = await Promise.all([
    resolveAdultEmbedPlayer(cleanId, timeoutMs),
    fetchSignedEmbedUrl(cleanId, options.siteUrl, options.apiKey || '', Math.min(timeoutMs, 2800)),
  ])
  return {
    ...resolved,
    signedPlayerUrl,
    embedUrl: signedPlayerUrl || resolved.embedUrl,
  }
}

export async function proxyAdultSectionRequest(options: {
  searchParams: URLSearchParams
  env?: Record<string, string | undefined>
  apiKey?: string
  siteUrl?: string
  body?: unknown
  timeoutMs?: number
}): Promise<{ status: number; cacheControl: string; data: unknown }> {
  const apiKey = options.apiKey ?? resolveAdultSectionApiKey(options.env)
  const action = (options.searchParams.get('action') || 'browse').trim().toLowerCase()

  if (action === 'resolve-player') {
    const id = (options.searchParams.get('id') || '').trim()
    if (!id) {
      return {
        status: 400,
        cacheControl: 'no-store',
        data: { ok: false, error: 'Missing id parameter.' },
      }
    }
    const resolved = await resolveAdultSectionPlayer(id, {
      siteUrl: options.siteUrl,
      apiKey,
      timeoutMs: options.timeoutMs ?? 4200,
    })
    return {
      status: 200,
      cacheControl: 's-maxage=300, stale-while-revalidate=600',
      data: resolved,
    }
  }

  const { url, method, cacheControl } = buildAdultSectionTarget(options.searchParams)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 4500)

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(apiKey ? { 'X-API-Key': apiKey } : {}),
      ...(options.siteUrl ? { 'X-Site-URL': options.siteUrl } : {}),
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    }
    const init: RequestInit = { method, signal: controller.signal, headers }
    if (method === 'POST' && options.body && typeof options.body === 'object') {
      headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(options.body)
    }

    const upstream = await fetch(url, init)
    const data = (await upstream.json().catch(() => ({}))) as unknown
    return { status: upstream.status, cacheControl, data }
  } finally {
    clearTimeout(timeoutId)
  }
}
