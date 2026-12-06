import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchLiveMatches,
  fetchLiveSports,
  fetchLiveStreams,
  parseDaddyLiveSchedule,
  SEED_DADDYLIVE_PAYLOAD,
} from '../api/_lib/livetv-core'
import { fetchLiveMatches as fetchClientLiveMatches } from './livetv'

describe('DaddyLive Live TV integration', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('parses DaddyLive categories, live events, scheduled times, and embed channel links', () => {
    const parsed = parseDaddyLiveSchedule(SEED_DADDYLIVE_PAYLOAD)
    expect(parsed.matches.length).toBe(2)

    const liveEvent = parsed.matches.find((m) => m.title.includes('Siauliai vs FK Panevezys'))
    expect(liveEvent).toBeDefined()
    expect(liveEvent?.category).toBe('Live Events')
    expect(liveEvent?.popular).toBe(true)
    expect(liveEvent?.sources[0]).toEqual({ source: 'daddylive', id: liveEvent?.id })

    const streams = parsed.streamsById.get(liveEvent!.id)
    expect(streams?.length).toBe(2)
    expect(streams?.[0]).toMatchObject({
      streamNo: 1,
      language: 'Link - 1',
      source: 'tv3',
      embedUrl:
        'https://daddylive.mov/player/embed.php?id=4816553%2Fsiauliai-fk-panevezys%2Fregular%2F1&source=tv3',
    })

    const scheduledEvent = parsed.matches.find((m) => m.title === 'Pisa vs Empoli')
    expect(scheduledEvent).toBeDefined()
    expect(scheduledEvent?.category).toBe('Coppa Italia')
    const scheduledStreams = parsed.streamsById.get(scheduledEvent!.id)
    expect(scheduledStreams?.[1]?.embedUrl).toBe(
      'https://daddylive.mov/player/embed.php?id=b72de&source=tv6',
    )
  })

  it('exposes DaddyLive in live sports and resolves streams for daddylive scope', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network unavailable'))

    const sports = await fetchLiveSports({})
    expect(sports.some((s) => s.id === 'daddylive' && s.name === 'DaddyLive')).toBe(true)

    const matches = await fetchLiveMatches({}, 'daddylive')
    expect(matches.length).toBeGreaterThanOrEqual(2)

    const match = matches[0]
    const streams = (await fetchLiveStreams({}, 'daddylive', match.id)) as Array<{
      embedUrl: string
    }>
    expect(streams.length).toBeGreaterThanOrEqual(2)
    expect(streams[0].embedUrl).toContain('https://daddylive.mov/player/embed.php')
  })

  it('never leaks raw "signal is aborted without reason" when client Live TV fetch aborts', async () => {
    const abortErr = new DOMException('signal is aborted without reason', 'AbortError')
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(abortErr)

    await expect(fetchClientLiveMatches('live')).rejects.toThrow(
      'Live TV request timed out. Please try again.',
    )
  })
})
