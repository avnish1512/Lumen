import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { fetchTrailerYoutubeId } from './kinocheck'
import type { Movie } from './omdb'

export const HERO_TRAILER_START_SECONDS = 8
export const HERO_TRAILER_START_DELAY_MS = 900
export const HERO_VISIBILITY_ENTER_THRESHOLD = 0.35
export const HERO_VISIBILITY_EXIT_THRESHOLD = 0.2
export const HERO_VISIBILITY_THRESHOLDS = [
  HERO_VISIBILITY_EXIT_THRESHOLD,
  HERO_VISIBILITY_ENTER_THRESHOLD,
]

export type HeroTrailerPlaybackFlags = {
  youtubeId: string | null
  hasStarted: boolean
  hasEnded: boolean
  isHeroInViewport: boolean
  isTabVisible: boolean
  isManuallyPaused: boolean
  prefersReducedMotion?: boolean
  reducedMotionApprovedPlay?: boolean
}

export type HeroIntersectionLike = {
  isIntersecting: boolean
  intersectionRatio: number
  intersectionRect?: { height?: number }
  rootBounds?: { height?: number } | null
}

/**
 * Hysteresis-based visibility check so tiny scroll jitter around a single threshold
 * does not cause rapid play/pause flickering, while short viewports with tall hero
 * banners remain visible if the hero fills most of the viewport.
 */
export function evaluateHeroVisibility(
  entry: HeroIntersectionLike,
  currentlyVisible: boolean,
): boolean {
  if (!entry.isIntersecting) {
    return false
  }

  const rootHeight = entry.rootBounds?.height ?? 0
  const intersectedHeight = entry.intersectionRect?.height ?? 0
  const viewportCoverage = rootHeight > 0 ? intersectedHeight / rootHeight : 0

  if (currentlyVisible) {
    return (
      entry.intersectionRatio >= HERO_VISIBILITY_EXIT_THRESHOLD ||
      viewportCoverage >= 0.45
    )
  }

  return (
    entry.intersectionRatio >= HERO_VISIBILITY_ENTER_THRESHOLD ||
    viewportCoverage >= 0.6
  )
}

export function shouldHeroTrailerPlay(flags: HeroTrailerPlaybackFlags): boolean {
  const blockedByReducedMotion =
    Boolean(flags.prefersReducedMotion) && !flags.reducedMotionApprovedPlay

  return Boolean(
    flags.youtubeId &&
      flags.hasStarted &&
      !flags.hasEnded &&
      flags.isHeroInViewport &&
      flags.isTabVisible &&
      !flags.isManuallyPaused &&
      !blockedByReducedMotion,
  )
}

export function buildYouTubeTrailerUrl(
  youtubeId: string,
  startSeconds = HERO_TRAILER_START_SECONDS,
): string {
  return (
    `https://www.youtube-nocookie.com/embed/${youtubeId}` +
    `?autoplay=1&mute=1&controls=0&modestbranding=1&playsinline=1&rel=0&start=${startSeconds}&enablejsapi=1`
  )
}

export function isYouTubeOrigin(origin: string): boolean {
  return typeof origin === 'string' && origin.includes('youtube')
}

export function sendYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  func: string,
  args: unknown[] = [],
): boolean {
  try {
    const targetWindow = iframe?.contentWindow
    if (!targetWindow) {
      return false
    }
    targetWindow.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*',
    )
    return true
  } catch {
    return false
  }
}

export function sendYouTubeListening(
  iframe: HTMLIFrameElement | null,
  id: string,
): boolean {
  try {
    const targetWindow = iframe?.contentWindow
    if (!targetWindow) {
      return false
    }
    targetWindow.postMessage(
      JSON.stringify({ event: 'listening', id, channel: 'widget' }),
      '*',
    )
    return true
  } catch {
    return false
  }
}

export type ParsedYouTubeMessage = {
  event?: string
  info?: unknown
}

