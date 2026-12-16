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
  id: string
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
  movie?: Record<string, unknown>
}

/**
 * Builds the unique constraint key for a user's movie or episode progress.
 * Guarantees exactly one record per movie or episode per user.
 */
export function buildWatchRecordKey(
  userId: string,
  contentId: string,
  seasonNumber?: number | null,
  episodeNumber?: number | null,
  profileName?: string | null,
): string {
  const normUser = userId.trim().toLowerCase()
  const normContent = contentId.trim()
  const normProfile = profileName?.trim().toLowerCase() || ''
  const prefix = normProfile ? `${normUser}::${normProfile}` : normUser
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
  )}&select=data`

  const response = await fetch(url, { headers: restHeaders(config) })
  if (!response.ok) {
    throw new Error(`Supabase watch-history read failed (${response.status}).`)
  }

  const rows = (await response.json()) as Array<{ data?: Record<string, unknown> }>
  if (!rows.length) {
    return null
  }
  return rows[0].data && typeof rows[0].data === 'object' ? rows[0].data : {}
}

export async function saveWatchHistory(
  config: SupabaseConfig,
  key: string,
  data: Record<string, unknown>,
): Promise<void> {
  // If history dictionary is empty, remove the row completely so zero trace stays in DB.
  if (!data || Object.keys(data).length === 0) {
    const deleteUrl = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(key)}`
    await fetch(deleteUrl, {
      method: 'DELETE',
      headers: restHeaders(config),
    }).catch(() => {})
    return
  }

  const keyParts = key.split('::')
  const accountEmail = (keyParts[0] || '').trim().toLowerCase()
  const profileName =
    keyParts.length >= 3 && keyParts[1] !== 'continue_watching'
      ? keyParts[1].trim().toLowerCase()
      : 'default'

  const url = `${config.url}/rest/v1/account_watch_history?on_conflict=key`
  const nowIso = new Date().toISOString()

  const structuredRow = {
    key,
    account_email: accountEmail,
    profile_name: profileName,
    content_id: '__composite__',
    data,
    updated_at: nowIso,
  }

  let response = await fetch(url, {
    method: 'POST',
    headers: {
      ...restHeaders(config),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([structuredRow]),
  })

  // Fallback for un-migrated tables that only have (key, data, updated_at)
  if (response.status === 400) {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        ...restHeaders(config),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([{ key, data, updated_at: nowIso }]),
    })
  }

  if (!response.ok) {
    throw new Error(`Supabase watch-history write failed (${response.status}).`)
  }
}

export async function updateMovieProgress(
  config: SupabaseConfig,
  key: string,
  movieId: string,
  movieData: Record<string, unknown>,
): Promise<void> {
  // Fast path: Atomic Postgres RPC (merges single movie into jsonb history)
  try {
    const url = `${config.url}/rest/v1/rpc/update_movie_progress`
    const response = await fetch(url, {
      method: 'POST',
      headers: restHeaders(config),
      body: JSON.stringify({
        p_key: key,
        p_movie_id: movieId,
        p_movie_data: movieData,
      }),
    })
    if (response.ok) {
      return
    }
  } catch {
    // Fallback below if RPC fails
  }

  // Fallback: Read full history, merge, and save
  const current = (await fetchWatchHistory(config, key)) ?? {}
  current[movieId] = movieData
  await saveWatchHistory(config, key, current)
}

/**
 * Fetch all watch progress records for an authenticated user.
 * Discovers both itemized per-movie/episode records and legacy composite rows.
 */
