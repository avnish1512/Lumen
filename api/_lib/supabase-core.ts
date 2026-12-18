import {
  buildWatchHistoryEntryKey,
  normalizeAccountEmail,
  normalizeContentId,
  normalizeContentType,
  normalizeOptionalProfileName,
  normalizeProfileName,
} from './watch-history-shared.js'

export type StoredProfile = {
  name: string
  avatarColor: string
  starredServer?: string
  disabledServers?: string[]
  serverNames?: Record<string, string>
}

export type SupabaseConfig = {
  url: string
  serviceKey: string
}

export function supabaseConfigFromEnv(
  env: Record<string, string | undefined>,
): SupabaseConfig | null {
  const url = env.SUPABASE_URL
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    return null
  }

  return { url: url.replace(/\/$/, ''), serviceKey }
}

function restHeaders(config: SupabaseConfig) {
  return {
    apikey: config.serviceKey,
    Authorization: `Bearer ${config.serviceKey}`,
    'Content-Type': 'application/json',
  }
}

export async function fetchAccountProfiles(
  config: SupabaseConfig,
  email: string,
): Promise<StoredProfile[] | null> {
  const url = `${config.url}/rest/v1/account_profiles?email=eq.${encodeURIComponent(
    email,
  )}&select=profiles`

  const response = await fetch(url, { headers: restHeaders(config) })

  if (!response.ok) {
    throw new Error(`Supabase read failed (${response.status}).`)
  }

  const rows = (await response.json()) as Array<{ profiles?: StoredProfile[] }>
  if (!rows.length) {
    return null
  }

  return Array.isArray(rows[0].profiles) ? rows[0].profiles : []
}

