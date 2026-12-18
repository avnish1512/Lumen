// Cross-device "Continue Watching" sync client.
// Associated with the authenticated user's account and backed by Supabase via /api/watch-history.
// Supports offline queuing, conflict resolution (timestamp-based), batching, and throttling.

import { getSessionToken } from './accounts-api'
import {
  buildWatchHistoryEntryKey,
  normalizeAccountEmail,
  normalizeContentId,
  normalizeContentType,
  normalizeProfileName,
} from '../api/_lib/watch-history-shared'

export {
  buildWatchHistoryEntryKey,
  normalizeAccountEmail,
  normalizeContentId,
  normalizeContentType,
  normalizeProfileName,
}

export type WatchProgressRecord = {
  id?: string
  user_id: string
  profile_name?: string
  content_id: string
  content_type: 'movie' | 'tv' | 'episode'
  season_number: number | null
  episode_number: number | null
  progress_seconds: number
  duration_seconds: number
  updated_at: string
  completed: boolean
  revive?: boolean
  movie?: Record<string, any>
}

export type WatchHistoryItem = {
  movie: any
  progress: number // Percentage (0-100)
  progressSeconds: number
  durationSeconds: number
  seasonNumber: number | null
  episodeNumber: number | null
  completed: boolean
  updatedAt: number
  recordId?: string
  userId?: string
}

export type WatchHistoryMap = Record<string, WatchHistoryItem>

const OFFLINE_QUEUE_KEY = 'lumen.watch-progress.offline-queue'
const progressMemoryCache = new Map<
  string,
  { data: { records: WatchProgressRecord[]; history: WatchHistoryMap; configured?: boolean }; timestamp: number }
>()
const CACHE_TTL_MS = 2500

function entrySeason(key: string, movie: any, explicitSeason?: number | null): number | null {
  if (explicitSeason != null && Number.isFinite(Number(explicitSeason))) return Number(explicitSeason)
  if (movie?.streamSeason != null && Number.isFinite(Number(movie.streamSeason))) return Number(movie.streamSeason)
  const m = String(key || '').match(/::s(\d+)e(\d+)$/i)
  return m ? Number(m[1]) : null
}

function entryEpisode(key: string, movie: any, explicitEp?: number | null): number | null {
  if (explicitEp != null && Number.isFinite(Number(explicitEp))) return Number(explicitEp)
  if (movie?.streamEpisode != null && Number.isFinite(Number(movie.streamEpisode))) return Number(movie.streamEpisode)
  const m = String(key || '').match(/::s(\d+)e(\d+)$/i)
  return m ? Number(m[2]) : null
}

function sameWatchIdentity(
  keyA: string,
  movieA: any,
  keyB: string,
  movieB: any,
  seasonA?: number | null,
  episodeA?: number | null,
  seasonB?: number | null,
  episodeB?: number | null,
): boolean {
  const sA = entrySeason(keyA, movieA, seasonA)
  const eA = entryEpisode(keyA, movieA, episodeA)
  const sB = entrySeason(keyB, movieB, seasonB)
  const eB = entryEpisode(keyB, movieB, episodeB)
  if (sA !== sB || eA !== eB) return false

  if (keyA === keyB) return true
  const mA = movieA && typeof movieA === 'object' ? movieA : {}
  const mB = movieB && typeof movieB === 'object' ? movieB : {}
  const idA = normalizeContentId(String(mA.id || keyA.split('::')[0] || ''))
  const idB = normalizeContentId(String(mB.id || keyB.split('::')[0] || ''))
  const isTvA = mA.tmdbType === 'tv' || mA.type === 'series' || mA.type === 'Series'
  const isTvB = mB.tmdbType === 'tv' || mB.type === 'series' || mB.type === 'Series'
  const isAdultA = Boolean(mA.isHentaiOcean || mA.isPhub || mA.isPhub1 || mA.isPhub2 || mA.isPhub3 || mA.isPhub4 || mA.isJav || mA.isAdultEmbed || idA.startsWith('phub') || idA.startsWith('jav-') || idA.startsWith('hentai') || idA.startsWith('adultembed-'))
  const isAdultB = Boolean(mB.isHentaiOcean || mB.isPhub || mB.isPhub1 || mB.isPhub2 || mB.isPhub3 || mB.isPhub4 || mB.isJav || mB.isAdultEmbed || idB.startsWith('phub') || idB.startsWith('jav-') || idB.startsWith('hentai') || idB.startsWith('adultembed-'))
  if (isAdultA !== isAdultB) return false
  if (idA && idB && idA === idB && isTvA === isTvB) return true
  if (mA.tmdbId && mB.tmdbId && String(mA.tmdbId) === String(mB.tmdbId) && isTvA === isTvB) return true
  if (mA.imdbId && mB.imdbId && String(mA.imdbId) === String(mB.imdbId)) return true
  const normTitle = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const tA = normTitle(mA.title)
  const tB = normTitle(mB.title)
  if (tA && tB && tA === tB && isTvA === isTvB && (!mA.year || !mB.year || String(mA.year) === String(mB.year))) return true
  return false
}