export async function fetchUserWatchProgress(
  config: SupabaseConfig,
  userId: string,
  profileName?: string | null,
): Promise<{ records: WatchProgressRecord[]; history: Record<string, unknown> }> {
  const normUser = userId.trim().toLowerCase()
  const normProfile = profileName?.trim().toLowerCase() || ''
  // Match all profile formats stored over time in a single PostgREST query:
  // 1) 2-segment profile composite row: `email::profile`
  // 2) 3+/4-segment itemized or `continue_watching` rows: `email::profile::*`
  // 3) Structured columns (`account_email`, `profile_name`), case-insensitively
  const orClause = normProfile
    ? `or=(key.ilike.${encodeURIComponent(`${normUser}::${normProfile}`)},key.ilike.${encodeURIComponent(
        `${normUser}::${normProfile}::*`,
      )},and(account_email.ilike.${encodeURIComponent(normUser)},profile_name.ilike.${encodeURIComponent(
        normProfile,
      )}))`
    : `or=(key.ilike.${encodeURIComponent(normUser)},key.ilike.${encodeURIComponent(
        `${normUser}::*`,
      )},account_email.ilike.${encodeURIComponent(normUser)})`
  const url = `${config.url}/rest/v1/account_watch_history?${orClause}&select=key,data,updated_at`

  const response = await fetch(url, { headers: restHeaders(config) })
  if (!response.ok) {
    throw new Error(`Supabase watch progress read failed (${response.status}).`)
  }

  const rows = (await response.json()) as Array<{
    key: string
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
  const stripPrefix = (id: unknown) => String(id ?? '').trim().replace(/^(movie|tv)-/, '')
  const extractMeta = (movieObj: Record<string, unknown> | undefined, contentId: string) => {
    const m = movieObj ?? {}
    const id = String(m.id ?? contentId).trim()
    const strippedId = stripPrefix(id || contentId)
    const tmdbId = m.tmdbId != null && String(m.tmdbId).trim() ? String(m.tmdbId).trim() : (/^\d+$/.test(strippedId) ? strippedId : '')
    const imdbId = m.imdbId != null && String(m.imdbId).trim() ? String(m.imdbId).trim() : (id.startsWith('tt') ? id : '')
    const isTv = m.tmdbType === 'tv' || m.type === 'series' || m.type === 'Series'
    const isAdult = Boolean(
      m.isHentaiOcean || m.isPhub || m.isPhub1 || m.isPhub2 || m.isPhub3 || m.isPhub4 ||
      m.isJav || m.isAdultEmbed || id.startsWith('phub') || id.startsWith('jav-') ||
      id.startsWith('hentai') || id.startsWith('adultembed-')
    )
    const title = normText(m.title)
    const year = String(m.year ?? '').trim()
    return { id, strippedId, tmdbId, imdbId, isTv, isAdult, title, year }
  }
  const sameContent = (
    a: { id: string; strippedId: string; tmdbId: string; imdbId: string; isTv: boolean; isAdult: boolean; title: string; year: string },
    b: { id: string; strippedId: string; tmdbId: string; imdbId: string; isTv: boolean; isAdult: boolean; title: string; year: string },
  ) => {
    if (a.isAdult !== b.isAdult) return false
    if (a.id && b.id && a.id === b.id) return true
    if (a.strippedId && b.strippedId && a.strippedId === b.strippedId && a.isTv === b.isTv) return true
    if (a.tmdbId && b.tmdbId && a.tmdbId === b.tmdbId && a.isTv === b.isTv) return true
    if (a.imdbId && b.imdbId && a.imdbId === b.imdbId) return true
    if (a.title && b.title && a.title === b.title && a.isTv === b.isTv && (!a.year || !b.year || a.year === b.year)) return true
    return false
  }
  const findMatchingContentId = (
    candidateMovie: Record<string, unknown> | undefined,
    candidateId: string,
  ): string | null => {
    if (historyMap[candidateId]) return candidateId
    const candMeta = extractMeta(candidateMovie, candidateId)
    for (const [existingKey, existingItem] of Object.entries(historyMap)) {
      const existingMovie = ((existingItem as any)?.movie ?? existingItem) as Record<string, unknown> | undefined
      if (sameContent(extractMeta(existingMovie, existingKey), candMeta)) {
        return existingKey
      }
    }
    return null
  }

  for (const row of rows) {
    const data = row.data
    if (!data || typeof data !== 'object') continue

    // Strict profile isolation: never allow rows belonging to another profile
    // into the requested profile's Continue Watching rail. Supports both:
    // - 3+/4-segment keys: email::profile::contentId(::s#e#)
    // - 2-segment composite keys: email::profile
    if (normProfile) {
      const rowKeyParts = String(row.key || '').toLowerCase().split('::')
      const keyUser = rowKeyParts[0] || ''
      if (keyUser && keyUser !== normUser) {
        continue
      }
      const keyProfile =
        rowKeyParts.length >= 2 && rowKeyParts[1] !== 'continue_watching' ? rowKeyParts[1] : ''
      const dataProfile =
        typeof data.profile_name === 'string' ? data.profile_name.trim().toLowerCase() : ''
      if (keyProfile && keyProfile !== normProfile) {
        continue
      }
      if (dataProfile && dataProfile !== normProfile) {
        continue
      }
      if (!keyProfile && !dataProfile) {
        continue
      }
    }

    // Case 1: Individual record
    if (typeof data.content_id === 'string' && typeof data.user_id === 'string') {
      const rec = data as unknown as WatchProgressRecord
      const contentId = rec.content_id
      const progressPercent =
        rec.duration_seconds > 0
          ? Math.min(100, Math.round((rec.progress_seconds / rec.duration_seconds) * 100))
          : 0
      const updatedAtMs = new Date(rec.updated_at || row.updated_at || Date.now()).getTime()
      const existingKey = findMatchingContentId(rec.movie, contentId)
      const existingEntry = existingKey ? (historyMap[existingKey] as Record<string, any> | undefined) : undefined

      if (!existingEntry || updatedAtMs > (existingEntry.updatedAt ?? 0) || (updatedAtMs === (existingEntry.updatedAt ?? 0) && rec.progress_seconds > (existingEntry.progressSeconds ?? 0))) {
        if (existingKey && existingKey !== contentId) {
          delete historyMap[existingKey]
          const prevRecIdx = records.findIndex((r) => r.content_id === existingKey)
          if (prevRecIdx !== -1) records.splice(prevRecIdx, 1)
        }
        records.push(rec)
        historyMap[contentId] = {
          movie: rec.movie ?? { id: contentId },
          progress: progressPercent,
          progressSeconds: rec.progress_seconds,
          durationSeconds: rec.duration_seconds,
          seasonNumber: rec.season_number,
          episodeNumber: rec.episode_number,
          completed: rec.completed,
          updatedAt: updatedAtMs,
        }
      }
      continue
    }

    // Case 2: Legacy composite dictionary of movies
    for (const [keyId, item] of Object.entries(data)) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      const movie = (obj.movie && typeof obj.movie === 'object' ? obj.movie : obj) as Record<string, unknown>
      const progress = typeof obj.progress === 'number' ? obj.progress : 0
      const updatedAtMs = typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now()
      const contentId = String(movie.id ?? keyId)
      const season = typeof movie.streamSeason === 'number' ? movie.streamSeason : null
      const episode = typeof movie.streamEpisode === 'number' ? movie.streamEpisode : null
      const durationSec = typeof obj.durationSeconds === 'number' ? obj.durationSeconds : 7200
      const progressSec =
        typeof obj.progressSeconds === 'number'
          ? obj.progressSeconds
          : Math.round((progress / 100) * durationSec)

      const rec: WatchProgressRecord = {
        id: buildWatchRecordKey(normUser, contentId, season, episode, normProfile || null),
        user_id: normUser,
        ...(normProfile ? { profile_name: normProfile } : {}),
        content_id: contentId,
        content_type: movie.tmdbType === 'tv' || movie.type === 'series' ? 'tv' : 'movie',
        season_number: season,
        episode_number: episode,
        progress_seconds: progressSec,
        duration_seconds: durationSec,
        updated_at: new Date(updatedAtMs).toISOString(),
        completed: Boolean(obj.completed || progress >= 95),
        movie,
      }

      // Only add if not already populated by a higher-fidelity itemized or newer matching record
      const existingKey = findMatchingContentId(movie, contentId)
      const existingEntry = existingKey ? (historyMap[existingKey] as Record<string, any> | undefined) : undefined
      if (!existingEntry || updatedAtMs > (existingEntry.updatedAt ?? 0)) {
        if (existingKey && existingKey !== contentId) {
          delete historyMap[existingKey]
          const prevRecIdx = records.findIndex((r) => r.content_id === existingKey)
          if (prevRecIdx !== -1) records.splice(prevRecIdx, 1)
        }
        records.push(rec)
        historyMap[contentId] = {
          ...obj,
          movie,
          progress,
          progressSeconds: progressSec,
          durationSeconds: durationSec,
          seasonNumber: season,
          episodeNumber: episode,
          completed: rec.completed,
          updatedAt: updatedAtMs,
        }
      }
    }
  }

  // Never leak another profile's or legacy cross-profile history when a
  // specific profile is queried: every profile must remain strictly isolated.
  return { records, history: historyMap }
}