export async function saveAccountProfiles(
  config: SupabaseConfig,
  email: string,
  profiles: StoredProfile[],
): Promise<void> {
  // Upsert on the email primary key.
  const url = `${config.url}/rest/v1/account_profiles?on_conflict=email`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      ...restHeaders(config),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([
      { email, profiles, updated_at: new Date().toISOString() },
    ]),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Supabase write failed (${response.status}). ${detail}`.trim())
  }
}

// Cross-device "Continue Watching" sync. Keyed by authenticated user account ID.
//
// Expected table (run once in the Supabase SQL editor):
//
//   create table if not exists account_watch_history (
//     key              text primary key, -- user_id::profile_name::content_id(::s#e#)
//     id               text,
//     user_id          text not null,
//     profile_name     text not null default 'default',
//     content_id       text not null,
//     content_type     text not null default 'movie',
//     season_number    integer,
//     episode_number   integer,
//     progress_seconds numeric not null default 0,
//     duration_seconds numeric not null default 0,
//     completed        boolean not null default false,
//     data             jsonb not null default '{}'::jsonb,
//     updated_at       timestamptz not null default now()
//   );
//   alter table account_watch_history enable row level security;
//
//   -- Row Level Security (RLS) policies:
//   -- Authenticated users may select/insert/update only their own rows:
//   -- create policy "Users can view own watch progress" on account_watch_history
//   --   for select using (auth.uid()::text = user_id or auth.jwt()->>'email' = user_id);
//   -- create policy "Users can update own watch progress" on account_watch_history
//   --   for all using (auth.uid()::text = user_id or auth.jwt()->>'email' = user_id);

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
  deleted_at?: string | null
  movie?: Record<string, unknown>
}

export {
  normalizeAccountEmail,
  normalizeOptionalProfileName,
  normalizeProfileName,
  normalizeContentId,
  normalizeContentType,
  buildWatchHistoryEntryKey,
}

/**
 * Server-only canonical DB key builder:
 *   - Movie / show-level: `{email}::{profile}::{content_id}`
 *   - Episode:            `{email}::{profile}::{content_id}::s{S}e{E}`
 * Strips `^(movie|tv)-` so `movie-550` and `550` map to the same row.
 */
export function buildWatchRecordKey(
  userId: string,
  contentId: string,
  seasonNumber?: number | null,
  episodeNumber?: number | null,
  profileName?: string | null,
): string {
  const normUser = normalizeAccountEmail(userId)
  const normContent = normalizeContentId(contentId)
  const normProfile = normalizeProfileName(profileName)
  const prefix = `${normUser}::${normProfile}`
  if (seasonNumber != null && episodeNumber != null) {
    return `${prefix}::${normContent}::s${seasonNumber}e${episodeNumber}`
  }
  return `${prefix}::${normContent}`
}

export async function fetchWatchHistory(
  config: SupabaseConfig,
  key: string,
): Promise<Record<string, unknown> | null> {
  const url = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(
    key,
  )}&deleted_at=is.null&select=data`

  let response = await fetch(url, { headers: restHeaders(config) })
  if (response.status === 400) {
    const legacyUrl = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(
      key,
    )}&select=data`
    response = await fetch(legacyUrl, { headers: restHeaders(config) })
  }
  if (!response.ok) {
    throw new Error(`Supabase watch-history read failed (${response.status}).`)
  }

  const rows = (await response.json()) as Array<{ data?: Record<string, unknown> }>
  if (!rows.length) {
    return null
  }
  return rows[0].data && typeof rows[0].data === 'object' ? rows[0].data : {}
}

/**
 * Fetch active watch progress records for an authenticated account + profile.
 * Excludes tombstoned rows (`deleted_at IS NOT NULL`), normalizes IDs (`^(movie|tv)-`),
 * keeps distinct episodes separate (`1399::s1e2` vs `1399::s1e3`), and merges any
 * still-unmigrated legacy composite maps in memory on read without ever writing
 * new composite rows.
 */
export async function fetchUserWatchProgress(
  config: SupabaseConfig,
  userId: string,
  profileName?: string | null,
): Promise<{ records: WatchProgressRecord[]; history: Record<string, unknown> }> {
  const normUser = normalizeAccountEmail(userId)
  const normProfile = normalizeProfileName(profileName)
  const orClause =
    `or=(key.ilike.${encodeURIComponent(`${normUser}::${normProfile}`)},key.ilike.${encodeURIComponent(
      `${normUser}::${normProfile}::*`,
    )},and(account_email.ilike.${encodeURIComponent(normUser)},profile_name.ilike.${encodeURIComponent(
      normProfile,
    )}))`

  const activeUrl = `${config.url}/rest/v1/account_watch_history?${orClause}&deleted_at=is.null&select=key,account_email,profile_name,content_id,content_type,season_number,episode_number,progress_seconds,duration_seconds,completed,data,updated_at,deleted_at&order=updated_at.desc`

  let response = await fetch(activeUrl, { headers: restHeaders(config) })
  // Rollout compatibility: if SQL migration hasn't added `deleted_at` or structured
  // columns yet (`400` / PostgreSQL 42703), fall back cleanly to (key, data, updated_at).
  if (response.status === 400) {
    const legacyUrl = `${config.url}/rest/v1/account_watch_history?${orClause}&select=key,data,updated_at&order=updated_at.desc`
    response = await fetch(legacyUrl, { headers: restHeaders(config) })
  }
  if (!response.ok) {
    throw new Error(`Supabase watch progress read failed (${response.status}).`)
  }

  const rows = (await response.json()) as Array<{
    key: string
    account_email?: string
    profile_name?: string
    content_id?: string
    content_type?: string
    season_number?: number | null
    episode_number?: number | null
    progress_seconds?: number
    duration_seconds?: number
    completed?: boolean
    deleted_at?: string | null
    data?: Record<string, unknown>
    updated_at?: string
  }>

  const records: WatchProgressRecord[] = []
  const historyMap: Record<string, unknown> = {}

  const normText = (v: unknown) =>
    String(v ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const extractMeta = (
    movieObj: Record<string, unknown> | undefined,
    contentId: string,
    seasonNumber: number | null,
    episodeNumber: number | null,
  ) => {
    const m = movieObj ?? {}
    const id = String(m.id ?? contentId).trim()
    const strippedId = normalizeContentId(contentId || id)
    const tmdbId =
      m.tmdbId != null && String(m.tmdbId).trim()
        ? String(m.tmdbId).trim()
        : /^\d+$/.test(strippedId)
          ? strippedId
          : ''
    const imdbId =
      m.imdbId != null && String(m.imdbId).trim()
        ? String(m.imdbId).trim()
        : id.startsWith('tt')
          ? id
          : ''
    const isTv = m.tmdbType === 'tv' || m.type === 'series' || m.type === 'Series'
    const isAdult = Boolean(
      m.isHentaiOcean ||
        m.isPhub ||
        m.isPhub1 ||
        m.isPhub2 ||
        m.isPhub3 ||
        m.isPhub4 ||
        m.isJav ||
        m.isAdultEmbed ||
        id.startsWith('phub') ||
        id.startsWith('jav-') ||
        id.startsWith('hentai') ||
        id.startsWith('adultembed-'),
    )
    const title = normText(m.title)
    const year = String(m.year ?? '').trim()
    return {
      id,
      strippedId,
      tmdbId,
      imdbId,
      isTv,
      isAdult,
      title,
      year,
      seasonNumber: seasonNumber ?? null,
      episodeNumber: episodeNumber ?? null,
    }
  }
  const sameContentAndEpisode = (
    a: ReturnType<typeof extractMeta>,
    b: ReturnType<typeof extractMeta>,
  ) => {
    if (a.isAdult !== b.isAdult) return false
    if (a.seasonNumber !== b.seasonNumber || a.episodeNumber !== b.episodeNumber) {
      return false
    }
    if (a.strippedId && b.strippedId && a.strippedId === b.strippedId && a.isTv === b.isTv) {
      return true
    }
    if (a.tmdbId && b.tmdbId && a.tmdbId === b.tmdbId && a.isTv === b.isTv) {
      return true
    }
    if (a.imdbId && b.imdbId && a.imdbId === b.imdbId) return true
    if (
      a.title &&
      b.title &&
      a.title === b.title &&
      a.isTv === b.isTv &&
      (!a.year || !b.year || a.year === b.year)
    ) {
      return true
    }
    return false
  }
  const findMatchingEntryKey = (
    candidateMovie: Record<string, unknown> | undefined,
    candidateId: string,
    seasonNumber: number | null,
    episodeNumber: number | null,
  ): string | null => {
    const directKey = buildWatchHistoryEntryKey(candidateId, seasonNumber, episodeNumber)
    if (historyMap[directKey]) return directKey
    const candMeta = extractMeta(candidateMovie, candidateId, seasonNumber, episodeNumber)
    for (const [existingKey, existingItem] of Object.entries(historyMap)) {
      const existingObj = existingItem as Record<string, any> | undefined
      const existingMovie = (existingObj?.movie ?? existingObj) as Record<string, unknown> | undefined
      const existingMeta = extractMeta(
        existingMovie,
        String(existingObj?.movie?.id ?? existingKey.split('::')[0]),
        existingObj?.seasonNumber ?? null,
        existingObj?.episodeNumber ?? null,
      )
      if (sameContentAndEpisode(existingMeta, candMeta)) {
        return existingKey
      }
    }
    return null
  }

  for (const row of rows) {
    if (row.deleted_at) continue
    const data = row.data
    if (!data || typeof data !== 'object') continue

    // Strict profile isolation
    const rowKeyParts = String(row.key || '').toLowerCase().split('::')
    const keyUser = (row.account_email || rowKeyParts[0] || '').trim().toLowerCase()
    if (keyUser && keyUser !== normUser) {
      continue
    }
    const keyProfile =
      rowKeyParts.length >= 2 && rowKeyParts[1] !== 'continue_watching' ? rowKeyParts[1] : ''
    const colProfile = typeof row.profile_name === 'string' ? row.profile_name.trim().toLowerCase() : ''
    const dataProfile =
      typeof data.profile_name === 'string' ? data.profile_name.trim().toLowerCase() : ''
    const effectiveRowProfile =
      colProfile && colProfile !== 'default'
        ? colProfile
        : dataProfile || keyProfile || colProfile || 'default'

    if (effectiveRowProfile !== normProfile) {
      continue
    }

    // Case 1: Itemized progress row
    const rawCid =
      (typeof row.content_id === 'string' && row.content_id && row.content_id !== '__composite__'
        ? row.content_id
        : undefined) ??
      (typeof data.content_id === 'string' ? data.content_id : undefined)

    if (rawCid && (typeof data.user_id === 'string' || row.account_email)) {
      const movieObj = (data.movie && typeof data.movie === 'object' ? data.movie : {}) as Record<
        string,
        unknown
      >
      const contentId = normalizeContentId(rawCid)
      if (!contentId || contentId === '__composite__') continue
      const seasonNumber =
        typeof row.season_number === 'number'
          ? row.season_number
          : typeof data.season_number === 'number'
            ? data.season_number
            : typeof movieObj.streamSeason === 'number'
              ? movieObj.streamSeason
              : null
      const episodeNumber =
        typeof row.episode_number === 'number'
          ? row.episode_number
          : typeof data.episode_number === 'number'
            ? data.episode_number
            : typeof movieObj.streamEpisode === 'number'
              ? movieObj.streamEpisode
              : null
      const durationSec =
        typeof row.duration_seconds === 'number' && row.duration_seconds > 0
          ? row.duration_seconds
          : typeof data.duration_seconds === 'number' && data.duration_seconds > 0
            ? data.duration_seconds
            : 7200
      const progressSec =
        typeof row.progress_seconds === 'number'
          ? row.progress_seconds
          : typeof data.progress_seconds === 'number'
            ? data.progress_seconds
            : 0
      const completed = Boolean(row.completed ?? data.completed ?? (durationSec > 0 && progressSec >= 0.95 * durationSec))
      const updatedAtIso = String(data.updated_at || row.updated_at || new Date().toISOString())
      const updatedAtMs = new Date(updatedAtIso).getTime()
      const progressPercent =
        durationSec > 0 ? Math.min(100, Math.round((progressSec / durationSec) * 100)) : 0

      const normalizedRec: WatchProgressRecord = {
        id: buildWatchRecordKey(normUser, contentId, seasonNumber, episodeNumber, normProfile),
        user_id: normUser,
        profile_name: normProfile,
        content_id: contentId,
        content_type: normalizeContentType(
          String(row.content_type || data.content_type || ''),
          movieObj as { tmdbType?: string; type?: string },
        ),
        season_number: seasonNumber,
        episode_number: episodeNumber,
        progress_seconds: progressSec,
        duration_seconds: durationSec,
        updated_at: updatedAtIso,
        completed,
        movie: {
          ...movieObj,
          id: movieObj.id ?? contentId,
        },
      }

      const entryKey = buildWatchHistoryEntryKey(contentId, seasonNumber, episodeNumber)
      const matchedKey = findMatchingEntryKey(
        normalizedRec.movie,
        contentId,
        seasonNumber,
        episodeNumber,
      )
      const existingEntry = matchedKey ? (historyMap[matchedKey] as Record<string, any>) : undefined

      if (
        !existingEntry ||
        updatedAtMs > (existingEntry.updatedAt ?? 0) ||
        (updatedAtMs === (existingEntry.updatedAt ?? 0) &&
          progressSec > (existingEntry.progressSeconds ?? 0))
      ) {
        if (matchedKey) {
          delete historyMap[matchedKey]
          const prevRecIdx = records.findIndex(
            (r) =>
              buildWatchHistoryEntryKey(r.content_id, r.season_number, r.episode_number) ===
              matchedKey,
          )
          if (prevRecIdx !== -1) records.splice(prevRecIdx, 1)
        }
        records.push(normalizedRec)
        historyMap[entryKey] = {
          movie: {
            ...(normalizedRec.movie ?? { id: contentId }),
            progress: progressPercent,
            progressSeconds: progressSec,
            durationSeconds: durationSec,
            ...(seasonNumber != null ? { streamSeason: seasonNumber } : {}),
            ...(episodeNumber != null ? { streamEpisode: episodeNumber } : {}),
            completed,
          },
          progress: progressPercent,
          progressSeconds: progressSec,
          durationSeconds: durationSec,
          seasonNumber,
          episodeNumber,
          completed,
          updatedAt: updatedAtMs,
          recordId: normalizedRec.id,
          userId: normUser,
        }
      }
      continue
    }

    // Case 2: Unmigrated legacy composite dictionary of items (read-only compatibility)
    for (const [keyId, item] of Object.entries(data)) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      const movie = (obj.movie && typeof obj.movie === 'object' ? obj.movie : obj) as Record<
        string,
        unknown
      >
      const progress = typeof obj.progress === 'number' ? obj.progress : 0
      const updatedAtMs = typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now()
      const contentId = normalizeContentId(String(movie.tmdbId ?? movie.id ?? keyId))
      if (!contentId || contentId === '__composite__') continue
      const season = typeof movie.streamSeason === 'number' ? movie.streamSeason : null
      const episode = typeof movie.streamEpisode === 'number' ? movie.streamEpisode : null
      const durationSec = typeof obj.durationSeconds === 'number' ? obj.durationSeconds : 7200
      const progressSec =
        typeof obj.progressSeconds === 'number'
          ? obj.progressSeconds
          : Math.round((progress / 100) * durationSec)

      const rec: WatchProgressRecord = {
        id: buildWatchRecordKey(normUser, contentId, season, episode, normProfile),
        user_id: normUser,
        profile_name: normProfile,
        content_id: contentId,
        content_type: normalizeContentType(
          undefined,
          movie as { tmdbType?: string; type?: string },
        ),
        season_number: season,
        episode_number: episode,
        progress_seconds: progressSec,
        duration_seconds: durationSec,
        updated_at: new Date(updatedAtMs).toISOString(),
        completed: Boolean(obj.completed || progress >= 95),
        movie,
      }

      const entryKey = buildWatchHistoryEntryKey(contentId, season, episode)
      const matchedKey = findMatchingEntryKey(movie, contentId, season, episode)
      const existingEntry = matchedKey ? (historyMap[matchedKey] as Record<string, any>) : undefined
      if (!existingEntry || updatedAtMs > (existingEntry.updatedAt ?? 0)) {
        if (matchedKey) {
          delete historyMap[matchedKey]
          const prevRecIdx = records.findIndex(
            (r) =>
              buildWatchHistoryEntryKey(r.content_id, r.season_number, r.episode_number) ===
              matchedKey,
          )
          if (prevRecIdx !== -1) records.splice(prevRecIdx, 1)
        }
        records.push(rec)
        historyMap[entryKey] = {
          ...obj,
          movie: {
            ...movie,
            progress,
            progressSeconds: progressSec,
            durationSeconds: durationSec,
            ...(season != null ? { streamSeason: season } : {}),
            ...(episode != null ? { streamEpisode: episode } : {}),
            completed: rec.completed,
          },
          progress,
          progressSeconds: progressSec,
          durationSeconds: durationSec,
          seasonNumber: season,
          episodeNumber: episode,
          completed: rec.completed,
          updatedAt: updatedAtMs,
          recordId: rec.id,
          userId: normUser,
        }
      }
    }
  }

  return { records, history: historyMap }
}

function isMissingMigratedRpcOrColumn(status: number, bodyText: string): boolean {
  return (
    status === 404 ||
    (status === 400 && (bodyText.includes('PGRST202') || bodyText.includes('42703') || bodyText.includes('does not exist')))
  )
}

/**
 * Saves or updates a user's watch progress atomically via `upsert_profile_watch_progress`
 * with tombstone & `p_revive` enforcement:
 *   - Background / offline progress (`revive !== true`) NEVER changes a tombstoned row.
 *   - Explicit UI playback start (`revive === true`) clears `deleted_at`.
 */
export async function saveUserWatchRecord(
  config: SupabaseConfig,
  userId: string,
  record: WatchProgressRecord,
  profileName?: string | null,
): Promise<{ ok: boolean; conflictSkipped?: boolean; tombstoneSkipped?: boolean }> {
  const normUser = normalizeAccountEmail(userId)
  const normProfile = normalizeProfileName(record.profile_name || profileName)
  const normContentId = normalizeContentId(
    record.content_id,
    (record.movie as any)?.tmdbId,
  )
  if (!normUser || !normContentId) {
    return { ok: false }
  }

  const contentType = normalizeContentType(
    record.content_type,
    record.movie as { tmdbType?: string; type?: string },
  )
  const seasonNumber = record.season_number ?? null
  const episodeNumber = record.episode_number ?? null
  const revive = Boolean(record.revive)
  const key = buildWatchRecordKey(
    normUser,
    normContentId,
    seasonNumber,
    episodeNumber,
    normProfile,
  )
  const incomingDate = new Date(record.updated_at || Date.now()).getTime()
  const nowIso = new Date().toISOString()
  const payloadRecord: WatchProgressRecord = {
    ...record,
    id: key,
    user_id: normUser,
    profile_name: normProfile,
    content_id: normContentId,
    content_type: contentType,
    season_number: seasonNumber,
    episode_number: episodeNumber,
    updated_at: new Date(incomingDate).toISOString(),
  }

  // Primary path: atomic Postgres RPC enforcing deleted_at + p_revive + canonical key
  try {
    const rpcUrl = `${config.url}/rest/v1/rpc/upsert_profile_watch_progress`
    const rpcResponse = await fetch(rpcUrl, {
      method: 'POST',
      headers: restHeaders(config),
      body: JSON.stringify({
        p_account_email: normUser,
        p_profile_name: normProfile,
        p_content_id: normContentId,
        p_content_type: contentType,
        p_season_number: seasonNumber,
        p_episode_number: episodeNumber,
        p_progress_seconds: record.progress_seconds ?? 0,
        p_duration_seconds: record.duration_seconds ?? 0,
        p_completed: Boolean(record.completed),
        p_data: payloadRecord,
        p_revive: revive,
      }),
    })

    if (rpcResponse.ok) {
      const rpcRow = (await rpcResponse.json().catch(() => null)) as
        | { deleted_at?: string | null }
        | null
      if (rpcRow && rpcRow.deleted_at && !revive) {
        return { ok: true, tombstoneSkipped: true }
      }
      return { ok: true }
    }

    const detail = await rpcResponse.text().catch(() => '')
    if (!isMissingMigratedRpcOrColumn(rpcResponse.status, detail)) {
      throw new Error(`Supabase watch progress write failed (${rpcResponse.status}). ${detail}`.trim())
    }
  } catch (err) {
    // Re-throw real failures; fall through ONLY if migrated RPC signature does not exist yet
    if (err instanceof Error && err.message.startsWith('Supabase watch progress write failed')) {
      throw err
    }
  }

  // Table REST fallback (before SQL migration is applied or in mocked table tests)
  let supportsDeletedAt = true
  try {
    const existingUrl = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(
      key,
    )}&select=data,updated_at,deleted_at`
    let res = await fetch(existingUrl, { headers: restHeaders(config) })
    if (res.status === 400) {
      supportsDeletedAt = false
      const legacyExistingUrl = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(
        key,
      )}&select=data,updated_at`
      res = await fetch(legacyExistingUrl, { headers: restHeaders(config) })
    }
    if (res.ok) {
      const rows = (await res.json()) as Array<{
        data?: Record<string, unknown>
        updated_at?: string
        deleted_at?: string | null
      }>
      if (rows.length > 0) {
        const existingRow = rows[0]
        if (existingRow.deleted_at && !revive) {
          return { ok: true, tombstoneSkipped: true }
        }
        if (existingRow.data && !revive) {
          const existingData = existingRow.data
          const existingTimestamp = existingData.updated_at
            ? new Date(String(existingData.updated_at)).getTime()
            : existingRow.updated_at
              ? new Date(existingRow.updated_at).getTime()
              : 0

          if (existingTimestamp > incomingDate) {
            return { ok: true, conflictSkipped: true }
          }
        }
      }
    }
  } catch {
    // Proceed to save on lookup failure
  }

  const url = `${config.url}/rest/v1/account_watch_history?on_conflict=key`
  const structuredRow: Record<string, unknown> = {
    key,
    account_email: normUser,
    profile_name: normProfile,
    content_id: normContentId,
    content_type: contentType,
    season_number: seasonNumber,
    episode_number: episodeNumber,
    progress_seconds: record.progress_seconds ?? 0,
    duration_seconds: record.duration_seconds ?? 0,
    completed: Boolean(record.completed),
    data: payloadRecord,
    updated_at: revive ? nowIso : payloadRecord.updated_at,
  }
  if (supportsDeletedAt) {
    structuredRow.deleted_at = null
  }

  let response = await fetch(url, {
    method: 'POST',
    headers: {
      ...restHeaders(config),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([structuredRow]),
  })

  if (response.status === 400 && supportsDeletedAt) {
    delete structuredRow.deleted_at
    response = await fetch(url, {
      method: 'POST',
      headers: {
        ...restHeaders(config),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([structuredRow]),
    })
  }

  if (response.status === 400) {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        ...restHeaders(config),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([
        {
          key,
          data: payloadRecord,
          updated_at: payloadRecord.updated_at,
        },
      ]),
    })
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Supabase watch progress write failed (${response.status}). ${detail}`.trim())
  }

  return { ok: true }
}

