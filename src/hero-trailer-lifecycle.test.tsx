import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  HERO_TRAILER_START_DELAY_MS,
  HERO_VISIBILITY_THRESHOLDS,
  HeroTrailerPreview,
  evaluateHeroVisibility,
  safePlayMediaElement,
  shouldHeroTrailerPlay,
} from './HeroTrailerPreview'
import type { Movie } from './omdb'

type ObserverRecord = {
  callback: IntersectionObserverCallback
  options?: IntersectionObserverInit
  observed: Element[]
  disconnected: boolean
}

function makeMovie(id: string, trailerYoutubeId: string): Movie {
  return {
    id,
    tmdbId: Number(id.replace(/\D/g, '')) || 100,
    tmdbType: 'movie',
    title: `Title ${id}`,
    type: 'Movie',
    genres: ['Action'],
    year: '2025',
    runtime: '120 min',
    rating: '8.0',
    maturity: 'PG-13',
    progress: 0,
    hero: '',
    poster: '',
    still: '',
    synopsis: 'Synopsis',
    cast: [],
    director: '',
    awards: '',
    boxOffice: '',
    ratings: [],
    rank: 1,
    logoTitle: `Title ${id}`,
    label: 'HD',
    trailerYoutubeId,
  }
}

function getPostedCommands(postMessageSpy: ReturnType<typeof vi.fn>) {
  return postMessageSpy.mock.calls.map(([payload]) => {
    try {
      return JSON.parse(String(payload)) as {
        event?: string
        func?: string
        args?: unknown[]
      }
    } catch {
      return {}
    }
  })
}

function dispatchYouTubeEvent(
  payload: Record<string, unknown>,
  sourceWindow: Window | null = null,
) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify(payload),
        origin: 'https://www.youtube-nocookie.com',
        source: sourceWindow ?? undefined,
      }),
    )
  })
}

describe('hero trailer helpers', () => {
  it('applies hysteresis for IntersectionObserver ratios and small-viewport coverage', () => {
    expect(
      evaluateHeroVisibility({ isIntersecting: false, intersectionRatio: 0.9 }, true),
    ).toBe(false)
    // Stays visible until dropping below exit threshold (0.2)
    expect(
      evaluateHeroVisibility({ isIntersecting: true, intersectionRatio: 0.25 }, true),
    ).toBe(true)
    expect(
      evaluateHeroVisibility({ isIntersecting: true, intersectionRatio: 0.15 }, true),
    ).toBe(false)
    // Requires enter threshold (0.35) when returning from hidden
    expect(
      evaluateHeroVisibility({ isIntersecting: true, intersectionRatio: 0.28 }, false),
    ).toBe(false)
    expect(
      evaluateHeroVisibility({ isIntersecting: true, intersectionRatio: 0.4 }, false),
    ).toBe(true)
    // Tall hero covering >= 60% of a short viewport counts as visible
    expect(
      evaluateHeroVisibility(
        {
          isIntersecting: true,
          intersectionRatio: 0.3,
          intersectionRect: { height: 220 },
          rootBounds: { height: 300 },
        },
        false,
      ),
    ).toBe(true)
  })

  it('derives shouldHeroTrailerPlay without confusing manual and automatic pause', () => {
    expect(
      shouldHeroTrailerPlay({
        youtubeId: 'abc',
        hasStarted: true,
        hasEnded: false,
        isHeroInViewport: true,
        isTabVisible: true,
        isManuallyPaused: false,
      }),
    ).toBe(true)

    expect(
      shouldHeroTrailerPlay({
        youtubeId: 'abc',
        hasStarted: true,
        hasEnded: false,
        isHeroInViewport: false,
        isTabVisible: true,
        isManuallyPaused: false,
      }),
    ).toBe(false)

    expect(
      shouldHeroTrailerPlay({
        youtubeId: 'abc',
        hasStarted: true,
        hasEnded: false,
        isHeroInViewport: true,
        isTabVisible: true,
        isManuallyPaused: true,
      }),
    ).toBe(false)

    expect(
      shouldHeroTrailerPlay({
        youtubeId: 'abc',
        hasStarted: true,
        hasEnded: false,
        isHeroInViewport: true,
        isTabVisible: true,
        isManuallyPaused: false,
        prefersReducedMotion: true,
        reducedMotionApprovedPlay: false,
      }),
    ).toBe(false)
  })

  it('handles native HTMLMediaElement play() promise rejections safely', async () => {
    const rejectPlay = vi.fn(() => Promise.reject(new DOMException('NotAllowedError')))
    const fakeMedia = { play: rejectPlay } as unknown as HTMLMediaElement
    expect(() => safePlayMediaElement(fakeMedia)).not.toThrow()
    await Promise.resolve()
    expect(rejectPlay).toHaveBeenCalledTimes(1)
  })
})

