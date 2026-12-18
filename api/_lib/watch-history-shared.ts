// Shared watch-history normalization and identity helpers used identically
// across client modules and server API handlers (no Node built-ins or secrets).

export function normalizeAccountEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase()
}

export function normalizeProfileName(profileName: string | null | undefined): string {
  const cleaned = String(profileName ?? '').trim().toLowerCase()
  return cleaned || 'default'
}

export function normalizeOptionalProfileName(profileName: string | null | undefined): string {
  return String(profileName ?? '').trim().toLowerCase()
}

export function normalizeContentType(
  contentType?: string | null,
  fallbackMovie?: { tmdbType?: string | null; type?: string | null } | null,
): 'movie' | 'tv' | 'episode' {
  const raw = String(
    contentType ?? fallbackMovie?.tmdbType ?? fallbackMovie?.type ?? '',
  )
    .trim()
    .toLowerCase()
  if (raw === 'episode') return 'episode'
  if (raw === 'tv' || raw === 'series') return 'tv'
  return 'movie'
}

/**
 * Strips leading `movie-` or `tv-` prefixes and trims whitespace so prefixed
 * and bare TMDB IDs (e.g. `movie-550` and `550`, `tv-1399` and `1399`) resolve
 * to a single canonical content_id across client and server.
 */
export function normalizeContentId(
  contentId: string | number | null | undefined,
  tmdbId?: string | number | null,
): string {
  const raw = String(contentId ?? '').trim()
  const stripped = raw.replace(/^(?:movie|tv)-/i, '')
  if (
    tmdbId != null &&
    String(tmdbId).trim() !== '' &&
    (stripped === '' || /^\d+$/.test(stripped))
  ) {
    return String(tmdbId).trim().replace(/^(?:movie|tv)-/i, '')
  }
  return stripped
}

/**
 * Client-side lookup key inside WatchHistoryMap so episodes of the same show
 * coexist (`1399::s1e2` and `1399::s1e3`) while movies (`550` / `movie-550`)
 * collapse cleanly under a single key (`550`). Not a database primary key.
 */
export function buildWatchHistoryEntryKey(
  contentId: string | number | null | undefined,
  seasonNumber?: number | null,
  episodeNumber?: number | null,
  tmdbId?: string | number | null,
): string {
  const normCid = normalizeContentId(contentId, tmdbId)
  if (
    seasonNumber != null &&
    episodeNumber != null &&
    Number.isFinite(Number(seasonNumber)) &&
    Number.isFinite(Number(episodeNumber))
  ) {
    return `${normCid}::s${Number(seasonNumber)}e${Number(episodeNumber)}`
  }
  return normCid
}

/**
 * Deduplicates/validates a list of profiles so profile names are unique
 * case-insensitively per account.
 */
export function findDuplicateProfileName(
  profiles: Array<{ name?: string | null }>,
): string | null {
  const seen = new Set<string>()
  for (const p of profiles) {
    const trimmed = String(p?.name ?? '').trim()
    if (!trimmed) continue
    const lower = trimmed.toLowerCase()
    if (seen.has(lower)) {
      return trimmed
    }
    seen.add(lower)
  }
  return null
}
