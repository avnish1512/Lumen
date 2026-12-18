// Consolidated API function. Vercel's Hobby plan caps a deployment at 12
// serverless functions, so the endpoints added later (trailer, poster,
// profiles, watch-party, accounts) are served from this single function and
// routed here by rewrites in vercel.json (e.g. /api/poster -> /api/hub?kind=poster).
//
// The local Vite dev server still serves each /api/* path via its own dev
// proxy, so this consolidation only affects the production (Vercel) runtime.

import {
  fetchAccountProfiles,
  saveAccountProfiles,
  fetchUserWatchProgress,
  saveUserWatchRecord,
  deleteUserWatchRecord,
  batchSaveUserWatchRecords,
  buildWatchRecordKey,
  normalizeAccountEmail,
  normalizeContentId,
  normalizeContentType,
  normalizeOptionalProfileName,
  normalizeProfileName,
  type WatchProgressRecord,
  supabaseConfigFromEnv,
  type StoredProfile,
} from './_lib/supabase-core.js'
import { findDuplicateProfileName } from './_lib/watch-history-shared.js'
import {
  createSessionToken,
  verifySessionToken,
  extractBearerToken,
} from './_lib/auth-token.js'
import {
  analyzeSmartVideoUrl,
  openSmartMp4Stream,
  sanitizeFileName,
} from './_lib/smart-download-core.js'
import {
  extractClientPublicIp,
  proxyIpApiLookup,
  resolveIpApiKey,
} from './_lib/ipapi-core.js'
import { fetchVidsrcDownloadOptions } from './_lib/vidsrc-dl-core.js'
import {
  getUserActiveVpnSession,
  listOperationalVpnServers,
  listVpnCountries,
  markVpnSessionDisconnected,
  provisionVpnConfiguration,
  revokeUserVpnDevice,
} from './_lib/vpn-control-core.js'
import {
  createTmdbTrailerAuthChain,
  fetchTmdbTrailerYoutubeId,
} from './_lib/tmdb-trailer-core.js'
import { fetchPosterImage, posterKeysFromEnv } from './_lib/poster-core.js'
import {
  fetchMangaChapter,
  fetchMangaDetail,
  fetchMangaList,
  searchMangaList,
} from './_lib/mangahook-core.js'
import {
  fetchLiveImage,
  fetchLiveMatches,
  fetchLiveSports,
  fetchLiveStreams,
} from './_lib/livetv-core.js'

import {
  createInvite,
  getParty,
  incomingInvites,
  listAccountEmails,
  updateParty,
} from './_lib/watch-party-core.js'
import {
  adminEmailFromEnv,
  deleteAccount,
  listAccounts,
  resolveAdminPassword,
  revealPassword,
  saveAccount,
  setAdminPassword,
  verifyAccount,
} from './_lib/accounts-core.js'
import type { SupabaseConfig } from './_lib/supabase-core.js'
import {
  fetchDevices,
  registerDevice,
  removeDevice,
  removeOtherDevices,
  type DeviceRecord,
} from './_lib/devices-core.js'
import {
  resolveStreamSources,
  type ResolveStreamRequest,
} from './_lib/stream-resolver-core.js'
import { handleStreamProxyRequest } from './_lib/stream-proxy-core.js'
import {
  proxyAdultEmbedRequest,
  resolveAdultEmbedApiKey,
} from './_lib/adultembed-core.js'
import {
  handlePhub4Webhook,
  proxyPhub4Request,
} from './_lib/phub4-core.js'

const inMemoryProfilesMap = new Map<string, StoredProfile[]>()
let globalLordPin = '1408'
let globalPhubRefreshSeed = 0

type QueryValue = string | string[] | undefined

type ApiRequest = {
  method?: string
  query: Record<string, QueryValue>
  body?: unknown
  headers?: Record<string, string | string[] | undefined>
  socket?: { remoteAddress?: string }
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown
}

// Constant-time string comparison to avoid leaking the secret via timing.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return mismatch === 0
}

// In-memory sliding window rate limiter
type RateLimitBucket = { count: number; resetAt: number }
const rateLimitBuckets = new Map<string, RateLimitBucket>()

function getClientIp(req: ApiRequest): string {
  const forwarded = req.headers?.['x-forwarded-for']
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded
  if (forwardedIp) return forwardedIp.split(',')[0].trim()
  const realIp = req.headers?.['x-real-ip']
  return String(Array.isArray(realIp) ? realIp[0] : realIp || 'unknown')
}

function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const bucket = rateLimitBuckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (bucket.count >= limit) {
    return false
  }
  bucket.count += 1
  return true
}

// Privileged actions (viewing/editing accounts, changing the Lord PIN) require
// the admin credential, presented by the client via the `x-admin-key` header or
// an `adminKey` body field. It's matched against ADMIN_PASSWORD (the admin's
// login password) or, if configured, a separate ADMIN_SECRET. The old "trust
// the admin email" check was exploitable, so a matching credential is now
// mandatory — if neither env var is set, all privileged actions are denied.
// (This is intentionally distinct from the 4-digit Lord PIN.)
async function adminAuthorized(
  env: Record<string, string | undefined>,
  config: SupabaseConfig | null,
  req: ApiRequest,
  body: Record<string, unknown>,
): Promise<boolean> {
  const header = req.headers?.['x-admin-key']
  const headerKey = Array.isArray(header) ? header[0] : header
  const provided = String(headerKey ?? body.adminKey ?? '')
  if (!provided) return false
  const adminPassword = await resolveAdminPassword(env, config)
  const candidates = [adminPassword, env.ADMIN_SECRET].filter(Boolean) as string[]
  return candidates.some((candidate) => safeEqual(provided, candidate))
}

type ApiResponse = {
  setHeader: (name: string, value: string) => void
  status: (code: number) => ApiResponse
  json: (body: unknown) => void
  end: (body?: unknown) => void
  write?: (chunk: unknown) => boolean
  headersSent?: boolean
}

function qv(value: QueryValue) {
  return Array.isArray(value) ? value[0] : value
}