describe('HeroTrailerPreview lifecycle', () => {
  let observers: ObserverRecord[] = []
  let visibilityStateValue: DocumentVisibilityState = 'visible'
  let reducedMotionMatches = false

  function triggerIntersection(
    isIntersecting: boolean,
    intersectionRatio: number,
  ) {
    act(() => {
      for (const record of observers) {
        if (!record.disconnected && record.observed.length > 0) {
          record.callback(
            [
              {
                isIntersecting,
                intersectionRatio,
                target: record.observed[0],
              } as IntersectionObserverEntry,
            ],
            {} as IntersectionObserver,
          )
        }
      }
    })
  }

  function setDocumentVisibility(next: DocumentVisibilityState) {
    visibilityStateValue = next
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
  }

  function attachFakePlayer(iframe: HTMLIFrameElement) {
    const postMessageSpy = vi.fn()
    const fakeWindow = { postMessage: postMessageSpy } as unknown as Window
    Object.defineProperty(iframe, 'contentWindow', {
      configurable: true,
      value: fakeWindow,
    })
    fireEvent.load(iframe)
    return { postMessageSpy, fakeWindow }
  }

  async function bootTrailer() {
    await act(async () => {
      await Promise.resolve()
    })
    act(() => {
      vi.advanceTimersByTime(HERO_TRAILER_START_DELAY_MS)
    })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    observers = []
    visibilityStateValue = 'visible'
    reducedMotionMatches = false

    class MockIntersectionObserver {
      private record: ObserverRecord

      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        this.record = {
          callback,
          options,
          observed: [],
          disconnected: false,
        }
        observers.push(this.record)
      }

      observe(target: Element) {
        this.record.observed.push(target)
      }

      unobserve(target: Element) {
        this.record.observed = this.record.observed.filter((item) => item !== target)
      }

      disconnect() {
        this.record.disconnected = true
      }

      takeRecords() {
        return []
      }
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibilityStateValue,
    })
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches:
          query.includes('prefers-reduced-motion') ? reducedMotionMatches : false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('auto-pauses when scrolling out of view and resumes without remounting or reloading', async () => {
    const addEventListenerSpy = vi.spyOn(window, 'addEventListener')
    const movie = makeMovie('movie-1', 'yt_111')

    const { container, unmount } = render(<HeroTrailerPreview movie={movie} />)

    // Uses IntersectionObserver once, no window scroll listener
    expect(observers).toHaveLength(1)
    expect(observers[0].options?.threshold).toEqual(HERO_VISIBILITY_THRESHOLDS)
    expect(
      addEventListenerSpy.mock.calls.some(([type]) => type === 'scroll'),
    ).toBe(false)

    // Allow initial trailer fetch & start delay to settle
    await bootTrailer()

    const preview = container.querySelector('.hero-trailer-preview')
    const iframe = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    expect(preview).toHaveClass('is-playing')
    expect(preview).toHaveAttribute('data-trailer-state', 'playing')
    const initialSrc = iframe.getAttribute('src')
    expect(initialSrc).toContain('youtube-nocookie.com/embed/yt_111')

    const { postMessageSpy, fakeWindow } = attachFakePlayer(iframe)
    dispatchYouTubeEvent({ event: 'onReady', info: null }, fakeWindow)
    dispatchYouTubeEvent(
      { event: 'infoDelivery', info: { currentTime: 18.4, playerState: 1 } },
      fakeWindow,
    )

    // Scroll hero out of viewport -> auto-pauses, keeps same iframe node & src
    triggerIntersection(false, 0)
    const iframeAfterScrollDown = screen.getByTitle('Trailer preview')
    expect(iframeAfterScrollDown).toBe(iframe)
    expect(iframeAfterScrollDown.getAttribute('src')).toBe(initialSrc)
    expect(preview).not.toHaveClass('is-playing')
    expect(preview).toHaveAttribute('data-trailer-state', 'auto-paused')

    let commands = getPostedCommands(postMessageSpy)
    expect(commands.some((c) => c.func === 'pauseVideo')).toBe(true)

    const countBeforeResume = postMessageSpy.mock.calls.length

    // Scroll hero back into viewport -> resumes same iframe in place
    triggerIntersection(true, 0.8)
    expect(screen.getByTitle('Trailer preview')).toBe(iframe)
    expect(preview).toHaveClass('is-playing')
    expect(preview).toHaveAttribute('data-trailer-state', 'playing')

    commands = getPostedCommands(postMessageSpy).slice(countBeforeResume)
    expect(commands.some((c) => c.func === 'playVideo')).toBe(true)

    // If a mobile browser evicted & re-initialized the iframe (onReady re-fires),
    // seekTo restores the saved 18.4s timestamp automatically.
    dispatchYouTubeEvent({ event: 'onReady', info: null }, fakeWindow)
    const recoveryCommands = getPostedCommands(postMessageSpy).slice(countBeforeResume)
    expect(
      recoveryCommands.some(
        (c) => c.func === 'seekTo' && Array.isArray(c.args) && c.args[0] === 18.4,
      ),
    ).toBe(true)

    unmount()
    expect(observers[0].disconnected).toBe(true)
  })

  it('respects manual pause across scrolling and browser tab switches until user clicks Play', async () => {
    const movie = makeMovie('movie-2', 'yt_222')
    const { container } = render(<HeroTrailerPreview movie={movie} />)

    await bootTrailer()

    const preview = container.querySelector('.hero-trailer-preview')
    const iframe = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    const { postMessageSpy, fakeWindow } = attachFakePlayer(iframe)
    dispatchYouTubeEvent({ event: 'onReady', info: null }, fakeWindow)

    // User manually clicks Pause
    fireEvent.click(screen.getByRole('button', { name: 'Pause trailer' }))
    expect(preview).toHaveAttribute('data-trailer-state', 'manual-paused')
    expect(preview).not.toHaveClass('is-playing')

    const callsAfterManualPause = postMessageSpy.mock.calls.length

    // Scroll away and back: MUST stay paused
    triggerIntersection(false, 0)
    triggerIntersection(true, 0.9)
    expect(preview).toHaveAttribute('data-trailer-state', 'manual-paused')
    expect(
      getPostedCommands(postMessageSpy)
        .slice(callsAfterManualPause)
        .some((c) => c.func === 'playVideo'),
    ).toBe(false)

    // Switch tab away and return: MUST stay paused
    setDocumentVisibility('hidden')
    setDocumentVisibility('visible')
    expect(preview).toHaveAttribute('data-trailer-state', 'manual-paused')
    expect(
      getPostedCommands(postMessageSpy)
        .slice(callsAfterManualPause)
        .some((c) => c.func === 'playVideo'),
    ).toBe(false)

    // User manually clicks Play -> resumes and restores normal visibility behavior
    fireEvent.click(screen.getByRole('button', { name: 'Play trailer' }))
    expect(preview).toHaveAttribute('data-trailer-state', 'playing')
    expect(
      getPostedCommands(postMessageSpy)
        .slice(callsAfterManualPause)
        .some((c) => c.func === 'playVideo'),
    ).toBe(true)

    // Now scrolling away pauses again and scrolling back resumes automatically
    triggerIntersection(false, 0)
    expect(preview).toHaveAttribute('data-trailer-state', 'auto-paused')
    triggerIntersection(true, 0.85)
    expect(preview).toHaveAttribute('data-trailer-state', 'playing')
  })

  it('pauses on tab hide and never plays on return if hero is scrolled out of view', async () => {
    const movie = makeMovie('movie-3', 'yt_333')
    const { container } = render(<HeroTrailerPreview movie={movie} />)

    await bootTrailer()

    const preview = container.querySelector('.hero-trailer-preview')
    const iframe = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    const { postMessageSpy, fakeWindow } = attachFakePlayer(iframe)
    dispatchYouTubeEvent({ event: 'onReady', info: null }, fakeWindow)

    setDocumentVisibility('hidden')
    expect(preview).toHaveAttribute('data-trailer-state', 'auto-paused')
    expect(getPostedCommands(postMessageSpy).some((c) => c.func === 'pauseVideo')).toBe(
      true,
    )

    // While hidden, hero scrolls out of viewport
    triggerIntersection(false, 0)
    const countWhileOut = postMessageSpy.mock.calls.length

    // Returning to tab while hero is out of view must NOT play
    setDocumentVisibility('visible')
    expect(preview).toHaveAttribute('data-trailer-state', 'auto-paused')
    expect(
      getPostedCommands(postMessageSpy)
        .slice(countWhileOut)
        .some((c) => c.func === 'playVideo'),
    ).toBe(false)

    // Scrolling back into view now resumes
    triggerIntersection(true, 0.8)
    expect(preview).toHaveAttribute('data-trailer-state', 'playing')
    expect(
      getPostedCommands(postMessageSpy)
        .slice(countWhileOut)
        .some((c) => c.func === 'playVideo'),
    ).toBe(true)
  })

  it('stops previous trailer and resets saved timestamp when featured hero content changes', async () => {
    const movieA = makeMovie('movie-a', 'yt_aaa')
    const movieB = makeMovie('movie-b', 'yt_bbb')

    const { rerender } = render(<HeroTrailerPreview movie={movieA} />)
    await bootTrailer()

    const iframeA = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    const { postMessageSpy: spyA, fakeWindow: windowA } = attachFakePlayer(iframeA)
    dispatchYouTubeEvent(
      { event: 'infoDelivery', info: { currentTime: 24.7, playerState: 1 } },
      windowA,
    )

    rerender(<HeroTrailerPreview movie={movieB} />)
    expect(getPostedCommands(spyA).some((c) => c.func === 'pauseVideo')).toBe(true)
    expect(getPostedCommands(spyA).some((c) => c.func === 'stopVideo')).toBe(true)

    await bootTrailer()

    const iframeB = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    expect(iframeB.getAttribute('src')).toContain('yt_bbb')
    const { postMessageSpy: spyB, fakeWindow: windowB } = attachFakePlayer(iframeB)
    dispatchYouTubeEvent({ event: 'onReady', info: null }, windowB)

    const commandsB = getPostedCommands(spyB)
    expect(commandsB.some((c) => c.func === 'seekTo')).toBe(false)
    expect(commandsB.some((c) => c.func === 'playVideo')).toBe(true)
  })

  it('blocks background auto-play when prefers-reduced-motion is enabled until manual Play', async () => {
    reducedMotionMatches = true
    const movie = makeMovie('movie-rm', 'yt_rm')

    render(<HeroTrailerPreview movie={movie} />)
    await bootTrailer()

    expect(screen.queryByTitle('Trailer preview')).toBeNull()
    const playButton = screen.getByRole('button', { name: 'Play trailer' })

    // Scrolling while reduced-motion is active does not start trailer automatically
    triggerIntersection(false, 0)
    triggerIntersection(true, 0.9)
    expect(screen.queryByTitle('Trailer preview')).toBeNull()

    // Explicit click starts playback
    fireEvent.click(playButton)
    expect(screen.getByTitle('Trailer preview')).toBeInTheDocument()
  })

  it('immediately pauses if player fires onReady after user already scrolled out of view', async () => {
    const movie = makeMovie('movie-race', 'yt_race')
    render(<HeroTrailerPreview movie={movie} />)

    await bootTrailer()

    const iframe = screen.getByTitle('Trailer preview') as HTMLIFrameElement
    const { postMessageSpy, fakeWindow } = attachFakePlayer(iframe)

    // Scroll out before YouTube iframe emits onReady
    triggerIntersection(false, 0)
    const beforeReadyCount = postMessageSpy.mock.calls.length

    dispatchYouTubeEvent({ event: 'onReady', info: null }, fakeWindow)
    dispatchYouTubeEvent({ event: 'onStateChange', info: 1 }, fakeWindow)

    const readyCommands = getPostedCommands(postMessageSpy).slice(beforeReadyCount)
    expect(readyCommands.filter((c) => c.func === 'pauseVideo').length).toBeGreaterThanOrEqual(2)
    expect(readyCommands.some((c) => c.func === 'playVideo')).toBe(false)
  })
})
