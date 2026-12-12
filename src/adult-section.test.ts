import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ADULT_API_BASE,
  ADULT_V1_BASE,
  buildAdultSectionTarget,
  proxyAdultSectionRequest,
  resolveAdultSectionApiKey,
  resolveAdultSectionPlayer,
} from '../api/_lib/adult-core'
import { INITIAL_ADULT_VIDEOS, adultVideoToMovie } from './adult-api'
import {
  isAdultEmbedMovie,
  isAdultSectionMovie,
  isHentaiMovie,
  isLordAdultMovie,
  isPhubMovie,
  sanitizeMovieEmbed,
} from './App'
import { normalizeMovie } from './omdb'
import { buildStreamUrl } from './tmdb'

describe('Adult section API core, signed embeds, and strict isolation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves ADULT_API_KEY from env with ADULTEMBED_API_KEY fallback', () => {
    expect(resolveAdultSectionApiKey({})).toBe('')
    expect(
      resolveAdultSectionApiKey({
        ADULT_API_KEY: 'adult_key_1',
        ADULTEMBED_API_KEY: 'legacy_key',
      }),
    ).toBe('adult_key_1')
    expect(resolveAdultSectionApiKey({ ADULTEMBED_API_KEY: 'legacy_key' })).toBe('legacy_key')
  })

  it('builds valid browse, v1 search, trending, performers-find, changelog, and signed embed targets', () => {
    const browse = buildAdultSectionTarget(
      new URLSearchParams('action=browse&orientation=all&studios=blacked&sort=views&page_size=24'),
    )
    expect(browse.method).toBe('GET')
    expect(browse.url).toContain(`${ADULT_API_BASE}/database/browse/?`)
    expect(browse.url).toContain('studios=blacked')
    expect(browse.url).toContain('orientation=all')

    const v1Search = buildAdultSectionTarget(
      new URLSearchParams('action=search&tags=anal&lang=es&min_duration=600&sort=updated'),
    )
    expect(v1Search.url).toContain(`${ADULT_V1_BASE}/search?`)
    expect(v1Search.url).toContain('lang=es')
    expect(v1Search.url).toContain('min_duration=600')

    const performersFind = buildAdultSectionTarget(
      new URLSearchParams('action=performers-find&hair=Blonde&min_height=165&fake_boobs=false'),
    )
    expect(performersFind.url).toContain(`${ADULT_V1_BASE}/performers/find?`)
    expect(performersFind.url).toContain('hair=Blonde')
    expect(performersFind.url).toContain('fake_boobs=false')

    const batchStatus = buildAdultSectionTarget(new URLSearchParams('action=status&ids=1,2,3'))
    expect(batchStatus.url).toBe(`${ADULT_API_BASE}/videos/status/?ids=1%2C2%2C3`)

    const removed = buildAdultSectionTarget(new URLSearchParams('action=removed&since=2026-12-01'))
    expect(removed.url).toBe(`${ADULT_V1_BASE}/videos/removed?since=2026-12-01`)

    const getEmbed = buildAdultSectionTarget(new URLSearchParams('action=get-embed&id=adult-3579910'))
    expect(getEmbed.method).toBe('POST')
    expect(getEmbed.url).toBe(`${ADULT_API_BASE}/videos/3579910/get-embed/`)
  })

  it('sends X-API-Key and X-Site-URL headers in proxyAdultSectionRequest', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ count: 1, results: INITIAL_ADULT_VIDEOS.slice(0, 1) }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await proxyAdultSectionRequest({
      searchParams: new URLSearchParams('action=browse&orientation=all&sort=popular'),
      apiKey: 'test_adult_key',
      siteUrl: 'https://lumen-six-nu.vercel.app',
    })

    expect(res.status).toBe(200)
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
      'X-API-Key': 'test_adult_key',
      'X-Site-URL': 'https://lumen-six-nu.vercel.app',
    })
  })

  it('resolves domain-signed player_url via POST /api/videos/{id}/get-embed/', async () => {
    const signedUrl = 'https://adultembed.com/player/embed/3579910/?sig=abc&exp=1799999999'
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/get-embed/') && init?.method === 'POST') {
        expect(init.headers).toMatchObject({
          'X-API-Key': 'test_adult_key',
          'X-Site-URL': 'https://lumen-six-nu.vercel.app',
        })
        return {
          ok: true,
          status: 200,
          json: async () => ({ player_url: signedUrl, video_id: 3579910 }),
        }
      }
      return {
        ok: false,
        status: 404,
        text: async () => '',
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    const resolved = await resolveAdultSectionPlayer('adult-3579910', {
      siteUrl: 'https://lumen-six-nu.vercel.app',
      apiKey: 'test_adult_key',
    })
    expect(resolved.signedPlayerUrl).toBe(signedUrl)
    expect(resolved.embedUrl).toBe(signedUrl)
  })

  it('strictly isolates Adult section items from TMDB titles and other Lord tabs', () => {
    const adultMovie = adultVideoToMovie(INITIAL_ADULT_VIDEOS[0])
    expect(adultMovie.id).toBe('adult-7197519')
    expect(adultMovie.label).toBe('Adult')
    expect(isAdultSectionMovie(adultMovie)).toBe(true)
    expect(isLordAdultMovie(adultMovie)).toBe(true)
    expect(isAdultEmbedMovie(adultMovie)).toBe(false)
    expect(isPhubMovie(adultMovie)).toBe(false)
    expect(isHentaiMovie(adultMovie)).toBe(false)
    expect(buildStreamUrl(adultMovie, 'adult')).toBe(
      'https://adultembed.com/player/embed/7197519/',
    )

    const pollutedMainstream = sanitizeMovieEmbed(
      normalizeMovie({
        ...adultMovie,
        id: 'tmdb-movie-550',
        tmdbId: 550,
        tmdbType: 'movie',
      }),
    )
    expect(pollutedMainstream.embedUrl).toBeUndefined()
    expect(isAdultSectionMovie(pollutedMainstream)).toBe(false)
    expect(isLordAdultMovie(pollutedMainstream)).toBe(false)
  })
})