/**
 * Saves or updates a user's watch progress with conflict resolution.
 * If server already has a newer updated_at timestamp, the older incoming
 * update is discarded to prevent stale writes.
 */
export async function saveUserWatchRecord(
  config: SupabaseConfig,
  userId: string,
  record: WatchProgressRecord,
  profileName?: string | null,
): Promise<{ ok: boolean; conflictSkipped?: boolean }> {
  const normUser = userId.trim().toLowerCase()
  const normProfile = (record.profile_name || profileName || '').trim().toLowerCase()
  const key = buildWatchRecordKey(
    normUser,
    record.content_id,
    record.season_number,
    record.episode_number,
    normProfile || null,
  )

  const incomingDate = new Date(record.updated_at || Date.now()).getTime()

  // Conflict resolution check: ensure incoming is newer than existing record
  try {
    const existingUrl = `${config.url}/rest/v1/account_watch_history?key=eq.${encodeURIComponent(
      key,
    )}&select=data,updated_at`
    const res = await fetch(existingUrl, { headers: restHeaders(config) })
    if (res.ok) {
      const rows = (await res.json()) as Array<{ data?: Record<string, unknown>; updated_at?: string }>
      if (rows.length > 0 && rows[0].data) {
        const existingData = rows[0].data
        const existingTimestamp = existingData.updated_at
          ? new Date(String(existingData.updated_at)).getTime()
          : rows[0].updated_at
            ? new Date(rows[0].updated_at).getTime()
            : 0

        if (existingTimestamp > incomingDate) {
          // Server has newer progress; discard stale update
          return { ok: true, conflictSkipped: true }
        }
      }
    }
  } catch {
    // Proceed to save on lookup failure
  }

  const effectiveProfile = normProfile || 'default'
  const payloadRecord: WatchProgressRecord = {
    ...record,
    id: key,
    user_id: normUser,
    profile_name: normProfile || undefined,
    updated_at: new Date(incomingDate).toISOString(),
  }

  const url = `${config.url}/rest/v1/account_watch_history?on_conflict=key`
  const structuredRow = {
    key,
    account_email: normUser,
    profile_name: effectiveProfile,
    content_id: record.content_id,
    content_type: record.content_type || 'movie',
    season_number: record.season_number ?? null,
    episode_number: record.episode_number ?? null,
    progress_seconds: record.progress_seconds ?? 0,
    duration_seconds: record.duration_seconds ?? 0,
    completed: Boolean(record.completed),
    data: payloadRecord,
    updated_at: payloadRecord.updated_at,
  }

  let response = await fetch(url, {
    method: 'POST',
    headers: {
      ...restHeaders(config),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([structuredRow]),
  })

  // Fallback if Supabase table still uses legacy (key, data, updated_at) columns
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
 * Batch save multiple progress records (e.g. flushing an offline queue).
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
      const res = await saveUserWatchRecord(config, userId, record, profileName)
      if (res.ok) savedCount++
    } catch (err) {
      lastError = err
      // Continue saving remaining records
    }
  }
  if (records.length > 0 && savedCount === 0 && lastError) {
    throw lastError instanceof Error ? lastError : new Error('Supabase batch watch progress write failed.')
  }
  return { ok: true, savedCount }
}