export function clearWatchProgressCache(): void {
  progressMemoryCache.clear()
}

function getAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getSessionToken()
  const headers: Record<string, string> = { ...extra }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  return headers
}

/**
 * Read the pending offline progress queue from localStorage.
 */
export function readOfflineQueue(): WatchProgressRecord[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Write the pending offline progress queue to localStorage.
 */
export function writeOfflineQueue(queue: WatchProgressRecord[]): void {
  try {
    if (queue.length > 0) {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue))
    } else {
      localStorage.removeItem(OFFLINE_QUEUE_KEY)
    }
  } catch {
    // Quota or access error
  }
}

function offlineQueueIdentity(record: WatchProgressRecord): string {
  const u = normalizeAccountEmail(record.user_id)
  const p = normalizeProfileName(record.profile_name)
  const entry = buildWatchHistoryEntryKey(
    record.content_id,
    record.season_number,
    record.episode_number,
    record.movie?.tmdbId,
  )
  return `${u}::${p}::${entry}`
}

/**
 * Add a record to the offline sync queue. Replaces any existing pending
 * update for the same profile + content / episode, and forces `revive: false`
 * so offline replays can never resurrect a title deleted on another device.
 */
export function enqueueOfflineProgress(record: WatchProgressRecord): void {
  const current = readOfflineQueue()
  const sanitized: WatchProgressRecord = {
    ...record,
    user_id: normalizeAccountEmail(record.user_id),
    profile_name: normalizeProfileName(record.profile_name),
    content_id: normalizeContentId(record.content_id, record.movie?.tmdbId),
    revive: false,
  }
  delete sanitized.id
  const identity = offlineQueueIdentity(sanitized)
  const filtered = current.filter((r) => offlineQueueIdentity(r) !== identity)
  filtered.push(sanitized)
  writeOfflineQueue(filtered)
}

/**
 * Flush all pending offline progress records to Supabase via /api/watch-history.
 * Always forces `revive: false` so tombstoned titles stay deleted.
 */
export async function flushOfflineProgressQueue(): Promise<boolean> {
  const queue = readOfflineQueue()
  if (queue.length === 0) return true

  const payloadRecords = queue.map((r) => {
    const clean: WatchProgressRecord = {
      ...r,
      user_id: normalizeAccountEmail(r.user_id),
      profile_name: normalizeProfileName(r.profile_name),
      content_id: normalizeContentId(r.content_id, r.movie?.tmdbId),
      revive: false,
    }
    delete clean.id
    return clean
  })

  try {
    const response = await fetch('/api/watch-history', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ records: payloadRecords }),
    })

    if (response.ok) {
      writeOfflineQueue([])
      return true
    }
    return false
  } catch {
    // Still offline or transient error
    return false
  }
}

// Automatically flush pending offline progress when network connectivity returns.
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushOfflineProgressQueue()
  })
}

/**
 * Fetch all active watch progress records for the authenticated account + profile.
 * Returns both the normalized record list and a map keyed by canonical content_id
 * (or `{content_id}::s{S}e{E}` for TV episodes).
 */