function parseBody(req: ApiRequest): Record<string, unknown> {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}')
    } catch {
      return {}
    }
  }
  return (req.body as Record<string, unknown>) ?? {}
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const env = process.env as Record<string, string | undefined>
  const kind = qv(req.query.kind) ?? ''
  // Supabase config (null when env vars are missing). Used by the profiles,
  // lord-pin, accounts, watch-party and devices handlers below.
  const config = supabaseConfigFromEnv(env)

  // ---- trailer (public) ----
  if (kind === 'trailer') {
    res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate=604800')
    try {
      const youtubeId = await fetchTmdbTrailerYoutubeId(createTmdbTrailerAuthChain(env), {
        tmdbId: qv(req.query.tmdbId) ? Number(qv(req.query.tmdbId)) : undefined,
        imdbId: qv(req.query.imdbId) || undefined,
        type: qv(req.query.type) === 'tv' ? 'tv' : 'movie',
      })
      res.status(200).json({ youtubeId })
    } catch (error) {
      res.status(502).json({ youtubeId: null, error: error instanceof Error ? error.message : 'TMDB error.' })
    }
    return
  }

  // ---- img (public image proxy, allowlisted hosts only) ----
  // Streams AniList cover art through our own (edge-cached) origin so anime
  // posters stay fast/reachable even when the AniList CDN is slow or blocked
  // on the viewer's network.
  if (kind === 'img') {
    const target = qv(req.query.url) ?? ''
    let allowed = false
    try {
      const parsed = new URL(target)
      const host = parsed.hostname.toLowerCase()
      allowed =
        parsed.protocol === 'https:' &&
        (host === 's4.anilist.co' ||
          host.endsWith('.anilist.co') ||
          host === 'eporner.com' ||
          host.endsWith('.eporner.com') ||
          host === 'upload18.cc' ||
          host.endsWith('.upload18.cc') ||
          host === 'pornapi.sbs' ||
          host.endsWith('.pornapi.sbs'))
    } catch {
      allowed = false
    }
    if (!allowed) {
      res.status(400).json({ error: 'Unsupported image URL.' })
      return
    }
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 3500)
      const upstream = await fetch(target, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      })
      clearTimeout(timeoutId)
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Image unavailable.' })
        return
      }
      const contentType = upstream.headers.get('content-type') ?? 'image/jpeg'
      if (!contentType.startsWith('image/')) {
        res.status(415).json({ error: 'Not an image.' })
        return
      }
      const bytes = await upstream.arrayBuffer()
      res.setHeader('Content-Type', contentType)
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
      res.end(Buffer.from(bytes))
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : 'Image proxy error.' })
    }
    return
  }

  // ---- poster (public, streams image bytes) ----
  if (kind === 'poster') {
    const image = await fetchPosterImage(posterKeysFromEnv(env), {
      imdbId: qv(req.query.imdb),
      tmdbId: qv(req.query.tmdb),
      kind: qv(req.query.thumb) === '1' ? 'thumbnail' : 'poster',
    })
    if (!image) {
      res.status(404).json({ error: 'Poster unavailable.' })
      return
    }
    res.setHeader('Content-Type', image.contentType)
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    res.end(Buffer.from(image.body))
    return
  }

  // ---- manga (public JSON proxy: MangaDex catalog + reading) ----
  if (kind === 'manga') {
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=3600')
    const action = qv(req.query.action) ?? 'list'
    try {
      if (action === 'search') {
        const query = (qv(req.query.query) ?? '').trim()
        if (!query) {
          res.status(400).json({ error: 'Provide query.' })
          return
        }
        res.status(200).json(await searchMangaList(query, qv(req.query.page)))
        return
      }
      if (action === 'detail') {
        const id = qv(req.query.id) || ''
        if (!id) {
          res.status(400).json({ error: 'Provide id.' })
          return
        }
        res.status(200).json(await fetchMangaDetail(id))
        return
      }
      if (action === 'chapter') {
        const id = qv(req.query.id) || ''
        const ch = qv(req.query.ch)
        if (!id || !ch) {
          res.status(400).json({ error: 'Provide id and ch.' })
          return
        }
        res.status(200).json(await fetchMangaChapter(id, ch))
        return
      }
      res.status(200).json(await fetchMangaList(qv(req.query.page)))
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : 'Manga source error.' })
    }
    return
  }

  // ---- livetv (public JSON + image proxy for the Streamed sports API) ----
  if (kind === 'livetv') {
    const action = qv(req.query.action) ?? 'matches'
    try {
      if (action === 'image') {
        const image = await fetchLiveImage(env, qv(req.query.path) ?? '')
        if (!image) {
          res.status(404).json({ error: 'Image unavailable.' })
          return
        }
        res.setHeader('Content-Type', image.contentType)
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400')
        res.end(Buffer.from(image.body))
        return
      }
      if (action === 'sports') {
        res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=3600')
        res.status(200).json(await fetchLiveSports(env))
        return
      }
      if (action === 'streams') {
        const source = qv(req.query.source)
        const id = qv(req.query.id) || ''
        if (!source || !id) {
          res.status(400).json({ error: 'Provide source and id.' })
          return
        }
        res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=60')
        res.status(200).json(await fetchLiveStreams(env, source, id))
        return
      }
      res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120')
      res.status(200).json(await fetchLiveMatches(env, qv(req.query.scope) ?? 'live'))
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : 'Live TV source error.' })
    }
    return
  }
  // ---- phub (Porn API proxy for 4K video catalog) ----
  if (kind === 'phub') {
    const endpoint = qv(req.query.endpoint) ?? '/movies'
    const page = qv(req.query.page) ?? '1'
    const limit = qv(req.query.limit) ?? '24'
    const categories = qv(req.query.categories)
    const search = qv(req.query.search)
    const pornstars = qv(req.query.pornstars)
    const apiKey = env.PHUB_API_KEY
    if (!apiKey) {
      res.status(503).json({ success: false, error: 'PHUB_API_KEY is not configured on the server.' })
      return
    }

    let targetUrl = `https://porn-api.com/api/v1/public${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
    const params = new URLSearchParams()
    if (page) params.set('page', page)
    if (limit) params.set('limit', limit)
    if (categories) params.set('categories', categories)
    if (search) params.set('search', search)
    if (pornstars) params.set('pornstars', pornstars)

    if (params.toString() && !targetUrl.includes('?')) {
      targetUrl += `?${params.toString()}`
    }

    try {
      const upstreamRes = await fetch(targetUrl, {
        headers: {
          'X-API-Key': apiKey,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      })
      const data = await upstreamRes.json()
      res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200')
      res.status(upstreamRes.status).json(data)
    } catch (error) {
      res.status(502).json({ success: false, error: error instanceof Error ? error.message : 'Could not reach Porn API.' })
    }
    return
  }
  // ---- eporner (Eporner API v2 proxy for PHub 3) ----
  if (kind === 'eporner') {
    const action = qv(req.query.action) ?? 'search'
    const query = qv(req.query.query) ?? 'all'
    const page = qv(req.query.page) ?? '1'
    const perPage = qv(req.query.per_page) ?? '24'
    const thumbsize = qv(req.query.thumbsize) ?? 'big'
    const order = qv(req.query.order) ?? 'top-weekly'
    const gay = qv(req.query.gay) ?? '0'
    const lq = qv(req.query.lq) ?? '1'
    const id = qv(req.query.id) || ''

    let targetUrl = ''
    if (action === 'id' && id) {
      targetUrl = `https://www.eporner.com/api/v2/video/id/?id=${encodeURIComponent(id)}&thumbsize=${encodeURIComponent(thumbsize)}&format=json`
    } else {
      targetUrl = `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(query)}&per_page=${encodeURIComponent(perPage)}&page=${encodeURIComponent(page)}&thumbsize=${encodeURIComponent(thumbsize)}&order=${encodeURIComponent(order)}&gay=${encodeURIComponent(gay)}&lq=${encodeURIComponent(lq)}&format=json`
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 4000)
      const upstreamRes = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        },
      })
      clearTimeout(timeoutId)
      const data = await upstreamRes.json()
      res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200')
      res.status(upstreamRes.status).json(data)
    } catch (error) {
      res.status(502).json({ success: false, error: error instanceof Error ? error.message : 'Could not reach Eporner API.' })
    }
    return
  }

  // ---- vpn (WireGuard VPN control plane: countries, status, connect, disconnect, servers, configuration, revoke) ----
  if (kind === 'vpn') {
    const action = (qv(req.query.action) || 'countries').toLowerCase()
    const ip = getClientIp(req)
    res.setHeader('Cache-Control', 'no-store')

    if (action === 'countries') {
      const countries = await listVpnCountries(config, env)
      res.status(200).json({ ok: true, countries })
      return
    }

    const authHeader = Array.isArray(req.headers?.authorization)
      ? req.headers.authorization[0]
      : req.headers?.authorization
    const bearerToken = extractBearerToken(authHeader)
    const userSession = verifySessionToken(bearerToken, config, env)
    if (!userSession) {
      res.status(401).json({ ok: false, error: 'Authentication required for VPN access.' })
      return
    }

    if (action === 'servers') {
      const servers = await listOperationalVpnServers(config, env)
      res.status(200).json({
        ok: true,
        servers: servers.map((s) => ({
          id: s.id,
          country_code: s.country_code,
          name: s.name,
          region: s.region,
          status: s.status,
          active_peers: s.active_peers,
          max_peers: s.max_peers,
        })),
      })
      return
    }

    if (action === 'status') {
      const activeSession = await getUserActiveVpnSession(config, userSession.userId)
      const clientIp = extractClientPublicIp(req.headers, req.socket?.remoteAddress)
      const ipCheck = await proxyIpApiLookup({
        query: clientIp,
        apiKey: resolveIpApiKey(env),
      })
      res.status(200).json({
        ok: true,
        session: activeSession,
        network: ipCheck.status === 200 ? ipCheck.data : null,
      })
      return
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed.' })
      return
    }

    if (!checkRateLimit(`vpn:${userSession.userId}:${ip}`, 20, 60_000)) {
      res.status(429).json({ ok: false, error: 'Too many VPN control requests. Slow down.' })
      return
    }

    const vpnBody = parseBody(req)

    if (action === 'configuration' || action === 'connect') {
      const countryCode = String(vpnBody.countryCode || vpnBody.country_code || '')
      const deviceName = typeof vpnBody.deviceName === 'string' ? vpnBody.deviceName : undefined
      const platformRaw = String(vpnBody.platform || 'windows')
      const platform =
        platformRaw === 'macos' ||
        platformRaw === 'linux' ||
        platformRaw === 'android' ||
        platformRaw === 'ios' ||
        platformRaw === 'web'
          ? platformRaw
          : 'windows'

      const provisioned = await provisionVpnConfiguration({
        config,
        env,
        userEmail: userSession.userId,
        countryCode,
        deviceName,
        platform,
      })
      if (!provisioned.ok) {
        res.status(provisioned.status).json({ ok: false, error: provisioned.error })
        return
      }
      res.status(200).json({
        ok: true,
        session: provisioned.session,
        device: provisioned.device,
        server: provisioned.server
          ? {
              id: provisioned.server.id,
              country_code: provisioned.server.country_code,
              name: provisioned.server.name,
              region: provisioned.server.region,
              public_ip: provisioned.server.public_ip,
              endpoint_host: provisioned.server.endpoint_host,
              endpoint_port: provisioned.server.endpoint_port,
            }
          : null,
        wireguardConfig: provisioned.wireguardConfig,
      })
      return
    }

    if (action === 'disconnect') {
      const sessionId = typeof vpnBody.sessionId === 'string' ? vpnBody.sessionId : undefined
      const result = await markVpnSessionDisconnected({
        config,
        userEmail: userSession.userId,
        sessionId,
      })
      res.status(200).json(result)
      return
    }

    if (action === 'revoke') {
      const deviceId = String(vpnBody.deviceId || '')
      const result = await revokeUserVpnDevice({
        config,
        userEmail: userSession.userId,
        deviceId,
      })
      res.status(result.status).json(result)
      return
    }

    res.status(404).json({ ok: false, error: `Unknown VPN action "${action}".` })
    return
  }

  // ---- vidsrc-dl (dl.vidsrc.party direct download links & subtitles proxy) ----
  if (kind === 'vidsrc-dl') {
    const id = qv(req.query.id) || ''
    const mediaTypeRaw = qv(req.query.mediaType)
    const mediaType =
      mediaTypeRaw === 'tv' || mediaTypeRaw === 'anime' ? mediaTypeRaw : 'movie'
    const result = await fetchVidsrcDownloadOptions(
      {
        id,
        mediaType,
        season: qv(req.query.season) || undefined,
        episode: qv(req.query.episode) || undefined,
        quality: qv(req.query.quality) || undefined,
        format: qv(req.query.format) === 'mkv' ? 'mkv' : undefined,
        sub: qv(req.query.sub) || undefined,
        lang: qv(req.query.lang) || undefined,
        audio: qv(req.query.audio) || undefined,
      },
      env,
    )
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
    res.status(result.status).json(result.data)
    return
  }

  // ---- vpn-check (ipapi.is server-side VPN / IP / ASN intelligence proxy) ----
  if (kind === 'vpn-check') {
    const apiKey = resolveIpApiKey(env)
    const bodyData = req.method === 'POST' ? parseBody(req) : {}
    const ips = Array.isArray(bodyData.ips)
      ? bodyData.ips.map((entry: unknown) => String(entry))
      : undefined
    const explicitQuery =
      qv(req.query.q) ||
      qv(req.query.ip) ||
      (typeof bodyData.q === 'string' ? bodyData.q : '')
    const clientIp = !explicitQuery && !ips
      ? extractClientPublicIp(req.headers, req.socket?.remoteAddress)
      : undefined

    const result = await proxyIpApiLookup({
      query: explicitQuery || clientIp,
      ips,
      apiKey,
    })
    res.setHeader('Cache-Control', 'no-store')
    res.status(result.status).json(result.data)
    return
  }

  // ---- smart-download (Embed URL analyzer & verified MP4 downloader) ----
  if (kind === 'smart-download') {
    const action = qv(req.query.action) || 'analyze'
    const targetUrl = qv(req.query.url)

    if (action === 'download') {
      if (!targetUrl) {
        res.status(400).json({ ok: false, error: 'Missing url parameter.' })
        return
      }
      try {
        const fileName = sanitizeFileName(qv(req.query.filename) || 'video')
        const stream = await openSmartMp4Stream(targetUrl)
        if (!stream.ok || !stream.response?.body) {
          res.status(stream.status).json({ ok: false, error: stream.error || 'Download rejected.' })
          return
        }
        res.setHeader('Content-Type', stream.contentType || 'video/mp4')
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
        res.setHeader('Cache-Control', 'no-store')
        if (stream.contentLength) {
          res.setHeader('Content-Length', stream.contentLength)
        }
        res.status(200)
        const reader = stream.response.body.getReader()
        req.on?.('close', () => {
          void reader.cancel().catch(() => {})
        })
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) res.write?.(Buffer.from(value))
        }
        res.end()
      } catch (error) {
        if (!res.headersSent) {
          res.status(502).json({
            ok: false,
            error: error instanceof Error ? error.message : 'Smart MP4 download failed.',
          })
        } else {
          res.end()
        }
      }
      return
    }

    // Default: action === 'analyze'
    const bodyData = req.method === 'POST' ? parseBody(req) : {}
    const urlToAnalyze = targetUrl || String(bodyData.url ?? '').trim()
    if (!urlToAnalyze) {
      res.status(400).json({ ok: false, error: 'Please provide an embed URL to analyze.' })
      return
    }
    try {
      const result = await analyzeSmartVideoUrl(urlToAnalyze)
      res.setHeader('Cache-Control', 'no-store')
      res.status(200).json({ ok: true, result })
    } catch (error) {
      res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : 'URL analysis failed.',
      })
    }
    return
  }

  // ---- phub4 (pornapi.sbs Video Library v1 proxy for Lord section) ----
  if (kind === 'phub4') {
    const queryParams = new URLSearchParams()
    for (const [k, v] of Object.entries(req.query)) {
      if (k === 'kind' || v === undefined) continue
      const single = Array.isArray(v) ? v[0] : v
      if (single !== undefined && single !== '') {
        queryParams.set(k, String(single))
      }
    }
    try {
      const inmRaw = req.headers?.['if-none-match']
      const ifNoneMatch = Array.isArray(inmRaw) ? inmRaw[0] : inmRaw
      const result = await proxyPhub4Request({
        searchParams: queryParams,
        env,
        ifNoneMatch: typeof ifNoneMatch === 'string' ? ifNoneMatch : undefined,
        timeoutMs: 4800,
      })
      res.setHeader('Cache-Control', result.cacheControl)
      if (result.headers) {
        for (const [hKey, hVal] of Object.entries(result.headers)) {
          if (hVal) res.setHeader(hKey, hVal)
        }
      }
      if (result.status === 304) {
        res.status(304).end()
        return
      }
      res.status(result.status).json(result.data)
    } catch (error) {
      res.status(502).json({
        success: false,
        error: error instanceof Error ? error.message : 'Could not reach PHub 4 API.',
      })
    }
    return
  }

  // ---- phub4-webhook (Signed incremental video sync webhook from pornapi.sbs) ----
  if (kind === 'phub4-webhook') {
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed.' })
      return
    }
    let rawBody: string | Buffer = ''
    if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
      rawBody = req.body
    } else if (req.body && typeof req.body === 'object') {
      rawBody = JSON.stringify(req.body)
    }
    const sigRaw = req.headers?.['x-vl-signature']
    const evtRaw = req.headers?.['x-vl-event']
    const delRaw = req.headers?.['x-vl-delivery']
    const result = await handlePhub4Webhook({
      rawBody,
      signatureHeader: Array.isArray(sigRaw) ? sigRaw[0] : sigRaw,
      eventHeader: Array.isArray(evtRaw) ? evtRaw[0] : evtRaw,
      deliveryHeader: Array.isArray(delRaw) ? delRaw[0] : delRaw,
      env,
    })
    res.setHeader('Cache-Control', 'no-store')
    res.status(result.status).json(result.data)
    return
  }

  // ---- adultembed (AdultEmbed v1 API proxy for Lord section) ----
  if (kind === 'adultembed') {
    const queryParams = new URLSearchParams()
    for (const [k, v] of Object.entries(req.query)) {
      if (k === 'kind' || v === undefined) continue
      const single = Array.isArray(v) ? v[0] : v
      if (single !== undefined && single !== '') {
        queryParams.set(k, String(single))
      }
    }
    try {
      const originHeader = Array.isArray(req.headers?.origin)
        ? req.headers.origin[0]
        : req.headers?.origin
      const result = await proxyAdultEmbedRequest({
        searchParams: queryParams,
        apiKey: resolveAdultEmbedApiKey(env),
        siteUrl: originHeader || undefined,
        timeoutMs: 4500,
      })
      res.setHeader('Cache-Control', result.cacheControl)
      res.status(result.status).json(result.data)
    } catch (error) {
      res.status(502).json({
        success: false,
        error: error instanceof Error ? error.message : 'Could not reach AdultEmbed API.',
      })
    }
    return
  }

  const body = parseBody(req)

  // ---- admin login (server-only password) ----
  // The main account authenticates against ADMIN_PASSWORD held on the server,
  // so no admin password ships in the client bundle. Handled before the
  // Supabase gate so the admin can sign in even if Supabase is unavailable.
  if (kind === 'accounts' && qv(req.query.action) === 'verify') {
    const ip = getClientIp(req)
    if (!checkRateLimit(`login:${ip}`, 12, 60_000)) {
      res.setHeader('Cache-Control', 'no-store')
      res.status(429).json({ ok: false, error: 'Too many login attempts. Please try again later.' })
      return
    }
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const adminPassword = await resolveAdminPassword(env, config)
    if (email === adminEmailFromEnv(env) && adminPassword && safeEqual(password, adminPassword)) {
      const sessionToken = createSessionToken(email, config, env, 'Admin')
      res.setHeader('Cache-Control', 'no-store')
      res.status(200).json({ ok: true, sessionToken, user: { email, name: 'Admin' } })
      return
    }
    // Otherwise fall through to the table-backed verify in the accounts block.
  }

  // ---- profiles ----
  if (kind === 'profiles') {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (req.method === 'GET') {
        const email = (qv(req.query.email) ?? '').trim().toLowerCase()
        if (!email) {
          res.status(400).json({ ok: false, error: 'email is required.', profiles: null })
          return
        }
        let remoteProfiles: StoredProfile[] | null = null
        let dbFetchFailed = false
        if (config) {
          try {
            remoteProfiles = await fetchAccountProfiles(config, email)
          } catch {
            dbFetchFailed = true
          }
        }
        if (remoteProfiles && remoteProfiles.length > 0) {
          inMemoryProfilesMap.set(email, remoteProfiles)
        } else {
          const cached = inMemoryProfilesMap.get(email) ?? null
          if (cached && cached.length > 0) {
            remoteProfiles = cached
          } else if (dbFetchFailed) {
            res.status(502).json({ ok: false, configured: Boolean(config), error: 'Could not load profiles.', profiles: null })
            return
          }
        }
        res.status(200).json({ ok: true, configured: Boolean(config), profiles: remoteProfiles })
        return
      }
      const email = normalizeAccountEmail(String(body.email ?? ''))
      const profiles = body.profiles
      if (!email || !Array.isArray(profiles)) {
        res.status(400).json({ ok: false, error: 'email and profiles[] required.' })
        return
      }
      const duplicateProfile = findDuplicateProfileName(profiles as Array<{ name?: string | null }>)
      if (duplicateProfile) {
        res.status(400).json({
          ok: false,
          error: `Profile name "${duplicateProfile}" already exists (names are unique case-insensitively).`,
        })
        return
      }
      inMemoryProfilesMap.set(email, profiles as StoredProfile[])
      if (config) {
        try {
          await saveAccountProfiles(config, email, profiles as StoredProfile[])
        } catch {}
      }
      res.status(200).json({ ok: true, configured: Boolean(config) })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Profiles error.' })
    }
    return
  }

  // ---- watch-history (cross-device Continue Watching) ----
  if (kind === 'watch-history') {
    res.setHeader('Cache-Control', 'no-store')
    try {
      const authHeader = req.headers?.authorization || (req.headers as any)?.['Authorization']
      const bearerToken = extractBearerToken(authHeader)
      const session = verifySessionToken(bearerToken, config, env)
      if (bearerToken && !session) {
        res.status(401).json({ ok: false, error: 'Invalid or expired session token.' })
        return
      }
      const authenticatedUserId = session?.userId ?? null

      if (req.method === 'GET') {
        const queryKey = (qv(req.query.key) ?? '').trim()
        const keyParts = queryKey ? queryKey.split('::') : []
        const requestedUser = normalizeAccountEmail(
          qv(req.query.email) || qv(req.query.user_id) || keyParts[0] || queryKey,
        )
        let queryProfile = normalizeOptionalProfileName(
          qv(req.query.profile) ?? qv(req.query.profile_name) ?? '',
        )
        if (!queryProfile && keyParts.length > 1 && keyParts[1] !== 'continue_watching') {
          queryProfile = normalizeOptionalProfileName(keyParts[1])
        }
        const targetUserId = authenticatedUserId || requestedUser

        // Security check: if authenticated as user A, prevent accessing user B's history
        if (authenticatedUserId && requestedUser && requestedUser !== authenticatedUserId) {
          res.status(403).json({ ok: false, error: 'Forbidden. You cannot access another account\'s watch history.' })
          return
        }

        if (!targetUserId && !queryKey) {
          res.status(400).json({ ok: false, error: 'Authenticated session or email is required.', history: null })
          return
        }

        if (targetUserId === 'guest@apple-tv.com') {
          res.status(200).json({ ok: true, configured: Boolean(config), userId: 'guest@apple-tv.com', records: [], history: {} })
          return
        }

        let records: WatchProgressRecord[] = []
        let history: Record<string, unknown> = {}

        if (config && targetUserId) {
          const resData = await fetchUserWatchProgress(config, targetUserId, queryProfile || 'default')
          records = resData.records
          history = resData.history
        }

        res.status(200).json({
          ok: true,
          configured: Boolean(config),
          userId: targetUserId,
          profile: queryProfile || 'default',
          records,
          history,
        })
        return
      }

      // POST / PUT / DELETE
      const keyParts = body.key ? String(body.key).split('::') : []
      const recordObj =
        body.record && typeof body.record === 'object'
          ? (body.record as Record<string, unknown>)
          : null
      const firstBatchRecord =
        Array.isArray(body.records) && body.records[0] && typeof body.records[0] === 'object'
          ? (body.records[0] as Record<string, unknown>)
          : null
      const recordUser =
        (typeof recordObj?.user_id === 'string' && recordObj.user_id.trim()) ||
        (typeof recordObj?.id === 'string' && recordObj.id.split('::')[0]) ||
        (typeof firstBatchRecord?.user_id === 'string' && firstBatchRecord.user_id.trim()) ||
        (typeof firstBatchRecord?.id === 'string' && firstBatchRecord.id.split('::')[0]) ||
        ''
      const bodyUser = normalizeAccountEmail(
        keyParts[0] ||
          (body.user_id ? String(body.user_id) : '') ||
          (body.email ? String(body.email) : '') ||
          recordUser,
      )
      const targetUserId = authenticatedUserId || bodyUser
      let reqProfile = normalizeOptionalProfileName(
        qv(req.query.profile) ??
          qv(req.query.profile_name) ??
          (body.profile ? String(body.profile) : '') ??
          (body.profile_name ? String(body.profile_name) : '') ??
          (recordObj?.profile_name ? String(recordObj.profile_name) : '') ??
          '',
      )
      if (!reqProfile && keyParts.length > 1 && keyParts[1] !== 'continue_watching') {
        reqProfile = normalizeOptionalProfileName(keyParts[1])
      }
      const effectiveProfile = normalizeProfileName(reqProfile)

      if (authenticatedUserId && bodyUser && bodyUser !== authenticatedUserId) {
        res.status(403).json({ ok: false, error: 'Forbidden. You cannot modify another account\'s watch history.' })
        return
      }

      if (!targetUserId || targetUserId === 'guest@apple-tv.com') {
        res.status(401).json({ ok: false, error: 'Authenticated session required.' })
        return
      }

      // 0. Soft-delete / Tombstone watch progress record (whole title or single episode)
      if (req.method === 'DELETE' || body.action === 'delete' || body.action === 'remove') {
        const rawContentId = String(body.content_id || body.contentId || body.movieId || body.id || qv(req.query.content_id) || qv(req.query.movieId) || '').trim()
        const contentId = normalizeContentId(rawContentId)
        const tmdbId = body.tmdb_id || body.tmdbId || qv(req.query.tmdb_id) || qv(req.query.tmdbId)
        const imdbId = body.imdb_id || body.imdbId || qv(req.query.imdb_id) || qv(req.query.imdbId)
        const seasonRaw = body.season_number ?? body.season ?? qv(req.query.season_number) ?? qv(req.query.season)
        const episodeRaw = body.episode_number ?? body.episode ?? qv(req.query.episode_number) ?? qv(req.query.episode)
        const seasonNum = seasonRaw != null && seasonRaw !== '' && Number.isFinite(Number(seasonRaw)) ? Number(seasonRaw) : null
        const episodeNum = episodeRaw != null && episodeRaw !== '' && Number.isFinite(Number(episodeRaw)) ? Number(episodeRaw) : null
        const extraDeleteIds: Array<string | number> = []
        if (rawContentId && rawContentId !== contentId) extraDeleteIds.push(rawContentId)
        if (typeof tmdbId === 'string' || typeof tmdbId === 'number') extraDeleteIds.push(tmdbId)
        if (typeof imdbId === 'string' || typeof imdbId === 'number') extraDeleteIds.push(imdbId)
        if (config && contentId) {
          await deleteUserWatchRecord(
            config,
            targetUserId,
            contentId,
            extraDeleteIds,
            effectiveProfile,
            seasonNum,
            episodeNum,
          )
        }
        res.status(200).json({ ok: true, configured: Boolean(config) })
        return
      }

      // 1. Batch progress records (offline queue flush — always revive: false)
      if (Array.isArray(body.records)) {
        if (config) {
          await batchSaveUserWatchRecords(config, targetUserId, body.records as WatchProgressRecord[], effectiveProfile)
        }
        res.status(200).json({ ok: true, configured: Boolean(config) })
        return
      }

      // 2. Single WatchProgressRecord
      if (body.record && typeof body.record === 'object') {
        const rawRec = body.record as WatchProgressRecord
        const normCid = normalizeContentId(rawRec.content_id, (rawRec.movie as any)?.tmdbId)
        const normalizedRec: WatchProgressRecord = {
          ...rawRec,
          id: buildWatchRecordKey(targetUserId, normCid, rawRec.season_number, rawRec.episode_number, effectiveProfile),
          user_id: targetUserId,
          profile_name: normalizeProfileName(rawRec.profile_name || effectiveProfile),
          content_id: normCid,
          content_type: normalizeContentType(rawRec.content_type, rawRec.movie as any),
          revive: Boolean(rawRec.revive ?? body.revive),
        }
        if (config) {
          await saveUserWatchRecord(config, targetUserId, normalizedRec, effectiveProfile)
        }
        res.status(200).json({ ok: true, configured: Boolean(config) })
        return
      }

      // 3. Direct progress fields: content_id / movieId + progress_seconds
      if (body.content_id || body.contentId || body.movieId) {
        const movie = (body.movie && typeof body.movie === 'object' ? body.movie : (body.movieData && typeof body.movieData === 'object' ? body.movieData : {})) as Record<string, unknown>
        const contentId = normalizeContentId(String(body.content_id || body.contentId || body.movieId), (movie as any)?.tmdbId)
        const progressSeconds = typeof body.progress_seconds === 'number' ? body.progress_seconds : (typeof body.progressSeconds === 'number' ? body.progressSeconds : (typeof body.progress === 'number' ? body.progress : 0))
        const durationSeconds = typeof body.duration_seconds === 'number' ? body.duration_seconds : (typeof body.durationSeconds === 'number' ? body.durationSeconds : 7200)
        const season = body.season_number != null ? Number(body.season_number) : (body.season != null ? Number(body.season) : null)
        const episode = body.episode_number != null ? Number(body.episode_number) : (body.episode != null ? Number(body.episode) : null)
        const completed = Boolean(body.completed || (durationSeconds > 0 && progressSeconds >= 0.95 * durationSeconds))

        const rec: WatchProgressRecord = {
          id: buildWatchRecordKey(targetUserId, contentId, season, episode, effectiveProfile),
          user_id: targetUserId,
          profile_name: effectiveProfile,
          content_id: contentId,
          content_type: normalizeContentType(String(body.content_type || body.contentType || ''), movie as any),
          season_number: season,
          episode_number: episode,
          progress_seconds: progressSeconds,
          duration_seconds: durationSeconds,
          updated_at: new Date().toISOString(),
          completed,
          revive: Boolean(body.revive),
          movie,
        }

        if (config) {
          await saveUserWatchRecord(config, targetUserId, rec, effectiveProfile)
        }
        res.status(200).json({ ok: true, configured: Boolean(config), record: rec })
        return
      }

      res.status(400).json({ ok: false, error: 'Structured watch progress record required; legacy composite writes are disabled.' })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Watch-history error.' })
    }
    return
  }

  // ---- lord-pin ----
  if (kind === 'lord-pin') {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (req.method === 'GET') {
        // Resolve the current PIN server-side; never send it to the client.
        let pin = globalLordPin
        if (config) {
          try {
            const remotePin = await fetchAccountProfiles(config, 'admin_lord_pin')
            if (remotePin && remotePin.length > 0 && remotePin[0].name) {
              pin = remotePin[0].name
            }
          } catch {}
        }
        // `verify` compares a candidate PIN server-side and returns only ok/no.
        if (qv(req.query.action) === 'verify') {
          const ip = getClientIp(req)
          if (!checkRateLimit(`pin:${ip}`, 8, 60_000)) {
            res.status(429).json({ ok: false, error: 'Too many PIN attempts. Please wait a moment.' })
            return
          }
          res.status(200).json({ ok: safeEqual(String(qv(req.query.pin) ?? ''), pin) })
          return
        }
        res.status(200).json({ ok: true })
        return
      }
      const newPin = String(body.pin ?? '').trim()
      if (!(await adminAuthorized(env, config, req, body))) {
        res.status(403).json({ ok: false, error: 'Not authorized.' })
        return
      }
      if (!/^\d{4}$/.test(newPin)) {
        res.status(400).json({ ok: false, error: 'PIN must be 4 digits.' })
        return
      }
      globalLordPin = newPin
      if (config) {
        try {
          await saveAccountProfiles(config, 'admin_lord_pin', [{ name: newPin, avatarColor: 'lord' }])
        } catch {}
      }
      res.status(200).json({ ok: true })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Lord PIN error.' })
    }
    return
  }

  // ---- phub-refresh ----
  if (kind === 'phub-refresh' || kind === 'phub-seed') {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (req.method === 'GET') {
        let seed = globalPhubRefreshSeed
        if (config) {
          try {
            const remoteSeed = await fetchAccountProfiles(config, 'global_phub_refresh')
            if (remoteSeed && remoteSeed.length > 0 && remoteSeed[0].name) {
              const parsed = Number(remoteSeed[0].name)
              if (!Number.isNaN(parsed)) {
                seed = parsed
                globalPhubRefreshSeed = parsed
              }
            }
          } catch {}
        }
        res.status(200).json({ ok: true, seed, updatedAt: new Date().toISOString() })
        return
      }

      if (req.method === 'POST' || req.method === 'PUT') {
        const bodyAdminEmail = String(body.adminEmail ?? '').trim().toLowerCase()
        const expectedAdminEmail = adminEmailFromEnv(env)
        const isAuthorizedEmail = bodyAdminEmail === expectedAdminEmail
        const isAuthorizedKey = await adminAuthorized(env, config, req, body)

        if (!isAuthorizedEmail || !isAuthorizedKey) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }

        let newSeed = typeof body.seed === 'number' ? body.seed : Number(body.seed)
        if (Number.isNaN(newSeed) || !newSeed) {
          newSeed = (Date.now() % 1000000) + Math.floor(Math.random() * 1000) + 1
        }

        globalPhubRefreshSeed = newSeed
        if (config) {
          try {
            await saveAccountProfiles(config, 'global_phub_refresh', [
              { name: String(newSeed), avatarColor: String(Date.now()) },
            ])
          } catch {}
        }
        res.status(200).json({ ok: true, seed: newSeed, updatedAt: new Date().toISOString() })
        return
      }
      res.status(405).json({ ok: false, error: 'Method not allowed.' })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'PHub refresh error.' })
    }
    return
  }

  // Everything below needs Supabase.
  if (!config) {
    res.status(200).json({ ok: false, configured: false, profiles: null })
    return
  }

  // ---- watch-party ----
  if (kind === 'watch-party') {
    res.setHeader('Cache-Control', 'no-store')
    const action = qv(req.query.action) ?? ''
    try {
      if (req.method === 'GET') {
        if (action === 'friends') {
          const email = (qv(req.query.email) ?? '').trim().toLowerCase()
          if (!email || !email.includes('@')) {
            res.status(400).json({ ok: false, error: 'Valid email required.', friends: [] })
            return
          }
          const allEmails = await listAccountEmails(config)
          const isRegistered = email === adminEmailFromEnv(env) || allEmails.some((e) => e.toLowerCase() === email)
          if (!isRegistered) {
            res.status(403).json({ ok: false, error: 'Account not recognized.', friends: [] })
            return
          }
          const friends = allEmails.filter((c) => c.toLowerCase() !== email)
          res.status(200).json({ ok: true, configured: true, friends })
          return
        }
        if (action === 'incoming') {
          res.status(200).json({ ok: true, configured: true, invites: await incomingInvites(config, (qv(req.query.email) ?? '').toLowerCase()) })
          return
        }
        if (action === 'party') {
          const id = qv(req.query.id) ?? ''
          res.status(200).json({ ok: true, configured: true, party: id ? await getParty(config, id) : null })
          return
        }
        res.status(400).json({ ok: false, error: 'Unknown action.' })
        return
      }
      if (action === 'invite') {
        const hostEmail = String(body.hostEmail ?? '').toLowerCase()
        const guestEmail = String(body.guestEmail ?? '').toLowerCase()
        if (!hostEmail || !guestEmail || !body.movie) {
          res.status(400).json({ ok: false, error: 'hostEmail, guestEmail, movie required.' })
          return
        }
        res.status(200).json({ ok: true, configured: true, party: await createInvite(config, hostEmail, guestEmail, body.movie) })
        return
      }
      if (action === 'accept') {
        await updateParty(config, String(body.id), { status: 'accepted' })
        res.status(200).json({ ok: true })
        return
      }
      if (action === 'state') {
        const patch: Record<string, unknown> = {}
        if (body.playback) patch.playback = body.playback as { playing: boolean; time: number }
        if (body.screen_share) patch.screen_share = body.screen_share as { active: boolean; sharing_user?: string }
        if (body.signal) patch.signal = body.signal as Record<string, unknown>
        await updateParty(config, String(body.id), patch)
        res.status(200).json({ ok: true })
        return
      }
      if (action === 'end') {
        await updateParty(config, String(body.id), { status: 'ended' })
        res.status(200).json({ ok: true })
        return
      }
      res.status(400).json({ ok: false, error: 'Unknown action.' })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Watch-party error.' })
    }
    return
  }

  // ---- accounts ----
  if (kind === 'accounts') {
    res.setHeader('Cache-Control', 'no-store')
    const action = qv(req.query.action) ?? ''
    const adminEmail = adminEmailFromEnv(env)
    const isAdmin = () => adminAuthorized(env, config, req, body)
    try {
      if (req.method === 'POST' && action === 'verify') {
        const ip = getClientIp(req)
        if (!checkRateLimit(`login:${ip}`, 12, 60_000)) {
          res.status(429).json({ ok: false, error: 'Too many login attempts. Please wait a moment.' })
          return
        }
        const userEmail = String(body.email ?? '').toLowerCase()
        const ok = await verifyAccount(config, userEmail, String(body.password ?? ''))
        if (ok) {
          const sessionToken = createSessionToken(userEmail, config, env)
          res.status(200).json({ ok: true, sessionToken, user: { email: userEmail, name: userEmail.split('@')[0] } })
          return
        }
        res.status(200).json({ ok: false })
        return
      }
      if (req.method === 'GET' && action === 'list') {
        if (!(await isAdmin())) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }
        // Never include the admin account in the manageable list.
        const accounts = (await listAccounts(config)).filter(
          (account) => account.email.toLowerCase() !== adminEmail,
        )
        res.status(200).json({ ok: true, configured: true, accounts })
        return
      }
      if (req.method === 'GET' && action === 'reveal') {
        if (!(await isAdmin())) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }
        const email = (qv(req.query.email) ?? '').trim().toLowerCase()
        if (!email || email === adminEmail) {
          res.status(400).json({ ok: false, error: 'Invalid account.' })
          return
        }
        res.status(200).json({ ok: true, password: await revealPassword(config, email) })
        return
      }
      if (req.method === 'POST' && action === 'set-admin-password') {
        if (!(await isAdmin())) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }
        const newPassword = String(body.newPassword ?? '')
        if (newPassword.length < 6) {
          res.status(400).json({ ok: false, error: 'Admin password must be at least 6 characters.' })
          return
        }
        await setAdminPassword(config, newPassword)
        res.status(200).json({ ok: true })
        return
      }
      if (req.method === 'POST' && action === 'save') {
        if (!(await isAdmin())) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }
        const email = String(body.email ?? '').trim().toLowerCase()
        const password = String(body.password ?? '')
        if (!email || !email.includes('@') || password.length < 4) {
          res.status(400).json({ ok: false, error: 'Valid email and password (4+ chars) required.' })
          return
        }
        if (email === adminEmail) {
          res.status(400).json({ ok: false, error: 'Use "Change admin password" for the main account.' })
          return
        }
        await saveAccount(config, email, password, String(body.previousEmail ?? '').toLowerCase() || undefined)
        res.status(200).json({ ok: true })
        return
      }
      if (req.method === 'POST' && action === 'delete') {
        if (!(await isAdmin())) {
          res.status(403).json({ ok: false, error: 'Not authorized.' })
          return
        }
        const email = String(body.email ?? '').toLowerCase()
        if (email === adminEmail) {
          res.status(400).json({ ok: false, error: 'The main account cannot be removed.' })
          return
        }
        await deleteAccount(config, email)
        res.status(200).json({ ok: true })
        return
      }
      res.status(400).json({ ok: false, error: 'Unknown action.' })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Accounts error.' })
    }
    return
  }

  // ---- devices (real logged-in device sessions per account) ----
  if (kind === 'devices') {
    res.setHeader('Cache-Control', 'no-store')
    const action = qv(req.query.action) ?? ''
    try {
      if (req.method === 'GET' && action === 'list') {
        const email = (qv(req.query.email) ?? '').trim().toLowerCase()
        if (!email) {
          res.status(400).json({ ok: false, error: 'email is required.', devices: [] })
          return
        }
        res.status(200).json({ ok: true, configured: true, devices: await fetchDevices(config, email) })
        return
      }
      const email = String(body.email ?? '').trim().toLowerCase()
      if (!email) {
        res.status(400).json({ ok: false, error: 'email is required.' })
        return
      }
      if (action === 'register') {
        const device = body.device as DeviceRecord | undefined
        if (!device || typeof device.id !== 'string') {
          res.status(400).json({ ok: false, error: 'device is required.' })
          return
        }
        res.status(200).json({ ok: true, configured: true, devices: await registerDevice(config, email, device) })
        return
      }
      if (action === 'remove') {
        const id = String(body.id ?? '')
        res.status(200).json({ ok: true, configured: true, devices: await removeDevice(config, email, id) })
        return
      }
      if (action === 'removeOthers') {
        const keepId = String(body.keepId ?? '')
        res.status(200).json({ ok: true, configured: true, devices: await removeOtherDevices(config, email, keepId) })
        return
      }
      res.status(400).json({ ok: false, error: 'Unknown action.' })
    } catch (error) {
      res.status(502).json({ ok: false, error: error instanceof Error ? error.message : 'Devices error.' })
    }
    return
  }

  // ---- stream-resolver ----
  if (kind === 'stream-resolver') {
    res.setHeader('Cache-Control', 'no-store')
    try {
      const tmdbId = qv(req.query.tmdbId) || (body.tmdbId ? String(body.tmdbId) : undefined)
      const imdbId = qv(req.query.imdbId) || (body.imdbId ? String(body.imdbId) : undefined)
      const title = String(qv(req.query.title) || body.title || '').trim()
      const mediaType = (qv(req.query.mediaType) || body.mediaType) as ResolveStreamRequest['mediaType']
      const season = Number(qv(req.query.season) || body.season) || undefined
      const episode = Number(qv(req.query.episode) || body.episode) || undefined
      const directUrl = qv(req.query.directUrl) || (body.directUrl ? String(body.directUrl) : undefined)
      const server = qv(req.query.server) || (body.server ? String(body.server) : undefined)
      const quality = qv(req.query.quality) || (body.quality ? String(body.quality) : undefined)

      const result = await resolveStreamSources({
        tmdbId,
        imdbId,
        title,
        mediaType,
        season,
        episode,
        directUrl,
        server,
        quality,
      })

      res.status(result.ok ? 200 : 404).json(result)
    } catch (error) {
      res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Stream resolution failed.',
      })
    }
    return
  }

  // ---- stream-proxy ----
  if (kind === 'stream-proxy') {
    const ip = getClientIp(req)
    if (!checkRateLimit(`stream-proxy:${ip}`, 120, 60_000)) {
      res.setHeader('Content-Type', 'application/json')
      res.status(429).json({ ok: false, error: 'Too many stream proxy requests. Please wait a moment.' })
      return
    }
    const targetUrl = (qv(req.query.url) ?? '').trim()
    let customHeaders: Record<string, string> | undefined
    try {
      const rawH = qv(req.query.headers)
      if (rawH) customHeaders = JSON.parse(rawH)
    } catch {}

    await handleStreamProxyRequest(req as any, res as any, targetUrl, customHeaders)
    return
  }

  // ---- anilist (AniList GraphQL proxy) ----
  if (kind === 'anilist') {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store')
      res.status(200).json({ ok: true })
      return
    }

    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' })
      return
    }

    try {
      const rawBody =
        typeof req.body === 'string'
          ? req.body
          : JSON.stringify(body ?? {})

      const upstream = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: rawBody,
      })

      const data = await upstream.json()
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')
      res.status(upstream.status).json(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AniList proxy failed'
      res.status(502).json({ error: message })
    }
    return
  }

  // ---- phub (proxy for porn-api.com) ----
  if (kind === 'phub') {
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=86400')
    const endpoint = qv(req.query.endpoint) ?? '/movies'
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(req.query)) {
      if (k !== 'kind' && k !== 'endpoint' && v) {
        query.set(k, String(v))
      }
    }
    try {
      const apiKey = (process.env.PHUB_API_KEY || '').trim()
      if (!apiKey) {
        res.status(503).json({ success: false, error: 'PHUB_API_KEY is not configured on the server.' })
        return
      }
      const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
      const targetUrl = `https://porn-api.com/api/v1/public${cleanEndpoint}${query.toString() ? `?${query.toString()}` : ''}`
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3500)
      const upstream = await fetch(targetUrl, {
        headers: { 'X-API-Key': apiKey },
        signal: controller.signal,
      })
      clearTimeout(timer)
      if (upstream.ok) {
        const json = await upstream.json()
        res.status(200).json(json)
        return
      }
      res.status(upstream.status).json({ error: 'Upstream error' })
    } catch (err) {
      res.status(502).json({ error: 'PHub proxy error' })
    }
    return
  }

  // ---- eporner (proxy for eporner.com) ----
  if (kind === 'eporner') {
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=86400')
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(req.query)) {
      if (k !== 'kind' && v) {
        query.set(k, String(v))
      }
    }
    if (!query.has('format')) {
      query.set('format', 'json')
    }
    try {
      const targetUrl = `https://www.eporner.com/api/v2/video/search/?${query.toString()}`
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3500)
      const upstream = await fetch(targetUrl, { signal: controller.signal })
      clearTimeout(timer)
      if (upstream.ok) {
        const json = await upstream.json()
        res.status(200).json(json)
        return
      }
      res.status(upstream.status).json({ error: 'Upstream error' })
    } catch (err) {
      res.status(502).json({ error: 'Eporner proxy error' })
    }
    return
  }

  // ---- xvid (proxy for xvidapi.com) ----
  if (kind === 'xvid') {
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=86400')
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(req.query)) {
      if (k !== 'kind' && v) {
        query.set(k, String(v))
      }
    }
    if (!query.has('ac')) query.set('ac', 'detail')
    if (!query.has('at')) query.set('at', 'json')
    if (!query.has('pagesize')) query.set('pagesize', '24')
    try {
      const targetUrl = `https://xvidapi.com/api.php/provide/vod?${query.toString()}`
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3500)
      const upstream = await fetch(targetUrl, { signal: controller.signal })
      clearTimeout(timer)
      if (upstream.ok) {
        const json = await upstream.json()
        res.status(200).json(json)
        return
      }
      res.status(upstream.status).json({ error: 'Upstream error' })
    } catch (err) {
      res.status(502).json({ error: 'Xvid proxy error' })
    }
    return
  }

  res.status(400).json({ ok: false, error: 'Unknown kind.' })
}
