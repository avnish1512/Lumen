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
  deleteRemoteMovieProgress,
  flushOfflineProgressQueue,
  enqueueOfflineProgress,
  addToOfflineQueue,
  getOfflineQueue,
  clearWatchProgressCache,
  type WatchProgressRecord,
} from './watch-history-api'
import { findDuplicateProfileName } from '../api/_lib/watch-history-shared'
import { reconcileServerWatchHistory } from './App'
import { setSessionToken, clearSessionToken } from './accounts-api'
import { createSessionToken } from '../api/_lib/auth-token'
import hubHandler from '../api/hub'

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

  describe('1. Key Generation & Normalization with Profile Support', () => {
    it('normalizes movie-550 and 550 to the exact same profile-isolated key', () => {
      const keyPrefixed = buildWatchRecordKey('User@Example.com ', 'movie-550', null, null, 'Alice')
      const keyBare = buildWatchRecordKey('user@example.com', '550', null, null, 'alice')
      const keyBob = buildWatchRecordKey('user@example.com', '550', null, null, 'bob')

      expect(keyPrefixed).toBe('user@example.com::alice::550')
      expect(keyBare).toBe('user@example.com::alice::550')
      expect(keyPrefixed).toBe(keyBare)
      expect(keyBob).toBe('user@example.com::bob::550')
      expect(keyPrefixed).not.toBe(keyBob)
    })

    it('generates normalized profile-isolated keys for TV episodes', () => {
      const key = buildWatchRecordKey('user@example.com', 'tv-1399', 1, 3, 'Alice')
      expect(key).toBe('user@example.com::alice::1399::s1e3')
    })

    it('defaults profile segment cleanly when profileName is omitted', () => {
      const legacyKey = buildWatchRecordKey('user@example.com', 'movie-550')
      expect(legacyKey).toBe('user@example.com::default::550')
    })
  })

  describe('2. Supabase Core Fetch, Tombstone, Revive & Save Operations', () => {
    it('queries Supabase using profile prefix, filters tombstones, and returns normalized keys', async () => {
      let requestedUrl = ''
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url
        return {
          ok: true,
          json: async () => [
            {
              key: 'user@example.com::alice::550',
              account_email: 'user@example.com',
              profile_name: 'alice',
              content_id: '550',
              deleted_at: null,
              data: {
                id: 'user@example.com::alice::550',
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
            {
              key: 'user@example.com::alice::999',
              account_email: 'user@example.com',
              profile_name: 'alice',
              content_id: '999',
              deleted_at: new Date().toISOString(),
              data: {
                id: 'user@example.com::alice::999',
                user_id: 'user@example.com',
                profile_name: 'alice',
                content_id: '999',
                progress_seconds: 600,
                duration_seconds: 7200,
                updated_at: new Date().toISOString(),
                completed: false,
                movie: { id: '999', title: 'Deleted Title' },
              },
            },
          ],
        } as Response
      })

      const res = await fetchUserWatchProgress(mockConfig, 'user@example.com', 'alice')
      expect(requestedUrl).toContain(encodeURIComponent('user@example.com::alice'))
      expect(requestedUrl).toContain('deleted_at=is.null')
      expect(res.records).toHaveLength(1)
      expect(res.history['550']).toBeDefined()
      expect(res.history['999']).toBeUndefined()
    })

    it('keeps multiple episodes of the same show distinct in fetchUserWatchProgress', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            key: 'user@example.com::king::66732::s1e2',
            account_email: 'user@example.com',
            profile_name: 'king',
            content_id: '66732',
            content_type: 'tv',
            season_number: 1,
            episode_number: 2,
            progress_seconds: 1200,
            duration_seconds: 3000,
            updated_at: '2026-10-20T10:00:00.000Z',
            deleted_at: null,
            data: {
              user_id: 'user@example.com',
              profile_name: 'king',
              content_id: '66732',
              content_type: 'tv',
              season_number: 1,
              episode_number: 2,
              progress_seconds: 1200,
              duration_seconds: 3000,
              movie: { id: 'tv-66732', tmdbId: 66732, tmdbType: 'tv', title: 'Stranger Things', type: 'series' },
            },
          },
          {
            key: 'user@example.com::king::66732::s1e3',
            account_email: 'user@example.com',
            profile_name: 'king',
            content_id: '66732',
            content_type: 'tv',
            season_number: 1,
            episode_number: 3,
            progress_seconds: 860,
            duration_seconds: 3000,
            updated_at: '2026-10-20T10:20:00.000Z',
            deleted_at: null,
            data: {
              user_id: 'user@example.com',
              profile_name: 'king',
              content_id: '66732',
              content_type: 'tv',
              season_number: 1,
              episode_number: 3,
              progress_seconds: 860,
              duration_seconds: 3000,
              movie: { id: 'tv-66732', tmdbId: 66732, tmdbType: 'tv', title: 'Stranger Things', type: 'series' },
            },
          },
        ],
      } as Response)

      const res = await fetchUserWatchProgress(mockConfig, 'user@example.com', 'King')
      expect(res.records).toHaveLength(2)
      expect(res.history['66732::s1e2']).toBeDefined()
      expect(res.history['66732::s1e3']).toBeDefined()
      expect((res.history['66732::s1e3'] as any).progressSeconds).toBe(860)
    })

    it('calls upsert_profile_watch_progress with p_revive and enforces tombstones', async () => {
      const rpcPayloads: any[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/rpc/upsert_profile_watch_progress') && init?.method === 'POST') {
          const payload = JSON.parse(String(init.body))
          rpcPayloads.push(payload)
          return {
            ok: true,
            json: async () => ({
              key: 'user@example.com::alice::550',
              deleted_at: payload.p_revive ? null : '2026-10-25T10:00:00.000Z',
            }),
          } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const baseRecord: WatchProgressRecord = {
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

      // Background write (revive: false) against tombstoned row reports tombstoneSkipped
      const bgRes = await saveUserWatchRecord(mockConfig, 'user@example.com', { ...baseRecord, revive: false }, 'Alice')
      expect(bgRes).toEqual({ ok: true, tombstoneSkipped: true })
      expect(rpcPayloads[0].p_content_id).toBe('550')
      expect(rpcPayloads[0].p_profile_name).toBe('alice')
      expect(rpcPayloads[0].p_revive).toBe(false)

      // Explicit UI start (revive: true) clears tombstone cleanly
      const playRes = await saveUserWatchRecord(mockConfig, 'user@example.com', { ...baseRecord, revive: true }, 'Alice')
      expect(playRes).toEqual({ ok: true })
      expect(rpcPayloads[1].p_revive).toBe(true)
    })

    it('strictly isolates profiles so an empty profile never inherits another profile or legacy rows', async () => {
      const calls: string[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        calls.push(url)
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

    it('tombstones rows via soft-delete PATCH fallback when RPC is unavailable (no hard delete)', async () => {
      const patchCalls: Array<{ url: string; body: any }> = []
      const deleteUrls: string[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/rpc/delete_profile_watch_item')) {
          return { ok: false, status: 404, text: async () => 'PGRST202' } as Response
        }
        if (init?.method === 'PATCH') {
          patchCalls.push({ url, body: JSON.parse(String(init.body)) })
          return { ok: true } as Response
        }
        if (init?.method === 'DELETE') {
          deleteUrls.push(url)
          return { ok: true } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const res = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'movie-550', [550], 'alice')
      expect(res.ok).toBe(true)
      expect(deleteUrls).toHaveLength(0)
      expect(patchCalls.some((c) => c.url.includes(encodeURIComponent('user@example.com::alice::550')))).toBe(true)
      expect(patchCalls[0]?.body?.deleted_at).toBeTruthy()
      expect(patchCalls[0]?.body?.updated_at).toBeTruthy()
    })

    it('deletes a single episode only when seasonNumber and episodeNumber are passed', async () => {
      const rpcBodies: any[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/rpc/delete_profile_watch_item')) {
          rpcBodies.push(JSON.parse(String(init?.body)))
          return { ok: true, json: async () => 1 } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const res = await deleteUserWatchRecord(mockConfig, 'user@example.com', 'tv-1399', [], 'alice', 1, 2)
      expect(res.ok).toBe(true)
      expect(rpcBodies[0].p_content_id).toBe('1399')
      expect(rpcBodies[0].p_season_number).toBe(1)
      expect(rpcBodies[0].p_episode_number).toBe(2)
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
      expect(first?.history['1']).toBeDefined()

      // Second call immediately after -> served from memory cache (0ms)
      const second = await fetchAccountWatchProgress('user@example.com', 'alice')
      expect(callCount).toBe(1)
      expect(second?.history['1']).toBeDefined()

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
      expect(Object.keys(aliceRes.history)).toEqual(['550'])
      expect(aliceRes.history['999']).toBeUndefined()
      expect(aliceRes.history['777']).toBeUndefined()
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

  describe('4. Phase 4 & 5 Cross-Device State Machine (T1-T7, T9 & Security Invariants)', () => {
    it('enforces case-insensitive profile uniqueness in helper and /api/profiles', async () => {
      expect(findDuplicateProfileName([{ name: 'King' }, { name: 'king' }])).toBe('king')
      expect(findDuplicateProfileName([{ name: 'King' }, { name: 'Luffy' }])).toBeNull()

      let statusCode = 0
      let responseBody: any = null
      const req: any = {
        method: 'POST',
        query: { kind: 'profiles' },
        headers: {},
        body: {
          email: 'user@example.com',
          profiles: [
            { name: 'King', avatarColor: 'red' },
            { name: ' king ', avatarColor: 'blue' },
          ],
        },
      }
      const res: any = {
        setHeader: () => {},
        status: (code: number) => {
          statusCode = code
          return res
        },
        json: (body: any) => {
          responseBody = body
        },
      }
      await hubHandler(req, res)
      expect(statusCode).toBe(400)
      expect(responseBody?.ok).toBe(false)
    })

    it('rejects malformed Bearer session token with 401 on /api/watch-history', async () => {
      let statusCode = 0
      let responseBody: any = null
      const req: any = {
        method: 'GET',
        query: { kind: 'watch-history', key: 'user@example.com', profile: 'king' },
        headers: { authorization: 'Bearer invalid.tampered.token' },
      }
      const res: any = {
        setHeader: () => {},
        status: (code: number) => {
          statusCode = code
          return res
        },
        json: (body: any) => {
          responseBody = body
        },
      }
      await hubHandler(req, res)
      expect(statusCode).toBe(401)
      expect(responseBody?.ok).toBe(false)
    })

    it('table fallback enforces deleted_at tombstone when RPC returns 404 PGRST202', async () => {
      const postedRows: any[] = []
      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.includes('/rpc/upsert_profile_watch_progress')) {
          return { ok: false, status: 404, text: async () => 'PGRST202' } as Response
        }
        if (init?.method !== 'POST' && url.includes('select=data,updated_at,deleted_at')) {
          return {
            ok: true,
            json: async () => [
              {
                deleted_at: '2026-10-25T10:00:00.000Z',
                updated_at: '2026-10-25T10:00:00.000Z',
                data: { updated_at: '2026-10-25T10:00:00.000Z' },
              },
            ],
          } as Response
        }
        if (init?.method === 'POST' && url.includes('/rest/v1/account_watch_history')) {
          postedRows.push(JSON.parse(String(init.body))[0])
          return { ok: true } as Response
        }
        return { ok: true, json: async () => [] } as Response
      })

      const rec: WatchProgressRecord = {
        user_id: 'user@example.com',
        profile_name: 'king',
        content_id: 'movie-550',
        content_type: 'movie',
        season_number: null,
        episode_number: null,
        progress_seconds: 500,
        duration_seconds: 7200,
        updated_at: new Date().toISOString(),
        completed: false,
        revive: false,
      }

      const bgRes = await saveUserWatchRecord(mockConfig, 'user@example.com', rec, 'King')
      expect(bgRes).toEqual({ ok: true, tombstoneSkipped: true })
      expect(postedRows).toHaveLength(0)

      const reviveRes = await saveUserWatchRecord(
        mockConfig,
        'user@example.com',
        { ...rec, revive: true },
        'King',
      )
      expect(reviveRes).toEqual({ ok: true })
      expect(postedRows).toHaveLength(1)
      expect(postedRows[0].deleted_at).toBeNull()
    })

    it('runs end-to-end scenarios T1, T2, T3, T4, T5, T6, T7, and T9 across P1, L, and P2', async () => {
      // Stateful in-memory simulator matching 20261217_fix_watch_history_sync.sql + PostgREST
      type DbRow = {
        key: string
        account_email: string
        profile_name: string
        content_id: string
        content_type: string
        season_number: number | null
        episode_number: number | null
        progress_seconds: number
        duration_seconds: number
        completed: boolean
        data: Record<string, any>
        updated_at: string
        deleted_at: string | null
      }
      const db = new Map<string, DbRow>()

      const normCid = (raw: string) => String(raw).trim().replace(/^(?:movie|tv)-/i, '')
      const savedEnvUrl = process.env.SUPABASE_URL
      const savedEnvKey = process.env.SUPABASE_SERVICE_ROLE_KEY
      process.env.SUPABASE_URL = 'https://sim.supabase.co'
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'sim-service-key'

      const token = createSessionToken('a@example.com', {
        url: 'https://sim.supabase.co',
        serviceKey: 'sim-service-key',
      })
      setSessionToken(token)

      try {
        globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
          // 1. Route client /api/watch-history calls straight into production hubHandler
          if (url.startsWith('/api/watch-history')) {
            const parsedUrl = new URL(url, 'http://localhost')
            const query: Record<string, string> = { kind: 'watch-history' }
            parsedUrl.searchParams.forEach((v, k) => {
              query[k] = v
            })
            const reqHeaders: Record<string, string> = {}
            if (init?.headers && typeof init.headers === 'object') {
              for (const [hk, hv] of Object.entries(init.headers as Record<string, string>)) {
                reqHeaders[hk.toLowerCase()] = hv
              }
            }
            const req: any = {
              method: init?.method || 'GET',
              query,
              headers: reqHeaders,
              body: init?.body ? JSON.parse(String(init.body)) : undefined,
            }
            let statusCode = 200
            let jsonOut: any = {}
            const res: any = {
              setHeader: () => {},
              status: (code: number) => {
                statusCode = code
                return res
              },
              json: (payload: any) => {
                jsonOut = payload
              },
            }
            await hubHandler(req, res)
            return {
              ok: statusCode >= 200 && statusCode < 300,
              status: statusCode,
              json: async () => jsonOut,
            } as Response
          }

          // 2. Simulate Supabase Postgres RPC: upsert_profile_watch_progress
          if (url.includes('/rest/v1/rpc/upsert_profile_watch_progress')) {
            const p = JSON.parse(String(init?.body || '{}'))
            const email = String(p.p_account_email).trim().toLowerCase()
            const prof = String(p.p_profile_name || 'default').trim().toLowerCase()
            const cid = normCid(p.p_content_id)
            const s = p.p_season_number ?? null
            const e = p.p_episode_number ?? null
            const key =
              s != null && e != null
                ? `${email}::${prof}::${cid}::s${s}e${e}`
                : `${email}::${prof}::${cid}`
            const existing = db.get(key)
            const nowIso = new Date().toISOString()

            if (existing && existing.deleted_at !== null && !p.p_revive) {
              return { ok: true, status: 200, json: async () => existing } as Response
            }

            const row: DbRow = {
              key,
              account_email: email,
              profile_name: prof,
              content_id: cid,
              content_type: p.p_content_type || 'movie',
              season_number: s,
              episode_number: e,
              progress_seconds: p.p_progress_seconds ?? 0,
              duration_seconds: p.p_duration_seconds ?? 7200,
              completed: Boolean(p.p_completed),
              data: p.p_data || {},
              updated_at: nowIso,
              deleted_at: null,
            }
            db.set(key, row)
            return { ok: true, status: 200, json: async () => row } as Response
          }

          // 3. Simulate Supabase Postgres RPC: delete_profile_watch_item
          if (url.includes('/rest/v1/rpc/delete_profile_watch_item')) {
            const p = JSON.parse(String(init?.body || '{}'))
            const email = String(p.p_account_email).trim().toLowerCase()
            const prof = String(p.p_profile_name || 'default').trim().toLowerCase()
            const targetIds = new Set(
              [p.p_content_id, ...(p.p_extra_ids || [])].map((x: any) => normCid(String(x || ''))),
            )
            const s = p.p_season_number ?? null
            const e = p.p_episode_number ?? null
            const nowIso = new Date().toISOString()
            let count = 0
            for (const row of db.values()) {
              if (row.account_email !== email || row.profile_name !== prof) continue
              if (!targetIds.has(normCid(row.content_id))) continue
              if (s != null && e != null && (row.season_number !== s || row.episode_number !== e)) {
                continue
              }
              if (row.deleted_at === null) {
                row.deleted_at = nowIso
                row.updated_at = nowIso
                count++
              }
            }
            return { ok: true, status: 200, json: async () => count } as Response
          }

          // 4. Simulate PostgREST filtered SELECT on account_watch_history (deleted_at=is.null)
          if (url.includes('/rest/v1/account_watch_history')) {
            const parsed = new URL(url)
            const orStr = parsed.searchParams.get('or') || ''
            const rows = Array.from(db.values()).filter((r) => {
              if (parsed.searchParams.get('deleted_at') === 'is.null' && r.deleted_at !== null) {
                return false
              }
              return orStr.includes(`${r.account_email}::${r.profile_name}`)
            })
            return { ok: true, status: 200, json: async () => rows } as Response
          }

          return { ok: true, status: 200, json: async () => [] } as Response
        })

        // T1: P1 plays Stranger Things S1E3 to 14:20 (860s); L & P2 see it without re-login
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'King',
            content_id: 'tv-66732',
            content_type: 'tv',
            season_number: 1,
            episode_number: 3,
            progress_seconds: 860,
            duration_seconds: 3000,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: true,
            movie: { id: 'tv-66732', tmdbId: 66732, tmdbType: 'tv', title: 'Stranger Things', type: 'series' },
          },
          'King',
        )

        const lSync1 = await fetchAccountWatchProgress('a@example.com', 'King', true)
        const lState1 = reconcileServerWatchHistory({}, (lSync1?.history || {}) as any, { name: 'King', email: 'a@example.com', avatarColor: 'red' }, true)
        expect(lState1['66732::s1e3']?.progressSeconds).toBe(860)

        const p2Sync1 = await fetchAccountWatchProgress('a@example.com', 'King', true)
        const p2State1 = reconcileServerWatchHistory({}, (p2Sync1?.history || {}) as any, { name: 'King', email: 'a@example.com', avatarColor: 'red' }, true)
        expect(p2State1['66732::s1e3']?.progressSeconds).toBe(860)

        // T5: Luffy never sees King's progress, and King never sees Luffy's
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'Luffy',
            content_id: 'movie-999',
            content_type: 'movie',
            season_number: null,
            episode_number: null,
            progress_seconds: 400,
            duration_seconds: 5000,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: true,
            movie: { id: '999', tmdbId: 999, tmdbType: 'movie', title: 'One Piece Film', type: 'Movie' },
          },
          'Luffy',
        )
        const luffyRes = await fetchAccountWatchProgress('a@example.com', 'Luffy', true)
        expect(luffyRes?.history['999']).toBeDefined()
        expect(luffyRes?.history['66732::s1e3']).toBeUndefined()
        const kingCheck = await fetchAccountWatchProgress('a@example.com', 'King', true)
        expect(kingCheck?.history['999']).toBeUndefined()
        expect(kingCheck?.history['66732::s1e3']).toBeDefined()

        // T2: L deletes Stranger Things; DB retains tombstoned row with deleted_at set; P1 & P2 drop it
        await deleteRemoteMovieProgress('a@example.com', '66732', { tmdbId: 66732, tmdbType: 'tv' }, 'King')
        const tombstonedRow = db.get('a@example.com::king::66732::s1e3')
        expect(tombstonedRow?.deleted_at).not.toBeNull()

        const p2AfterDelete = await fetchAccountWatchProgress('a@example.com', 'King', true)
        const p2StateAfterDelete = reconcileServerWatchHistory(p2State1 as any, (p2AfterDelete?.history || {}) as any, { name: 'King', email: 'a@example.com', avatarColor: 'red' }, true)
        expect(p2StateAfterDelete['66732::s1e3']).toBeUndefined()

        // T3: P2 had queued offline progress (forces revive: false), reconnects after L deleted -> stays deleted
        enqueueOfflineProgress({
          user_id: 'a@example.com',
          profile_name: 'King',
          content_id: 'tv-66732',
          content_type: 'tv',
          season_number: 1,
          episode_number: 3,
          progress_seconds: 950,
          duration_seconds: 3000,
          updated_at: new Date().toISOString(),
          completed: false,
          revive: true, // enqueueOfflineProgress must strip this to false
        })
        await flushOfflineProgressQueue()
        expect(db.get('a@example.com::king::66732::s1e3')?.deleted_at).not.toBeNull()
        expect(db.get('a@example.com::king::66732::s1e3')?.progress_seconds).toBe(860)

        // T4: After deletion, user presses Play on P1 (revive: true) -> title returns on all devices
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'King',
            content_id: '66732',
            content_type: 'tv',
            season_number: 1,
            episode_number: 3,
            progress_seconds: 100,
            duration_seconds: 3000,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: true,
            movie: { id: '66732', tmdbId: 66732, tmdbType: 'tv', title: 'Stranger Things', type: 'series' },
          },
          'King',
        )
        expect(db.get('a@example.com::king::66732::s1e3')?.deleted_at).toBeNull()
        const lRevived = await fetchAccountWatchProgress('a@example.com', 'King', true)
        expect(lRevived?.history['66732::s1e3']?.progressSeconds).toBe(100)

        // T6: Writing movie-550 and 550 produces a single DB row and resumes cleanly
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'King',
            content_id: 'movie-550',
            content_type: 'movie',
            season_number: null,
            episode_number: null,
            progress_seconds: 300,
            duration_seconds: 7200,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: true,
            movie: { id: 'movie-550', tmdbId: 550, tmdbType: 'movie', title: 'Fight Club', type: 'Movie' },
          },
          'King',
        )
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'King',
            content_id: '550',
            content_type: 'movie',
            season_number: null,
            episode_number: null,
            progress_seconds: 900,
            duration_seconds: 7200,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: false,
            movie: { id: '550', tmdbId: 550, tmdbType: 'movie', title: 'Fight Club', type: 'Movie' },
          },
          'King',
        )
        const matching550Rows = Array.from(db.values()).filter(
          (r) => r.account_email === 'a@example.com' && r.profile_name === 'king' && r.content_id === '550',
        )
        expect(matching550Rows).toHaveLength(1)
        expect(matching550Rows[0].progress_seconds).toBe(900)

        // T7: Two episodes of the same show both appear; deleting S1E2 leaves S1E3 intact
        await saveWatchProgressRecord(
          {
            user_id: 'a@example.com',
            profile_name: 'King',
            content_id: '66732',
            content_type: 'tv',
            season_number: 1,
            episode_number: 2,
            progress_seconds: 500,
            duration_seconds: 3000,
            updated_at: new Date().toISOString(),
            completed: false,
            revive: true,
            movie: { id: '66732', tmdbId: 66732, tmdbType: 'tv', title: 'Stranger Things', type: 'series' },
          },
          'King',
        )
        const twoEpsRes = await fetchAccountWatchProgress('a@example.com', 'King', true)
        expect(twoEpsRes?.history['66732::s1e2']).toBeDefined()
        expect(twoEpsRes?.history['66732::s1e3']).toBeDefined()

        await deleteRemoteMovieProgress('a@example.com', '66732', { tmdbId: 66732, tmdbType: 'tv' }, 'King', 1, 2)
        const afterEpDelete = await fetchAccountWatchProgress('a@example.com', 'King', true)
        expect(afterEpDelete?.history['66732::s1e2']).toBeUndefined()
        expect(afterEpDelete?.history['66732::s1e3']).toBeDefined()

        // T9: Logout + clear local cache + re-login shows the exact same server state
        clearWatchProgressCache()
        localStorage.clear()
        setSessionToken(token)
        const reloginRes = await fetchAccountWatchProgress('a@example.com', 'King', true)
        expect(Object.keys(reloginRes?.history || {}).sort()).toEqual(['550', '66732::s1e3'])
      } finally {
        clearSessionToken()
        if (savedEnvUrl === undefined) delete process.env.SUPABASE_URL
        else process.env.SUPABASE_URL = savedEnvUrl
        if (savedEnvKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
        else process.env.SUPABASE_SERVICE_ROLE_KEY = savedEnvKey
      }
    })
  })
})