export async function fetchAccountWatchProgress(
  userEmail?: string,
  profileName?: string,
  forceRefresh = false,
): Promise<{ records: WatchProgressRecord[]; history: WatchHistoryMap; configured?: boolean } | null> {
  const normUser = normalizeAccountEmail(userEmail)
  if (normUser === 'guest@apple-tv.com') {
    return { records: [], history: {} }
  }

  const normProfile = profileName != null ? normalizeProfileName(profileName) : ''
  const cacheKey = `${normUser}::${normProfile}`

  if (!forceRefresh) {
    const cached = progressMemoryCache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data
    }
  }

  let queryParam = ''
  if (normUser) {
    const params = new URLSearchParams()
    params.set('key', normUser)
    if (normProfile) {
      params.set('profile', normProfile)
    }
    queryParam = `?${params.toString()}`
  }

  try {
    const response = await fetch(`/api/watch-history${queryParam}`, {
      headers: getAuthHeaders(),
    })

    if (response.status === 401 || response.status === 403) {
      return null
    }

    const data = (await response.json()) as {
      ok?: boolean
      configured?: boolean
      records?: WatchProgressRecord[]
      history?: Record<string, any>
    }

    if (!response.ok || !data.ok) {
      return null
    }

    const records = Array.isArray(data.records) ? data.records : []
    const rawHistory = data.history && typeof data.history === 'object' ? data.history : {}
    const normalizedHistory: WatchHistoryMap = {}

    const upsertNormalizedEntry = (targetKey: string, candidate: WatchHistoryItem) => {
      const matchedKey =
        Object.keys(normalizedHistory).find((k) =>
          sameWatchIdentity(
            k,
            normalizedHistory[k].movie,
            targetKey,
            candidate.movie,
            normalizedHistory[k].seasonNumber,
            normalizedHistory[k].episodeNumber,
            candidate.seasonNumber,
            candidate.episodeNumber,
          ),
        ) ?? null
      if (!matchedKey) {
        normalizedHistory[targetKey] = candidate
        return
      }
      const existing = normalizedHistory[matchedKey]
      const candidateNewer =
        candidate.updatedAt > existing.updatedAt ||
        (candidate.updatedAt === existing.updatedAt &&
          (candidate.progressSeconds || 0) >= (existing.progressSeconds || 0))
      if (candidateNewer) {
        if (matchedKey !== targetKey) {
          delete normalizedHistory[matchedKey]
        }
        normalizedHistory[targetKey] = {
          ...candidate,
          movie: {
            ...(existing.movie ?? {}),
            ...(candidate.movie ?? {}),
            progress: candidate.progress,
            progressSeconds: candidate.progressSeconds,
            durationSeconds: candidate.durationSeconds,
            ...(candidate.seasonNumber != null ? { streamSeason: candidate.seasonNumber } : {}),
            ...(candidate.episodeNumber != null ? { streamEpisode: candidate.episodeNumber } : {}),
          },
        }
      }
    }

    // Populate from server history map (when server provides legacy or pre-keyed map)
    for (const [key, item] of Object.entries(rawHistory)) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, any>
      const movie = obj.movie && typeof obj.movie === 'object' ? obj.movie : obj
      const duration = typeof obj.durationSeconds === 'number' ? obj.durationSeconds : (typeof movie.durationSeconds === 'number' ? movie.durationSeconds : 7200)
      const progressSec = typeof obj.progressSeconds === 'number' ? obj.progressSeconds : (typeof obj.progress === 'number' ? Math.round((obj.progress / 100) * duration) : 0)
      const pct = typeof obj.progress === 'number' ? obj.progress : (duration > 0 ? Math.min(100, Math.round((progressSec / duration) * 100)) : 0)
      const completed = Boolean(obj.completed || pct >= 95 || (duration > 0 && progressSec >= 0.95 * duration))
      const sNum = entrySeason(key, movie, obj.seasonNumber)
      const eNum = entryEpisode(key, movie, obj.episodeNumber)
      const entryKey = buildWatchHistoryEntryKey(
        String(key.split('::')[0] || movie.tmdbId || movie.id),
        sNum,
        eNum,
        movie.tmdbId,
      )

      upsertNormalizedEntry(entryKey, {
        movie: {
          ...movie,
          progress: pct,
          progressSeconds: progressSec,
          durationSeconds: duration,
          ...(sNum != null ? { streamSeason: sNum } : {}),
          ...(eNum != null ? { streamEpisode: eNum } : {}),
          completed,
        },
        progress: pct,
        progressSeconds: progressSec,
        durationSeconds: duration,
        seasonNumber: sNum,
        episodeNumber: eNum,
        completed,
        updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
        recordId: obj.recordId,
        userId: obj.userId,
      })
    }

    // Overlay authoritative structured records from Postgres
    for (const rec of records) {
      if (!rec || !rec.content_id) continue
      const duration = rec.duration_seconds > 0 ? rec.duration_seconds : 7200
      const progressSec = rec.progress_seconds >= 0 ? rec.progress_seconds : 0
      const pct = duration > 0 ? Math.min(100, Math.round((progressSec / duration) * 100)) : 0
      const completed = Boolean(rec.completed || pct >= 95 || (duration > 0 && progressSec >= 0.95 * duration))
      const updatedAtMs = new Date(rec.updated_at || Date.now()).getTime()
      const normCid = normalizeContentId(rec.content_id, rec.movie?.tmdbId)
      const entryKey = buildWatchHistoryEntryKey(normCid, rec.season_number, rec.episode_number, rec.movie?.tmdbId)

      upsertNormalizedEntry(entryKey, {
        movie: {
          ...(rec.movie ?? { id: normCid }),
          progress: pct,
          progressSeconds: progressSec,
          durationSeconds: duration,
          streamSeason: rec.season_number ?? undefined,
          streamEpisode: rec.episode_number ?? undefined,
          completed,
        },
        progress: pct,
        progressSeconds: progressSec,
        durationSeconds: duration,
        seasonNumber: rec.season_number,
        episodeNumber: rec.episode_number,
        completed,
        updatedAt: updatedAtMs,
        recordId: rec.id,
        userId: normalizeAccountEmail(rec.user_id),
      })
    }

    const result = { records, history: normalizedHistory, configured: data.configured }
    if (normUser) {
      progressMemoryCache.set(cacheKey, { data: result, timestamp: Date.now() })
    }
    return result
  } catch {
    return null
  }
}

