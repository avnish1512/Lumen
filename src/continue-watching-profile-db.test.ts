import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  buildWatchRecordKey,
  fetchUserWatchProgress,
  saveUserWatchRecord,
  batchSaveUserWatchRecords,
  deleteUserWatchRecord,
} from '../api/_lib/supabase-core'
import { fetchAccountProfilesDetailed } from './profiles-api'
import {
  fetchAccountWatchProgress,
  saveWatchProgressRecord,
  flushOfflineProgressQueue,
  addToOfflineQueue,
  getOfflineQueue,
  clearWatchProgressCache,
  type WatchProgressRecord,
} from './watch-history-api'

describe('Profile-Aware Continue Watching Database & API Integration', () => {
  const originalFetch = globalThis.fetch
  const mockConfig = { url: 'https://test.supabase.co', serviceKey: 'service-key' }

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    clearWatchProgressCache()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  describe('1. Key Generation with Profile Support', () => {
    it('generates profile-isolated keys for movies', () => {
      const keyAlice = buildWatchRecordKey('user@example.com', 'movie-550', null, null, 'alice')
      const keyBob = buildWatchRecordKey('user@example.com', 'movie-550', null, null, 'bob')

      expect(keyAlice).toBe('user@example.com::alice::movie-550')
      expect(keyBob).toBe('user@example.com::bob::movie-550')
      expect(keyAlice).not.toBe(keyBob)
    })

    it('generates profile-isolated keys for TV episodes', () => {
      const key = buildWatchRecordKey('user@example.com', 'tv-1399', 1, 3, 'alice')
      expect(key).toBe('user@example.com::alice::tv-1399::s1e3')
    })

    it('maintains backwards compatibility when profileName is omitted', () => {
      const legacyKey = buildWatchRecordKey('user@example.com', 'movie-550')
      expect(legacyKey).toBe('user@example.com::movie-550')
    })
  })

  describe('2. Supabase Core Fetch & Save Operations', () => {
    it('queries Supabase using profile prefix', async () => {
      let requestedUrl = ''
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url
        return {
          ok: true,
          json: async () => [
            {
              key: 'user@example.com::alice::movie-550',
              data: {
                id: 'user@example.com::alice::movie-550',
                user_id: 'user@example.com',
                profile_name: 'alice',
                content_id: 'movie-550',
                progress_seconds: 1200,
                duration_seconds: 7200,
                updated_at: new Date().toISOString(),
                completed: false,
                movie: { id: 'movie-550', title: 'Fight Club' },
              },
            },
          ],
        } as Response
      })

      const res = await fetchUserWatchProgress(mockConfig, 'user@example.com', 'alice')
      expect(requestedUrl).toContain(encodeURIComponent('user@example.com::alice'))
      expect(res.records.length).toBe(1)
      expect(res.history['movie-550']).toBeDefined()
    })

    it('saves watch progress record with profile_name in payload and key', async () => {
      let savedBody: any = null
      globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          savedBody = JSON.parse(String(init.body))
        }
        return {
          ok: true,
          json: async () => [],
        } as Response
      })

      const record: WatchProgressRecord = {
        id: '',
        user_id: 'user@example.com',
        content_id: 'movie-550',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 300,
        duration_seconds: 7200,
        updated_at: new Date().toISOString(),
        completed: false,
        movie: { id: 'movie-550', title: 'Fight Club' },
      }

      const res = await saveUserWatchRecord(mockConfig, 'user@example.com', record, 'alice')
      expect(res.ok).toBe(true)
      expect(savedBody).not.toBeNull()
      expect(savedBody[0].key).toBe('user@example.com::alice::movie-550')
      expect(savedBody[0].account_email).toBe('user@example.com')
      expect(savedBody[0].profile_name).toBe('alice')
      expect(savedBody[0].content_id).toBe('movie-550')
      expect(savedBody[0].data.profile_name).toBe('alice')
    })

    it('strictly isolates profiles so an empty profile never inherits another profile or legacy rows', async () => {
      const calls: string[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        calls.push(url)
        // Suppose Bob has 0 rows in Supabase; must NOT fall back to querying user-wide rows
        return {
          ok: true,
          json: async () => [],
        } as Response
      })

      const bobRes = await fetchUserWatchProgress(mockConfig, 'user@example.com', 'bob')
      expect(calls.length).toBe(1)
      expect(calls[0]).toContain(encodeURIComponent('user@example.com::bob'))
      expect(bobRes.records).toEqual([])
      expect(bobRes.history).toEqual({})
    })

    it('hard-deletes watch progress and removes empty composite rows so zero trace remains', async () => {
      const deletedUrls: string[] = []
      const postedBodies: any[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') {
          deletedUrls.push(url)
          return { ok: true } as Response
        }
        if (url.includes('select=data') && !init?.method) {
          return {
            ok: true,
            json: async () => [
              {
                data: {
                  'movie-550': { movie: { id: 'movie-550', tmdbId: 550 } },
                },
              },
            ],
          } as Response
        }
        if (init?.method === 'POST') {
          postedBodies.push(JSON.parse(String(init.body)))
          return { ok: true } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const res = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'movie-550', [550], 'alice')
      expect(res.ok).toBe(true)
      expect(deletedUrls.some((u) => u.includes(encodeURIComponent('user@example.com::alice::movie-550')))).toBe(true)
      expect(deletedUrls.some((u) => u.includes('account_email=eq.user%40example.com&profile_name=eq.alice&content_id=eq.movie-550'))).toBe(true)
      // Composite row became empty -> must be DELETED, never re-posted as {}
      expect(
        deletedUrls.some((u) => u.includes(encodeURIComponent('user@example.com::alice::continue_watching'))),
      ).toBe(true)
      expect(postedBodies.length).toBe(0)
    })

    it('deletes watch progress targeting the specific profile', async () => {
      const deletedUrls: string[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') {
          deletedUrls.push(url)
        }
        return {
          ok: true,
          json: async () => [],
        } as Response
      })

      const res = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'movie-550', [], 'alice')
      expect(res.ok).toBe(true)
      expect(deletedUrls.some((u) => u.includes(encodeURIComponent('user@example.com::alice')))).toBe(true)
      expect(deletedUrls.some((u) => u.includes('550'))).toBe(true)
    })
  })

  describe('3. Client API Profile Caching & Requests', () => {
    it('sends profile query parameter when fetching account watch progress', async () => {
      let requestedUrl = ''
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url
        return {
          ok: true,
          json: async () => ({
            ok: true,
            records: [],
            history: {},
          }),
        } as Response
      })

      await fetchAccountWatchProgress('user@example.com', 'alice')
      expect(requestedUrl).toContain('key=user%40example.com')
      expect(requestedUrl).toContain('profile=alice')
    })

    it('caches fetch responses briefly to prevent redundant network bursts', async () => {
      let callCount = 0
      globalThis.fetch = vi.fn().mockImplementation(async () => {
        callCount++
        return {
          ok: true,
          json: async () => ({
            ok: true,
            records: [],
            history: { 'movie-1': { movie: { id: 'movie-1' }, progress: 50, updatedAt: Date.now() } },
          }),
        } as Response
      })

      // First call -> hits network
      const first = await fetchAccountWatchProgress('user@example.com', 'alice')
      expect(callCount).toBe(1)
      expect(first?.history['movie-1']).toBeDefined()

      // Second call immediately after -> served from memory cache (0ms)
      const second = await fetchAccountWatchProgress('user@example.com', 'alice')
      expect(callCount).toBe(1)
      expect(second?.history['movie-1']).toBeDefined()

      // Saving a record invalidates cache so subsequent call gets fresh data
      await saveWatchProgressRecord({
        id: 'user@example.com::alice::movie-2',
        user_id: 'user@example.com',
        profile_name: 'alice',
        content_id: 'movie-2',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 100,
        duration_seconds: 7200,
        updated_at: new Date().toISOString(),
        completed: false,
      })

      await fetchAccountWatchProgress('user@example.com', 'alice')
      expect(callCount).toBe(3) // 1 fetch + 1 save + 1 refreshed fetch
    })

    it('deduplicates itemized and legacy composite records for the same movie in fetchUserWatchProgress', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            key: 'user@example.com::alice::45272',
            data: {
              id: 'user@example.com::alice::45272',
              user_id: 'user@example.com',
              profile_name: 'alice',
              content_id: '45272',
              content_type: 'movie',
              season_number: null,
              episode_number: null,
              progress_seconds: 70,
              duration_seconds: 7200,
              updated_at: new Date(2000).toISOString(),
              completed: false,
              movie: { id: 'movie-45272', tmdbId: 45272, tmdbType: 'movie', title: 'Jab We Met' },
            },
          },
          {
            key: 'user@example.com::alice::continue_watching',
            data: {
              'movie-45272': {
                movie: { id: 'movie-45272', tmdbId: 45272, tmdbType: 'movie', title: 'Jab We Met' },
                progress: 0,
                progressSeconds: 0,
                durationSeconds: 7200,
                updatedAt: 1000,
              },
            },
          },
        ],
      } as Response)

      const res = await fetchUserWatchProgress(mockConfig, 'user@example.com', 'alice')
      expect(Object.keys(res.history)).toHaveLength(1)
      expect(res.records).toHaveLength(1)
      expect(res.records[0].progress_seconds).toBe(70)
    })

    it('recovers 2-segment email::profile composite rows on laptop login while keeping other profiles isolated', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            key: 'mobile@example.com::Alice',
            data: {
              '550': {
                movie: { id: 'movie-550', tmdbId: 550, tmdbType: 'movie', title: 'Fight Club' },
                progress: 24,
                progressSeconds: 1728,
                durationSeconds: 7200,
                updatedAt: 5000,
              },
            },
          },
          {
            key: 'mobile@example.com::bob',
            data: {
              '999': {
                movie: { id: 'movie-999', title: 'Bob Secret Movie' },
                progress: 50,
                updatedAt: 9000,
              },
            },
          },
          {
            key: 'mobile@example.com',
            data: {
              '777': {
                movie: { id: 'movie-777', title: 'Legacy Unscoped Movie' },
                progress: 30,
                updatedAt: 6000,
              },
            },
          },
        ],
      } as Response)

      const aliceRes = await fetchUserWatchProgress(mockConfig, 'mobile@example.com', 'alice')
      expect(Object.keys(aliceRes.history)).toEqual(['movie-550'])
      expect(aliceRes.history['movie-999']).toBeUndefined()
      expect(aliceRes.history['movie-777']).toBeUndefined()
    })

    it('deletes movie entries from both ::continue_watching and 2-segment email::profile composite rows', async () => {
      const deletedUrls: string[] = []
      const postedKeys: string[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') {
          deletedUrls.push(url)
          return { ok: true } as Response
        }
        if (url.includes('select=data') && !init?.method) {
          if (url.includes(encodeURIComponent('user@example.com::alice::continue_watching'))) {
            return { ok: true, json: async () => [] } as Response
          }
          if (url.includes(encodeURIComponent('user@example.com::alice'))) {
            return {
              ok: true,
              json: async () => [
                {
                  data: {
                    '331': { movie: { id: '331', title: 'Jurassic Park III' } },
                    '602': { movie: { id: '602', title: 'Another Movie' } },
                  },
                },
              ],
            } as Response
          }
        }
        if (init?.method === 'POST') {
          postedKeys.push(JSON.parse(String(init.body))[0]?.key)
          return { ok: true } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const res = await deleteUserWatchRecord(mockConfig, 'user@example.com', '331', [], 'alice')
      expect(res.ok).toBe(true)
      expect(postedKeys).toContain('user@example.com::alice')
      expect(deletedUrls.some((u) => u.includes(encodeURIComponent('user@example.com::alice::331')))).toBe(true)
    })

    it('throws in batchSaveUserWatchRecords if all saves fail so flushOfflineProgressQueue keeps queued progress', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'DB down',
      } as Response)

      const rec: WatchProgressRecord = {
        id: 'user@example.com::alice::550',
        user_id: 'user@example.com',
        profile_name: 'alice',
        content_id: '550',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 900,
        duration_seconds: 7200,
        updated_at: new Date().toISOString(),
        completed: false,
      }

      await expect(batchSaveUserWatchRecords(mockConfig, 'user@example.com', [rec], 'alice')).rejects.toThrow()

      addToOfflineQueue(rec)
      const flushed = await flushOfflineProgressQueue()
      expect(flushed).toBe(false)
      expect(getOfflineQueue()).toHaveLength(1)
    })

    it('distinguishes failed profile fetch from empty remote profile list', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: async () => ({ ok: false, error: 'DB unavailable', profiles: null }),
      } as Response)

      const errRes = await fetchAccountProfilesDetailed('user@example.com')
      expect(errRes.ok).toBe(false)
      expect(errRes.profiles).toBeNull()

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, configured: true, profiles: [{ name: 'Avnish', avatarColor: 'red' }] }),
      } as Response)

      const okRes = await fetchAccountProfilesDetailed('user@example.com')
      expect(okRes.ok).toBe(true)
      expect(okRes.profiles).toEqual([{ name: 'Avnish', avatarColor: 'red' }])
    })

    it('supports keepalive option on saveWatchProgressRecord for mobile/tab unload durability', async () => {
      let capturedInit: RequestInit | undefined
      globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        capturedInit = init
        return { ok: true, json: async () => ({ ok: true }) } as Response
      })

      await saveWatchProgressRecord(
        {
          id: 'user@example.com::alice::550',
          user_id: 'user@example.com',
          profile_name: 'alice',
          content_id: '550',
          content_type: 'movie',
          season_number: null,
          episode_number: null,
          progress_seconds: 1200,
          duration_seconds: 7200,
          updated_at: new Date().toISOString(),
          completed: false,
          movie: { id: 'movie-550', title: 'Fight Club' },
        },
        'alice',
        { keepalive: true },
      )

      expect(capturedInit?.keepalive).toBe(true)
    })
  })
})