export function parseYouTubeMessage(
  event: MessageEvent,
  expectedWindow?: Window | null,
): ParsedYouTubeMessage | null {
  if (typeof event.data !== 'string' || !isYouTubeOrigin(event.origin)) {
    return null
  }
  if (expectedWindow && event.source && event.source !== expectedWindow) {
    return null
  }
  try {
    const parsed = JSON.parse(event.data) as ParsedYouTubeMessage | null
    if (!parsed || typeof parsed !== 'object') {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

/**
 * Safe helper for native HTMLMediaElement playback promises (autoplay blocks,
 * rapid source changes, or background tab interruption).
 */
export function safePlayMediaElement(media: HTMLMediaElement | null): void {
  if (!media || typeof media.play !== 'function') {
    return
  }
  try {
    const result = media.play()
    if (result && typeof result.catch === 'function') {
      void result.catch(() => {
        // Autoplay or transient playback interruptions must not throw unhandled rejections.
      })
    }
  } catch {
    // Ignore synchronous playback errors on detached/restricted elements.
  }
}

export function prefersReducedMotionEnabled(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function HeroTrailerPreview({ movie }: { movie: Movie }) {
  const [youtubeId, setYoutubeId] = useState<string | null>(null)
  const [hasStarted, setHasStarted] = useState(false)
  const [controlsReady, setControlsReady] = useState(false)
  const [hasEnded, setHasEnded] = useState(false)
  const [isHeroInViewport, setIsHeroInViewport] = useState(true)
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  )
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    prefersReducedMotionEnabled(),
  )
  const [isManuallyPaused, setIsManuallyPaused] = useState(false)
  const [reducedMotionApprovedPlay, setReducedMotionApprovedPlay] = useState(false)
  const [muted, setMuted] = useState(true)

  const previewRef = useRef<HTMLDivElement | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const currentTimeRef = useRef<number>(HERO_TRAILER_START_SECONDS)
  const pausedAtTimeRef = useRef<number | null>(null)
  const playerReadyRef = useRef(false)
  const wasPlayingRef = useRef(false)
  const lastCommandPlayStateRef = useRef<boolean | null>(null)

  const isAutoPaused = !isHeroInViewport || !isTabVisible
  const isPlaying = shouldHeroTrailerPlay({
    youtubeId,
    hasStarted,
    hasEnded,
    isHeroInViewport,
    isTabVisible,
    isManuallyPaused,
    prefersReducedMotion,
    reducedMotionApprovedPlay,
  })

  const isPlayingRef = useRef(isPlaying)
  const mutedRef = useRef(muted)

  useEffect(() => {
    isPlayingRef.current = isPlaying
    if (wasPlayingRef.current && !isPlaying) {
      pausedAtTimeRef.current = currentTimeRef.current
    }
    wasPlayingRef.current = isPlaying
  }, [isPlaying])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  // Observe hero container visibility once per lifecycle using IntersectionObserver
  // without scroll listeners or observer recreation.
  useEffect(() => {
    const target = previewRef.current
    if (!target || typeof IntersectionObserver === 'undefined') {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) {
          return
        }
        setIsHeroInViewport((prev) => evaluateHeroVisibility(entry, prev))
      },
      { threshold: HERO_VISIBILITY_THRESHOLDS },
    )
    observer.observe(target)
    return () => {
      observer.disconnect()
    }
  }, [])

  // Pause when browser tab/window becomes hidden; resume only if hero is in view
  // and playback was not manually paused.
  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }
    const syncTabVisibility = () => {
      setIsTabVisible(document.visibilityState !== 'hidden')
    }
    syncTabVisibility()
    document.addEventListener('visibilitychange', syncTabVisibility)
    return () => {
      document.removeEventListener('visibilitychange', syncTabVisibility)
    }
  }, [])

  // Respect prefers-reduced-motion dynamically without losing manual Play support.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncReducedMotion = () => {
      setPrefersReducedMotion(Boolean(mediaQuery.matches))
    }
    syncReducedMotion()
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncReducedMotion)
      return () => mediaQuery.removeEventListener('change', syncReducedMotion)
    }
    return undefined
  }, [])

  // Reset trailer lifecycle and timestamp strictly when a different title opens
  // (NOT on tmdbId hydration for the same movie.id). Stop previous iframe cleanly.
  useEffect(() => {
    setYoutubeId(null)
    setHasStarted(false)
    setControlsReady(false)
    setHasEnded(false)
    setIsManuallyPaused(false)
    setReducedMotionApprovedPlay(false)
    setMuted(true)
    mutedRef.current = true
    currentTimeRef.current = HERO_TRAILER_START_SECONDS
    pausedAtTimeRef.current = null
    playerReadyRef.current = false
    wasPlayingRef.current = false
    lastCommandPlayStateRef.current = null

    return () => {
      const activeIframe = iframeRef.current
      if (activeIframe) {
        sendYouTubeCommand(activeIframe, 'pauseVideo')
        sendYouTubeCommand(activeIframe, 'stopVideo')
      }
      currentTimeRef.current = HERO_TRAILER_START_SECONDS
      pausedAtTimeRef.current = null
      playerReadyRef.current = false
      wasPlayingRef.current = false
      lastCommandPlayStateRef.current = null
    }
  }, [movie.id])

  // Resolve the YouTube trailer ID for the active title.
  useEffect(() => {
    let active = true

    void fetchTrailerYoutubeId(movie).then((id) => {
      if (!active || !id) {
        return
      }
      setYoutubeId((current) => (current === id ? current : id))
    })

    return () => {
      active = false
    }
  }, [movie.id, movie.tmdbId, movie.trailerYoutubeId])

  // Show hero artwork first, then reveal trailer controls once delay elapses.
  useEffect(() => {
    if (!youtubeId || controlsReady) {
      return
    }
    const startTimer = window.setTimeout(() => {
      setControlsReady(true)
    }, HERO_TRAILER_START_DELAY_MS)
    return () => window.clearTimeout(startTimer)
  }, [youtubeId, controlsReady])

  // Only start (mount iframe) once controls delay has passed AND hero is visible
  // in an active tab without manual pause or reduced-motion hold.
  useEffect(() => {
    if (
      !youtubeId ||
      !controlsReady ||
      hasStarted ||
      !isHeroInViewport ||
      !isTabVisible ||
      isManuallyPaused ||
      (prefersReducedMotion && !reducedMotionApprovedPlay)
    ) {
      return
    }
    setHasStarted(true)
  }, [
    youtubeId,
    controlsReady,
    hasStarted,
    isHeroInViewport,
    isTabVisible,
    isManuallyPaused,
    prefersReducedMotion,
    reducedMotionApprovedPlay,
  ])

  // Keep postMessage listener active for the lifetime of the mounted iframe so
  // currentTime, onReady, onStateChange, and accidental background play are always handled.
  useEffect(() => {
    if (!hasStarted || !youtubeId) {
      return
    }

    const handleMessage = (event: MessageEvent) => {
      const parsed = parseYouTubeMessage(
        event,
        iframeRef.current?.contentWindow ?? null,
      )
      if (!parsed) {
        return
      }

      if (parsed.event === 'onReady' || parsed.event === 'initialDelivery') {
        playerReadyRef.current = true
        const iframe = iframeRef.current
        if (!iframe) {
          return
        }

        sendYouTubeCommand(iframe, mutedRef.current ? 'mute' : 'unMute')

        if (
          parsed.event === 'onReady' &&
          pausedAtTimeRef.current !== null &&
          pausedAtTimeRef.current > HERO_TRAILER_START_SECONDS
        ) {
          sendYouTubeCommand(iframe, 'seekTo', [pausedAtTimeRef.current, true])
        }

        if (isPlayingRef.current) {
          sendYouTubeCommand(iframe, 'playVideo')
        } else {
          sendYouTubeCommand(iframe, 'pauseVideo')
        }
        return
      }

      if (
        parsed.event === 'infoDelivery' &&
        parsed.info &&
        typeof parsed.info === 'object'
      ) {
        const info = parsed.info as Record<string, unknown>
        if (
          typeof info.currentTime === 'number' &&
          Number.isFinite(info.currentTime) &&
          info.currentTime >= 0
        ) {
          currentTimeRef.current = info.currentTime
          if (!isPlayingRef.current && pausedAtTimeRef.current !== null) {
            pausedAtTimeRef.current = info.currentTime
          }
        }
        if (info.playerState === 0) {
          setHasEnded(true)
        } else if (info.playerState === 1 && !isPlayingRef.current) {
          sendYouTubeCommand(iframeRef.current, 'pauseVideo')
        }
        return
      }

      if (parsed.event === 'onStateChange') {
        if (parsed.info === 0) {
          setHasEnded(true)
        } else if (parsed.info === 1 && !isPlayingRef.current) {
          sendYouTubeCommand(iframeRef.current, 'pauseVideo')
        }
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [hasStarted, youtubeId])

  // Sync play/pause commands onto the mounted iframe without unmounting or reloading.
  useEffect(() => {
    if (!hasStarted || !youtubeId) {
      lastCommandPlayStateRef.current = null
      return
    }
    const iframe = iframeRef.current
    if (!iframe) {
      return
    }
    if (lastCommandPlayStateRef.current === isPlaying) {
      return
    }
    lastCommandPlayStateRef.current = isPlaying

    if (isPlaying) {
      sendYouTubeCommand(iframe, mutedRef.current ? 'mute' : 'unMute')
      sendYouTubeCommand(iframe, 'playVideo')
    } else {
      sendYouTubeCommand(iframe, 'pauseVideo')
    }
  }, [hasStarted, isPlaying, youtubeId])

  const src = useMemo(
    () => (youtubeId ? buildYouTubeTrailerUrl(youtubeId) : ''),
    [youtubeId],
  )

  const handleIframeLoad = () => {
    if (!youtubeId) {
      return
    }
    const iframe = iframeRef.current
    sendYouTubeListening(iframe, youtubeId)
    if (!isPlayingRef.current) {
      sendYouTubeCommand(iframe, 'pauseVideo')
    }
  }

  const toggleMute = () => {
    setMuted((current) => {
      const next = !current
      mutedRef.current = next
      sendYouTubeCommand(iframeRef.current, next ? 'mute' : 'unMute')
      return next
    })
  }

  const toggleTrailer = () => {
    if (isPlaying) {
      pausedAtTimeRef.current = currentTimeRef.current
      setIsManuallyPaused(true)
      return
    }

    if (hasEnded) {
      currentTimeRef.current = HERO_TRAILER_START_SECONDS
      pausedAtTimeRef.current = null
      lastCommandPlayStateRef.current = null
      setHasEnded(false)
      setIsManuallyPaused(false)
      if (prefersReducedMotion) {
        setReducedMotionApprovedPlay(true)
      }
      if (iframeRef.current) {
        sendYouTubeCommand(iframeRef.current, 'seekTo', [
          HERO_TRAILER_START_SECONDS,
          true,
        ])
        sendYouTubeCommand(iframeRef.current, mutedRef.current ? 'mute' : 'unMute')
        sendYouTubeCommand(iframeRef.current, 'playVideo')
      }
      return
    }

    setIsManuallyPaused(false)
    if (prefersReducedMotion) {
      setReducedMotionApprovedPlay(true)
    }
    if (!hasStarted && youtubeId) {
      setControlsReady(true)
      setHasStarted(true)
    }
  }

  const playbackStateLabel = isPlaying
    ? 'playing'
    : isManuallyPaused
      ? 'manual-paused'
      : isAutoPaused
        ? 'auto-paused'
        : hasEnded
          ? 'ended'
          : 'idle'

  return (
    <div
      ref={previewRef}
      className={`hero-trailer-preview${isPlaying ? ' is-playing' : ''}`}
      data-trailer-state={playbackStateLabel}
      aria-hidden={!youtubeId || !controlsReady}
    >
      {youtubeId && hasStarted && (
        <iframe
          key={youtubeId}
          ref={iframeRef}
          src={src}
          title="Trailer preview"
          allow="autoplay; encrypted-media"
          frameBorder="0"
          onLoad={handleIframeLoad}
        />
      )}

      {youtubeId && controlsReady && (
        <div className="hero-trailer-controls">
          {isPlaying && (
            <button
              type="button"
              className="hero-trailer-btn"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute trailer' : 'Mute trailer'}
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          )}
          <button
            type="button"
            className="hero-trailer-btn"
            onClick={toggleTrailer}
            aria-label={isPlaying ? 'Pause trailer' : 'Play trailer'}
            title={isPlaying ? 'Pause trailer' : 'Play trailer'}
          >
            {isPlaying ? <Pause /> : <Play />}
          </button>
        </div>
      )}
    </div>
  )
}