function compactMovieForKeepalive(movie?: Record<string, any>): Record<string, any> | undefined {
  if (!movie || typeof movie !== 'object') return movie
  return {
    id: movie.id,
    tmdbId: movie.tmdbId,
    imdbId: movie.imdbId,
    tmdbType: movie.tmdbType,
    title: movie.title,
    year: movie.year,
    type: movie.type,
    poster: movie.poster,
    still: movie.still,
    hero: movie.hero,
    runtime: movie.runtime,
    rating: movie.rating,
    maturity: movie.maturity,
    genres: Array.isArray(movie.genres) ? movie.genres.slice(0, 6) : undefined,
    streamSeason: movie.streamSeason,
    streamEpisode: movie.streamEpisode,
    isAnime: movie.isAnime,
    isHentaiOcean: movie.isHentaiOcean,
    isPhub: movie.isPhub,
    isPhub1: movie.isPhub1,
    isPhub2: movie.isPhub2,
    isPhub3: movie.isPhub3,
    isPhub4: movie.isPhub4,
    isJav: movie.isJav,
    isAdultEmbed: movie.isAdultEmbed,
    progress: movie.progress,
    progressSeconds: movie.progressSeconds,
    durationSeconds: movie.durationSeconds,
    completed: movie.completed,
  }
}

/**
 * Save progress for a movie or episode to Supabase.
 * If offline, retains progress in local offline queue and syncs when back online.
 */
export async function saveWatchProgressRecord(
  record: WatchProgressRecord,
  profileName?: string,
  options?: { keepalive?: boolean },
): Promise<{ ok: boolean; queuedOffline?: boolean }> {
  const normUser = normalizeAccountEmail(record.user_id)
  if (!normUser || normUser === 'guest@apple-tv.com') {
    return { ok: true }
  }

  const effectiveProfile = normalizeProfileName(profileName || record.profile_name)
  const normCid = normalizeContentId(record.content_id, record.movie?.tmdbId)
  const recordWithProfile: WatchProgressRecord = {
    ...record,
    user_id: normUser,
    profile_name: effectiveProfile,
    content_id: normCid,
    content_type: normalizeContentType(record.content_type, record.movie as any),
    revive: Boolean(record.revive),
  }
  // Only the server constructs DB primary keys.
  delete recordWithProfile.id

  progressMemoryCache.clear()

  // If browser is known to be offline, queue locally right away with revive: false
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineProgress(recordWithProfile)
    return { ok: true, queuedOffline: true }
  }

  try {
    const bodyPayload: Record<string, any> = {
      record: recordWithProfile,
      profile: effectiveProfile,
    }

    let serialized = JSON.stringify(bodyPayload)
    let useKeepalive = Boolean(options?.keepalive)
    if (useKeepalive && serialized.length > 60_000) {
      const compactPayload = {
        ...bodyPayload,
        record: {
          ...recordWithProfile,
          movie: compactMovieForKeepalive(recordWithProfile.movie),
        },
      }
      const compactSerialized = JSON.stringify(compactPayload)
      if (compactSerialized.length <= 60_000) {
        serialized = compactSerialized
      } else {
        useKeepalive = false
      }
    }

    const fetchInit: RequestInit = {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: serialized,
    }
    if (useKeepalive) {
      fetchInit.keepalive = true
    }

    const response = await fetch('/api/watch-history', fetchInit)

    if (!response.ok) {
      // Server error or network glitch: queue for retry with revive: false
      enqueueOfflineProgress(recordWithProfile)
      return { ok: false, queuedOffline: true }
    }

    return { ok: true }
  } catch {
    // Network failure: retain locally with revive: false
    enqueueOfflineProgress(recordWithProfile)
    return { ok: false, queuedOffline: true }
  }
}

