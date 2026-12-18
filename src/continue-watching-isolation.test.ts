import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  deleteRemoteMovieProgress,
  fetchAccountWatchProgress,
  saveWatchProgressRecord,
  mergeWithServerHistory,
  type WatchProgressRecord,
} from './watch-history-api'
import { deleteUserWatchRecord } from '../api/_lib/supabase-core'
import { mergeWatchHistory, reconcileServerWatchHistory } from './App'

describe('Continue Watching Removal & Account Isolation', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  describe('Removal Deletion & Resurrect Prevention', () => {
    it('deletes user watch progress via DELETE /api/watch-history on movie removal', async () => {
      const userEmail = 'testuser@example.com'
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true }),
      } as Response)

      const success = await deleteRemoteMovieProgress(userEmail, 'movie-550', {
        tmdbId: 550,
        tmdbType: 'movie',
      })
      expect(success).toBe(true)
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/watch-history',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({
            user_id: userEmail,
            profile: 'default',
            content_id: '550',
            content_type: 'movie',
            tmdbId: 550,
          }),
        }),
      )
    })

    it('deleteUserWatchRecord calls delete_profile_watch_item RPC with normalized IDs and optional episode coords', async () => {
      const rpcCalls: Array<{ url: string; body: any }> = []

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/rpc/delete_profile_watch_item') && init?.method === 'POST') {
          rpcCalls.push({ url, body: JSON.parse(String(init.body)) })
          return { ok: true, json: async () => 1 } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const mockConfig = { url: 'https://test.supabase.co', serviceKey: 'service' }
      const showRes = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'movie-550', [550], 'King')
      expect(showRes.ok).toBe(true)
      expect(rpcCalls[0]?.body).toEqual(
        expect.objectContaining({
          p_account_email: 'user@example.com',
          p_profile_name: 'king',
          p_content_id: '550',
          p_season_number: null,
          p_episode_number: null,
        }),
      )

      const epRes = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'tv-1399', [1399], 'King', 1, 3)
      expect(epRes.ok).toBe(true)
      expect(rpcCalls[1]?.body).toEqual(
        expect.objectContaining({
          p_account_email: 'user@example.com',
          p_profile_name: 'king',
          p_content_id: '1399',
          p_season_number: 1,
          p_episode_number: 3,
        }),
      )
    })

    it('prevents deleted items from reappearing when server returns a stale record', () => {
      const record: WatchProgressRecord = {
        id: 'user@example.com::550',
        user_id: 'user@example.com',
        content_id: '550',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 1500,
        duration_seconds: 6000,
        updated_at: '2026-10-25T10:00:00.000Z',
        completed: false,
        movie: { id: '550', tmdbId: 550, title: 'Fight Club' },
      }

      // User removed the movie at 10:05
      const removedMap: Record<string, number> = {
        'movie-550': new Date('2026-10-25T10:05:00.000Z').getTime(),
        '550': new Date('2026-10-25T10:05:00.000Z').getTime(),
      }

      const merged = mergeWithServerHistory({}, [record], removedMap)
      expect(merged['550']).toBeUndefined()
      expect(merged['movie-550']).toBeUndefined()
    })
  })

  describe('Account Isolation', () => {
    it('never syncs or fetches remote progress for guest@apple-tv.com or unauthenticated guests', async () => {
      globalThis.fetch = vi.fn()

      const saveRes = await saveWatchProgressRecord({
        id: 'guest@apple-tv.com::100',
        user_id: 'guest@apple-tv.com',
        content_id: '100',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 500,
        duration_seconds: 5000,
        updated_at: new Date().toISOString(),
        completed: false,
      })
      expect(saveRes.ok).toBe(true)
      expect(globalThis.fetch).not.toHaveBeenCalled()

      const fetchRes = await fetchAccountWatchProgress('guest@apple-tv.com')
      expect(fetchRes).toEqual({ records: [], history: {} })
      expect(globalThis.fetch).not.toHaveBeenCalled()
    })

    it('keeps history strictly isolated when switching accounts with identical profile names', () => {
      // User A (alice@example.com, profile: "User") watches movie 101
      const aliceRecord: WatchProgressRecord = {
        id: 'alice@example.com::101',
        user_id: 'alice@example.com',
        content_id: '101',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 800,
        duration_seconds: 6000,
        updated_at: new Date().toISOString(),
        completed: false,
        movie: { id: '101', title: 'Alice Movie' },
      }
      const aliceHistory = mergeWithServerHistory({}, [aliceRecord])
      expect(aliceHistory['101']?.movie.title).toBe('Alice Movie')

      // User B (bob@example.com, profile: "User") logs in fresh
      // User B must start with clean slate and not inherit Alice's history
      const bobHistory = mergeWithServerHistory({}, [])
      expect(Object.keys(bobHistory)).toHaveLength(0)
      expect(bobHistory['101']).toBeUndefined()
    })

    it('deduplicates same movie stored under different ID keys and removes server-deleted entries across devices', () => {
      const user = { name: 'Alice', email: 'alice@example.com', avatarColor: 'red' }
      const oldTimestamp = Date.now() - 60_000
      const duplicateLocal: any = {
        'movie-45272': {
          movie: { id: 'movie-45272', tmdbId: 45272, tmdbType: 'movie', title: 'Jab We Met', type: 'Movie', genres: [], year: '2007', runtime: '138 min', rating: '7.9', maturity: 'PG', progress: 0, hero: '', poster: '', still: '', synopsis: '', cast: [], director: '', awards: '', boxOffice: '', ratings: [] },
          progress: 0,
          progressSeconds: 0,
          durationSeconds: 7200,
          updatedAt: oldTimestamp,
        },
        '45272': {
          movie: { id: '45272', tmdbId: 45272, tmdbType: 'movie', title: 'Jab We Met', type: 'Movie', genres: [], year: '2007', runtime: '138 min', rating: '7.9', maturity: 'PG', progress: 1, hero: '', poster: '', still: '', synopsis: '', cast: [], director: '', awards: '', boxOffice: '', ratings: [] },
          progress: 1,
          progressSeconds: 70,
          durationSeconds: 7200,
          updatedAt: oldTimestamp,
        },
      }

      const merged = mergeWatchHistory(duplicateLocal, {}, {}, user)
      expect(Object.keys(merged)).toHaveLength(1)
      const remaining = Object.values(merged)[0]
      expect(remaining.progressSeconds).toBe(70)

      // When Device A deletes from database, authoritative cache replacement drops it on Device B
      const reconciledAfterRemoteDelete = reconcileServerWatchHistory(merged, {}, user, true)
      expect(Object.keys(reconciledAfterRemoteDelete)).toHaveLength(0)

      // Even if Device B had a just-started local/queued entry or stale local item,
      // server-authoritative sync replaces cache completely with server's active list
      const freshLocal: any = {
        '550': {
          movie: { id: '550', tmdbId: 550, tmdbType: 'movie', title: 'Fight Club', type: 'Movie', genres: [], year: '1999', runtime: '139 min', rating: '8.8', maturity: 'R', progress: 15, hero: '', poster: '', still: '', synopsis: '', cast: [], director: '', awards: '', boxOffice: '', ratings: [] },
          progress: 15,
          progressSeconds: 1200,
          durationSeconds: 7200,
          updatedAt: Date.now(),
        },
      }
      const replaced = reconcileServerWatchHistory(freshLocal, {}, user, true)
      expect(Object.keys(replaced)).toHaveLength(0)
    })
  })
})
