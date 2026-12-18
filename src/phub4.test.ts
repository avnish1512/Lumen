import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_PHUB4_PRIMARY_KEY,
  buildPhub4EmbedUrl,
  buildPhub4Target,
  getPhub4SyncSnapshot,
  handlePhub4Webhook,
  proxyPhub4Request,
  resolvePhub4ApiKey,
  resolvePhub4ApiKeys,
  resolvePhub4Player,
  syncPhub4Incremental,
  verifyPhub4WebhookSignature,
} from '../api/_lib/phub4-core'
import {
  INITIAL_PHUB4_VIDEOS,
  PHUB4_PAGE_SIZE,
  filterPhub4VideosLocally,
  normalizePhub4PageVideos,
  phub4ToMovie,
} from './phub4-api'
import { isHentaiMovie, isLordAdultMovie, isPhub4Movie, isPhubMovie, sanitizeMovieEmbed } from './App'
import { normalizeMovie } from './omdb'
import { buildStreamUrl } from './tmdb'

describe('PHub 4 API core, isolation, and player resolution', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uses a single PHUB4_API_KEY without fallback key rotation', () => {
    expect(resolvePhub4ApiKey({})).toBe(DEFAULT_PHUB4_PRIMARY_KEY)
    expect(resolvePhub4ApiKeys({})).toEqual(
      DEFAULT_PHUB4_PRIMARY_KEY ? [DEFAULT_PHUB4_PRIMARY_KEY] : [],
    )

    const configured = resolvePhub4ApiKeys({
      PHUB4_API_KEY: 'vlk_single_1',
      PHUB4_API_KEY_FALLBACK: 'vlk_ignored_fallback',
    })
    expect(configured).toEqual(['vlk_single_1'])
  })

  it('builds upstream targets for videos, taxonomies, video detail, and search', () => {
    const videosTarget = buildPhub4Target(
      new URLSearchParams('action=videos&tag=brunette&has_4k=true&page=2'),
    )
    expect(videosTarget.url).toContain('/videos?')
    expect(videosTarget.url).toContain('tag=brunette')
    expect(videosTarget.url).toContain('has_4k=true')
    expect(videosTarget.url).toContain('page=2')

    const singleVideo = buildPhub4Target(new URLSearchParams('action=video&id=phub4-135569'))
    expect(singleVideo.url).toBe('https://pornapi.sbs/wp-json/video-library/v1/videos/135569')

    const taxonomies = buildPhub4Target(new URLSearchParams('action=taxonomies&include=tags&limit=18'))
    expect(taxonomies.url).toContain('/taxonomies?')
    expect(taxonomies.url).toContain('include=tags')
  })

  it('sends a single authenticated request with PHUB4_API_KEY without retrying fallback keys', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ items: INITIAL_PHUB4_VIDEOS.slice(0, 2) }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await proxyPhub4Request({
      searchParams: new URLSearchParams('action=videos&page=1'),
      env: {
        PHUB4_API_KEY: 'vlk_test_single',
        PHUB4_API_KEY_FALLBACK: 'vlk_ignored_secondary',
      },
    })

    expect(result.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer vlk_test_single',
    })
  })

  it('parses pornapi.sbs CFG player sources and picks the healthy stream mirror', async () => {
    const cfgPayload = JSON.stringify({
      title: 'Test Scene',
      poster: 'https://pornapi.sbs/wp-content/uploads/vl-posters/test.jpg',
      sources: {
        '4k': [
          { u: 'https://phoenixcdn.hornyhill.st/4k/broken.mp4?token=abc;def', p: 0 },
          { u: 'https://still-glitter-754f.rambalac123456.workers.dev/streamproxy.php?id=4k', p: 1 },
        ],
        '720p': [
          { u: 'https://phoenixcdn.hornyhill.st/720/broken.mp4', p: 0 },
          { u: 'https://still-glitter-754f.rambalac123456.workers.dev/streamproxy.php?id=720p', p: 1 },
        ],
      },
    })
    const html = `<!doctype html><script>var CFG=${cfgPayload};var player=null;</script>`

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('?vl_embed=135569')) {
        expect(init?.headers).toMatchObject({ Referer: 'https://pornapi.sbs/' })
        return {
          ok: true,
          status: 200,
          text: async () => html,
        }
      }
      if (url.includes('phoenixcdn.hornyhill.st')) {
        return {
          ok: false,
          status: 500,
          headers: new Headers({ 'content-type': 'text/html' }),
        }
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'video/mp4' }),
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    const resolved = await resolvePhub4Player('phub4-135569')
    expect(resolved.ok).toBe(true)
    expect(resolved.videoId).toBe('135569')
    expect(resolved.defaultQuality).toBe('720p')
    expect(resolved.defaultUrl).toContain('workers.dev/streamproxy.php?id=720p')
    expect(resolved.streams.find((s) => s.quality === '4k')?.url).toContain(
      'workers.dev/streamproxy.php?id=4k',
    )
  })

  it('strictly isolates PHub 4 titles from mainstream TMDB titles and other Lord tabs', () => {
    const phub4Movie = phub4ToMovie(INITIAL_PHUB4_VIDEOS[0])
    expect(phub4Movie.id).toBe('phub4-135569')
    expect(phub4Movie.label).toBe('PHub 4')
    expect(isPhub4Movie(phub4Movie)).toBe(true)
    expect(isLordAdultMovie(phub4Movie)).toBe(true)
    expect(isPhubMovie(phub4Movie)).toBe(false)
    expect(isHentaiMovie(phub4Movie)).toBe(false)
    expect(buildStreamUrl(phub4Movie, 'phub4')).toBe('https://pornapi.sbs/?vl_embed=135569')

    const pollutedMainstream = sanitizeMovieEmbed(
      normalizeMovie({
        ...phub4Movie,
        id: 'tmdb-movie-999',
        tmdbId: 999,
        tmdbType: 'movie',
      }),
    )
    expect(pollutedMainstream.embedUrl).toBeUndefined()
    expect(isPhub4Movie(pollutedMainstream)).toBe(false)
    expect(isLordAdultMovie(pollutedMainstream)).toBe(false)
  })

  it('supports app attribution parameter in embed URLs, If-None-Match 304 ETag sync, and webhook HMAC verification', async () => {
    expect(buildPhub4EmbedUrl('phub4-135569')).toBe('https://pornapi.sbs/?vl_embed=135569')
    expect(buildPhub4EmbedUrl('phub4-135569', 'lumen_app_99')).toBe(
      'https://pornapi.sbs/?vl_embed=135569&app=lumen_app_99',
    )

    // ETag + If-None-Match -> 304 Not Modified & X-RateLimit forwarding
    const etagFetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 304,
      headers: new Headers({
        etag: '"vl-etag-1"',
        'x-ratelimit-remaining': '59',
      }),
    })
    vi.stubGlobal('fetch', etagFetch)

    const notModifiedRes = await proxyPhub4Request({
      searchParams: new URLSearchParams('action=videos&orderby=updated&order=asc'),
      ifNoneMatch: '"vl-etag-1"',
      env: { PHUB4_API_KEY: 'vlk_test_key' },
    })
    expect(notModifiedRes.status).toBe(304)
    expect(notModifiedRes.headers?.etag).toBe('"vl-etag-1"')
    expect(notModifiedRes.headers?.['x-ratelimit-remaining']).toBe('59')
    expect(etagFetch.mock.calls[0]?.[1]?.headers).toMatchObject({
      'If-None-Match': '"vl-etag-1"',
    })

    // Incremental sync deduplicates by id and advances latest_updated_at
    const syncFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ etag: '"vl-etag-2"' }),
      json: async () => ({
        items: [
          { ...INITIAL_PHUB4_VIDEOS[0], updated_at: '2026-12-12T10:00:00Z' },
          { ...INITIAL_PHUB4_VIDEOS[0], updated_at: '2026-12-12T10:05:00Z' },
        ],
      }),
    })
    vi.stubGlobal('fetch', syncFetch)
    const synced = await syncPhub4Incremental({
      since: '2026-12-12T00:00:00Z',
      env: { PHUB4_API_KEY: 'vlk_test_key' },
    })
    expect(synced.status).toBe(200)
    expect(getPhub4SyncSnapshot().latestUpdatedAt).toBe('2026-12-12T10:05:00Z')
    expect(getPhub4SyncSnapshot().lastEtag).toBe('"vl-etag-2"')

    // Webhook HMAC verification (X-VL-Signature: sha256=<hmac>)
    const secret = 'whsec_test_secret_123'
    const rawBody = JSON.stringify({
      event: 'videos.updated',
      sent_at: '2026-12-12T10:10:00Z',
      latest_updated_at: '2026-12-12T10:09:12Z',
      total_videos: 164400,
    })
    const validSig =
      'sha256=' + createHmac('sha256', secret).update(rawBody).digest('hex')

    expect(verifyPhub4WebhookSignature(rawBody, validSig, secret)).toBe(true)
    expect(verifyPhub4WebhookSignature(rawBody, 'sha256=deadbeef', secret)).toBe(false)

    const unauthWebhook = await handlePhub4Webhook({
      rawBody,
      signatureHeader: 'sha256=wrong',
      env: { PHUB4_WEBHOOK_SECRET: secret },
    })
    expect(unauthWebhook.status).toBe(401)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ items: [] }),
      }),
    )
    const okWebhook = await handlePhub4Webhook({
      rawBody,
      signatureHeader: validSig,
      eventHeader: 'videos.updated',
      deliveryHeader: 'deliv_123',
      env: { PHUB4_WEBHOOK_SECRET: secret, PHUB4_API_KEY: 'vlk_test_key' },
    })
    expect(okWebhook.status).toBe(200)
    expect(getPhub4SyncSnapshot().lastDeliveryId).toBe('deliv_123')
    expect(getPhub4SyncSnapshot().totalVideos).toBe(164400)
  })

  it('never duplicates Adult videos and filters Adult searches accurately across fallback and live pools', () => {
    expect(PHUB4_PAGE_SIZE).toBe(24)

    // Fallback catalog keeps only unique videos (never duplicates the 10 items to 24)
    const defaultPage = normalizePhub4PageVideos(INITIAL_PHUB4_VIDEOS)
    expect(defaultPage).toHaveLength(INITIAL_PHUB4_VIDEOS.length)
    expect(new Set(defaultPage.map((v) => v.id)).size).toBe(defaultPage.length)

    // Duplicate inputs are collapsed while pulling up to 24 unique items from pool
    const syntheticPool = Array.from({ length: 26 }, (_, i) => ({
      ...INITIAL_PHUB4_VIDEOS[0],
      id: 9000 + i,
      title: `Unique Scene ${i}`,
    }))
    const full24 = normalizePhub4PageVideos([...syntheticPool.slice(0, 5), syntheticPool[0]], {
      fallbackPool: syntheticPool,
    })
    expect(full24).toHaveLength(24)
    expect(new Set(full24.map((v) => v.id)).size).toBe(24)

    // Filtered 4K keeps only matching unique items without duplicating
    const filtered4k = normalizePhub4PageVideos([], {
      has4kOnly: true,
      fallbackPool: INITIAL_PHUB4_VIDEOS,
    })
    expect(filtered4k.length).toBeLessThanOrEqual(INITIAL_PHUB4_VIDEOS.length)
    expect(new Set(filtered4k.map((v) => v.id)).size).toBe(filtered4k.length)
    expect(filtered4k.every((v) => Boolean(v.has_4k))).toBe(true)

    // Local search filters by title/actor/channel/tag cleanly
    const actorHits = filterPhub4VideosLocally(INITIAL_PHUB4_VIDEOS, { query: 'indica' })
    expect(actorHits.length).toBeGreaterThan(0)
    expect(actorHits.every((v) => v.title.toLowerCase().includes('indica'))).toBe(true)

    expect(
      filterPhub4VideosLocally(INITIAL_PHUB4_VIDEOS, { query: 'no_such_adult_video_xyz' }),
    ).toEqual([])

    // Page 2+ never mixes Page 1 fallback items into Page 2 results
    expect(
      normalizePhub4PageVideos(syntheticPool.slice(10, 14), {
        fallbackPool: syntheticPool,
        page: 2,
      }).map((v) => v.id),
    ).toEqual([9010, 9011, 9012, 9013])
  })
})