export function watchProgressToMovie(record: WatchProgressRecord): any {
  const duration = record.duration_seconds > 0 ? record.duration_seconds : 7200
  const progressSec = record.progress_seconds >= 0 ? record.progress_seconds : 0
  const pct = duration > 0 ? Math.min(100, Math.round((progressSec / duration) * 100)) : 0
  const completed = Boolean(record.completed || pct >= 95 || (duration > 0 && progressSec >= 0.95 * duration))
  const normCid = normalizeContentId(record.content_id, record.movie?.tmdbId)

  return {
    ...(record.movie ?? { id: normCid }),
    progress: pct,
    progressSeconds: progressSec,
    durationSeconds: duration,
    streamSeason: record.season_number ?? undefined,
    streamEpisode: record.episode_number ?? undefined,
    completed,
  }
}

export function recordsToWatchHistoryMap(records: WatchProgressRecord[]): WatchHistoryMap {
  const map: WatchHistoryMap = {}
  for (const rec of records) {
    if (!rec || !rec.content_id) continue
    const duration = rec.duration_seconds > 0 ? rec.duration_seconds : 7200
    const progressSec = rec.progress_seconds >= 0 ? rec.progress_seconds : 0
    const pct = duration > 0 ? Math.min(100, Math.round((progressSec / duration) * 100)) : 0
    const completed = Boolean(rec.completed || pct >= 95 || (duration > 0 && progressSec >= 0.95 * duration))
    const updatedAtMs = new Date(rec.updated_at || Date.now()).getTime()
    const normCid = normalizeContentId(rec.content_id, rec.movie?.tmdbId)
    const entryKey = buildWatchHistoryEntryKey(
      normCid,
      rec.season_number,
      rec.episode_number,
      rec.movie?.tmdbId,
    )

    map[entryKey] = {
      movie: watchProgressToMovie(rec),
      progress: pct,
      progressSeconds: progressSec,
      durationSeconds: duration,
      seasonNumber: rec.season_number,
      episodeNumber: rec.episode_number,
      completed,
      updatedAt: updatedAtMs,
      recordId: rec.id,
      userId: normalizeAccountEmail(rec.user_id),
    }
  }
  return map
}

/**
 * Replaces the client cache cleanly with the server's authoritative active list.
 */
export function replaceWithServerHistory(
  serverHistory: WatchHistoryMap | WatchProgressRecord[],
): WatchHistoryMap {
  return Array.isArray(serverHistory)
    ? recordsToWatchHistoryMap(serverHistory)
    : { ...serverHistory }
}

export const getOfflineQueue = readOfflineQueue
export const addToOfflineQueue = enqueueOfflineProgress
export const flushOfflineQueue = flushOfflineProgressQueue

/**
 * Resolve conflict between local history and server history.
 * Newer timestamp wins; stale local updates cannot overwrite newer server progress.
 */