/**
 * Deletes a user's watch progress record(s) from Supabase.
 * Purges itemized row(s) and cleans legacy composite dictionary entries.
 */
export async function deleteUserWatchRecord(
  config: SupabaseConfig,
  userId: string,
  contentId: string,
  extraIds: Array<string | number> = [],
  profileName?: string | null,
): Promise<{ ok: boolean }> {
  const normUser = userId.trim().toLowerCase()
  const normProfile = profileName?.trim().toLowerCase() || ''
  const userPrefix = normProfile ? `${normUser}::${normProfile}` : normUser
  if (!normUser || !contentId) return { ok: false }

  const idsToDelete = new Set<string>()
  const clean = (id: string | number) => String(id).trim()
  const addVariants = (raw: string | number) => {
    const s = clean(raw)
    if (!s) return
    const stripped = s.replace(/^(movie|tv)-/, '')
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

  // 1. Delete itemized progress rows matching account + profile + content IDs
  for (const id of idsToDelete) {
    if (!id) continue
    try {
      const deleteUrl = `${config.url}/rest/v1/account_watch_history?key=like.${encodeURIComponent(
        `${userPrefix}::${id}`,
      )}*`
      await fetch(deleteUrl, {
        method: 'DELETE',
        headers: restHeaders(config),
      })
      if (normProfile) {
        const structuredDeleteUrl = `${config.url}/rest/v1/account_watch_history?account_email=eq.${encodeURIComponent(
          normUser,
        )}&profile_name=eq.${encodeURIComponent(normProfile)}&content_id=eq.${encodeURIComponent(id)}`
        await fetch(structuredDeleteUrl, {
          method: 'DELETE',
          headers: restHeaders(config),
        }).catch(() => {})
      }
    } catch {
      // Best-effort delete
    }
  }

  // 2. Also remove from legacy composite dictionaries (both ::continue_watching
  //    and 2-segment email::profile rows) and purge any row if empty
  const compositeKeys = normProfile
    ? [`${userPrefix}::continue_watching`, userPrefix]
    : [`${userPrefix}::continue_watching`, normUser]
  for (const compositeKey of compositeKeys) {
    try {
      const existing = await fetchWatchHistory(config, compositeKey)
      if (existing) {
        let modified = false
        for (const [key, item] of Object.entries(existing)) {
          const itemMovie = (item as any)?.movie || item
          const itemId = String((itemMovie as any)?.id || key)
          const itemTmdbId = String((itemMovie as any)?.tmdbId || '')
          const itemImdbId = String((itemMovie as any)?.imdbId || '')
          if (
            idsToDelete.has(key) ||
            idsToDelete.has(itemId) ||
            idsToDelete.has(itemId.replace(/^(movie|tv)-/, '')) ||
            (itemTmdbId && idsToDelete.has(itemTmdbId)) ||
            (itemImdbId && idsToDelete.has(itemImdbId))
          ) {
            delete existing[key]
            modified = true
          }
        }
        if (modified) {
          // saveWatchHistory automatically hard-deletes the row if `existing` is now `{}`
          await saveWatchHistory(config, compositeKey, existing)
        }
      }
    } catch {
      // Best-effort
    }
  }

  return { ok: true }
}