/**
 * Batch save multiple progress records (offline queue flush).
 * Forces `revive: false` on every record so offline queues NEVER resurrect
 * titles deleted from another device while offline.
 */
export async function batchSaveUserWatchRecords(
  config: SupabaseConfig,
  userId: string,
  records: WatchProgressRecord[],
  profileName?: string | null,
): Promise<{ ok: boolean; savedCount: number }> {
  let savedCount = 0
  let lastError: unknown = null
  for (const record of records) {
    try {
      const res = await saveUserWatchRecord(
        config,
        userId,
        { ...record, revive: false },
        profileName,
      )
      if (res.ok) savedCount++
    } catch (err) {
      lastError = err
    }
  }
  if (records.length > 0 && savedCount === 0 && lastError) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Supabase batch watch progress write failed.')
  }
  return { ok: true, savedCount }
}

/**
 * Soft-deletes (tombstones) watch progress for a show/movie or a specific
 * TV episode via `delete_profile_watch_item`:
 *   - When both `seasonNumber` and `episodeNumber` are supplied: deletes only that episode.
 *   - Otherwise: tombstones all rows for that title/show under the profile.
 */
export async function deleteUserWatchRecord(
  config: SupabaseConfig,
  userId: string,
  contentId: string,
  extraIds: Array<string | number> = [],
  profileName?: string | null,
  seasonNumber?: number | null,
  episodeNumber?: number | null,
): Promise<{ ok: boolean }> {
  const normUser = normalizeAccountEmail(userId)
  const normProfile = normalizeProfileName(profileName)
  const normCid = normalizeContentId(contentId)
  if (!normUser || !normCid) return { ok: false }

  const idsToDelete = new Set<string>()
  const addVariants = (raw: string | number) => {
    const s = String(raw).trim()
    if (!s) return
    const stripped = normalizeContentId(s)
    idsToDelete.add(s)
    idsToDelete.add(stripped)
    if (/^\d+$/.test(stripped)) {
      idsToDelete.add(`movie-${stripped}`)
      idsToDelete.add(`tv-${stripped}`)
    }
  }
  addVariants(contentId)
  for (const extra of extraIds) {
    if (extra != null && String(extra).trim()) {
      addVariants(extra)
    }
  }

  const hasEpisode =
    seasonNumber != null &&
    episodeNumber != null &&
    Number.isFinite(Number(seasonNumber)) &&
    Number.isFinite(Number(episodeNumber))

  // Primary path: atomic SQL tombstone RPC
  try {
    const rpcUrl = `${config.url}/rest/v1/rpc/delete_profile_watch_item`
    const rpcRes = await fetch(rpcUrl, {
      method: 'POST',
      headers: restHeaders(config),
      body: JSON.stringify({
        p_account_email: normUser,
        p_profile_name: normProfile,
        p_content_id: normCid,
        p_extra_ids: Array.from(idsToDelete),
        p_season_number: hasEpisode ? Number(seasonNumber) : null,
        p_episode_number: hasEpisode ? Number(episodeNumber) : null,
      }),
    })
    if (rpcRes.ok) {
      return { ok: true }
    }
    const detail = await rpcRes.text().catch(() => '')
    if (!isMissingMigratedRpcOrColumn(rpcRes.status, detail)) {
      throw new Error(`Supabase watch delete failed (${rpcRes.status}). ${detail}`.trim())
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Supabase watch delete failed')) {
      throw err
    }
  }

  // Fallback path (pre-migration DB or table-mocked unit tests)
  const nowIso = new Date().toISOString()
  const userPrefix = `${normUser}::${normProfile}`
  for (const id of idsToDelete) {
    if (!id) continue
    const keyFilter = hasEpisode
      ? `key=eq.${encodeURIComponent(`${userPrefix}::${id}::s${Number(seasonNumber)}e${Number(episodeNumber)}`)}`
      : `key=like.${encodeURIComponent(`${userPrefix}::${id}`)}*`

    const tombstoneUrl = `${config.url}/rest/v1/account_watch_history?${keyFilter}`
    try {
      const patchRes = await fetch(tombstoneUrl, {
        method: 'PATCH',
        headers: {
          ...restHeaders(config),
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ deleted_at: nowIso, updated_at: nowIso }),
      })

      if (patchRes.status === 400) {
        await fetch(tombstoneUrl, {
          method: 'DELETE',
          headers: restHeaders(config),
        })
      }

      const structuredFilter = hasEpisode
        ? `account_email=eq.${encodeURIComponent(normUser)}&profile_name=eq.${encodeURIComponent(
            normProfile,
          )}&content_id=eq.${encodeURIComponent(id)}&season_number=eq.${Number(
            seasonNumber,
          )}&episode_number=eq.${Number(episodeNumber)}`
        : `account_email=eq.${encodeURIComponent(normUser)}&profile_name=eq.${encodeURIComponent(
            normProfile,
          )}&content_id=eq.${encodeURIComponent(id)}`
      const structuredUrl = `${config.url}/rest/v1/account_watch_history?${structuredFilter}`
      const sPatch = await fetch(structuredUrl, {
        method: 'PATCH',
        headers: {
          ...restHeaders(config),
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ deleted_at: nowIso, updated_at: nowIso }),
      }).catch(() => null)
      if (sPatch && sPatch.status === 400) {
        await fetch(structuredUrl, {
          method: 'DELETE',
          headers: restHeaders(config),
        }).catch(() => {})
      }
    } catch {
      // Best-effort
    }
  }

  return { ok: true }
}