export function mergeWithServerHistory(
  localHistory: WatchHistoryMap,
  serverHistory: WatchHistoryMap | WatchProgressRecord[],
  removedMap?: Record<string, number>,
): WatchHistoryMap {
  const serverMap: WatchHistoryMap = Array.isArray(serverHistory)
    ? recordsToWatchHistoryMap(serverHistory)
    : serverHistory
  const merged: WatchHistoryMap = { ...localHistory }

  const isRemoved = (key: string, item: WatchHistoryItem) => {
    if (!removedMap || Object.keys(removedMap).length === 0) return false
    const itemTime = item.updatedAt || 0
    const check = (id?: string | number | null) => {
      if (!id) return false
      const s = String(id).trim()
      const rem = removedMap[s]
      return typeof rem === 'number' && (itemTime === 0 || rem >= itemTime)
    }
    if (check(key) || check(key.replace(/^(movie|tv)-/, ''))) return true
    const m = item.movie
    if (m) {
      if (check(m.id) || (m.id && check(String(m.id).replace(/^(movie|tv)-/, '')))) return true
      if (m.tmdbId && (check(m.tmdbId) || check(`movie-${m.tmdbId}`) || check(`tv-${m.tmdbId}`))) return true
      if (m.title && check(`title:${String(m.title).trim().toLowerCase()}`)) return true
    }
    return false
  }

  for (const [key, serverItem] of Object.entries(serverMap)) {
    if (!serverItem) continue
    if (isRemoved(key, serverItem)) continue
    const localItem = merged[key]

    if (!localItem) {
      // Local has no entry, use server
      merged[key] = serverItem
      continue
    }

    const serverTime = serverItem.updatedAt || 0
    const localTime = localItem.updatedAt || 0

    // Authoritative resolution:
    // If server timestamp is greater or equal to local timestamp, server progress wins.
    // Stale local data never overwrites newer server progress.
    if (serverTime >= localTime) {
      merged[key] = {
        ...serverItem,
        movie: {
          ...(localItem.movie ?? {}),
          ...(serverItem.movie ?? {}),
          progress: serverItem.progress,
          progressSeconds: serverItem.progressSeconds,
          durationSeconds: serverItem.durationSeconds,
        },
      }
    }
  }

  return merged
}

export async function deleteRemoteMovieProgress(
  emailOrKey: string,
  movieId: string,
  extra?: { tmdbId?: number | string; imdbId?: string; tmdbType?: string },
  profileName?: string,
  seasonNumber?: number | null,
  episodeNumber?: number | null,
): Promise<boolean> {
  const userEmail = normalizeAccountEmail(
    emailOrKey.includes('::') ? emailOrKey.split('::')[0] : emailOrKey,
  )
  if (!userEmail || userEmail === 'guest@apple-tv.com') {
    return true
  }
  const prof = normalizeProfileName(
    profileName || (emailOrKey.includes('::') ? emailOrKey.split('::')[1] : ''),
  )
  const normCid = normalizeContentId(movieId, extra?.tmdbId)
  const hasEpisode =
    seasonNumber != null &&
    episodeNumber != null &&
    Number.isFinite(Number(seasonNumber)) &&
    Number.isFinite(Number(episodeNumber))
  progressMemoryCache.clear()

  // Purge any matching queued offline writes (for a specific episode if given, or all episodes of the show)
  try {
    const targetIds = new Set<string>([
      String(movieId).trim(),
      normCid,
      String(movieId).trim().replace(/^(?:movie|tv)-/i, ''),
    ])
    if (extra?.tmdbId != null) {
      const t = String(extra.tmdbId).trim()
      targetIds.add(t)
      targetIds.add(`movie-${t}`)
      targetIds.add(`tv-${t}`)
    }
    if (extra?.imdbId) {
      targetIds.add(String(extra.imdbId).trim())
    }
    const queue = readOfflineQueue()
    if (queue.length > 0) {
      const filteredQueue = queue.filter((q) => {
        const qUser = normalizeAccountEmail(q.user_id)
        const qProf = normalizeProfileName(q.profile_name)
        if (qUser !== userEmail) return true
        if (qProf !== prof) return true
        const qCid = normalizeContentId(q.content_id, q.movie?.tmdbId)
        if (!targetIds.has(qCid) && !targetIds.has(String(q.content_id || '').trim())) {
          return true
        }
        if (hasEpisode) {
          return (
            q.season_number !== Number(seasonNumber) ||
            q.episode_number !== Number(episodeNumber)
          )
        }
        return false
      })
      if (filteredQueue.length !== queue.length) {
        writeOfflineQueue(filteredQueue)
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const payload: Record<string, any> = {
      user_id: userEmail,
      profile: prof,
      content_id: normCid,
      content_type: normalizeContentType(extra?.tmdbType),
    }
    if (extra?.tmdbId != null) payload.tmdbId = extra.tmdbId
    if (extra?.imdbId) payload.imdbId = extra.imdbId
    if (hasEpisode) {
      payload.season_number = Number(seasonNumber)
      payload.episode_number = Number(episodeNumber)
    }
    const response = await fetch('/api/watch-history', {
      method: 'DELETE',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    })
    return response.ok
  } catch {
    return false
  }
}

