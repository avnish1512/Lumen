import type { MediaCollection, Movie } from './omdb'
export type { MediaCollection, Movie }

export type TmdbMediaType = 'movie' | 'tv'

export type TmdbMatch = {
  tmdbId: number
  mediaType: TmdbMediaType
  title?: string
}

export type StreamProvider =
  | 'bingeapi'
  | 'vidsrcsh'
  | 'vidora'
  | 'vidbolt'
  | 'embedheaven'
  | 'cinezo'
  | 'rivestream'
  | 'vidrift'
  | 'primesrc'
  | 'embedmaster'
  | 'cinesrc'
  | 'vidcore'
  | 'autoembed'
  | 'vsembed'
  | 'vidsrcbuzz'
  | 'embedwave'
  | 'nhdapi'
  | 'yenime'
  | '2embed'
  | 'vidsync'
  | 'multiembed-vip'
  | 'clickhost'
  | 'megaplay'
  | 'megabuzz'
  | 'megavid'
  | 'oceanplay'
  | 'apijav'
  | 'phubplay'
  | 'upload18'
  | 'eporner'
  | 'adultembed'
  | 'phub4'

export function isStreamProvider(value: string | null | undefined): value is StreamProvider {
  return (
    value === 'bingeapi' ||
    value === 'vidsrcsh' ||
    value === 'vidora' ||
    value === 'vidbolt' ||
    value === 'embedheaven' ||
    value === 'cinezo' ||
    value === 'rivestream' ||
    value === 'vidrift' ||
    value === 'cinesrc' ||
    value === 'vidcore' ||
    value === 'autoembed' ||
    value === 'vsembed' ||
    value === 'vidsrcbuzz' ||
    value === 'embedwave' ||
    value === 'primesrc' ||
    value === 'embedmaster' ||
    value === 'nhdapi' ||
    value === 'yenime' ||
    value === '2embed' ||
    value === 'vidsync' ||
    value === 'multiembed-vip' ||
    value === 'clickhost' ||
    value === 'megaplay' ||
    value === 'megabuzz' ||
    value === 'megavid' ||
    value === 'oceanplay' ||
    value === 'apijav' ||
    value === 'phubplay' ||
    value === 'upload18' ||
    value === 'eporner' ||
    value === 'adultembed' ||
    value === 'phub4'
  )
}

export type StreamProviderOption = {
  id: StreamProvider
  name: string
  logo: string
  description: string
}

type TmdbResponse = {
  Response?: string
  Error?: string
  tmdbId?: number
  mediaType?: TmdbMediaType
  title?: string
}

export type TmdbWatchProvider = {
  displayPriority: number
  id: string
  link?: string
  logoPath: string
  logoUrl: string
  name: string
  type: 'flatrate' | 'free' | 'ads' | 'rent' | 'buy'
}

export type TmdbWatchAvailability = {
  link: string
  providers: TmdbWatchProvider[]
  region: string
  source?: 'TMDB' | 'Watchmode'
}

export type CastCrewMember = {
  id: string
  imageUrl: string
  name: string
  role: string
  type: 'Cast' | 'Crew'
}

export type TmdbHomeRails = {
  featuredMovies: Movie[]
  featuredTvShows: Movie[]
  movieCollection: MediaCollection
  newReleases: Movie[]
  trendingNow: Movie[]
  tvShowCollection: MediaCollection
}

type TmdbWatchResponse = {
  Response?: string
  Error?: string
  link?: string
  providers?: TmdbWatchProvider[]
  region?: string
  source?: 'TMDB' | 'Watchmode'
}

type TmdbHomeRailsResponse = {
  Response?: string
  Error?: string
  featuredMovies?: Movie[]
  featuredTvShows?: Movie[]
  movieCollection?: MediaCollection
  newReleases?: Movie[]
  trendingNow?: Movie[]
  tvShowCollection?: MediaCollection
}

type CastCrewResponse = {
  Response?: string
  Error?: string
  members?: CastCrewMember[]
}

const streamTheme = '47A8FF'
const defaultWatchRegion = 'IN'
const superEmbedVipPreferredServer = '25'

const emptyMediaCollection: MediaCollection = {
  adventure: [],
  kidsFamily: [],
  thrilling: [],
  top: [],
}

export const defaultStreamProvider: StreamProvider = 'bingeapi'

export const streamProviderOptions: StreamProviderOption[] = [
  {
    id: 'bingeapi',
    name: 'BingeAPI',
    logo: 'BA',
    description: 'Movies & TV · 4K Multi-Server',
  },
  {
    id: 'vidsrcsh',
    name: 'VidSrc.sh',
    logo: 'VSH',
    description: 'Movies & TV · Auto Subtitles',
  },
  {
    id: 'vidora',
    name: 'Vidora',
    logo: 'VD',
    description: 'Movies, TV & Anime · Fallback',
  },
  {
    id: 'vidbolt',
    name: 'VidBolt',
    logo: 'VBL',
    description: 'Movies, TV & Anime',
  },
  {
    id: 'embedheaven',
    name: 'EmbedHeaven',
    logo: 'EH',
    description: 'Movies, TV & Anime',
  },
  {
    id: 'cinezo',
    name: 'Cinezo',
    logo: 'CZ',
    description: 'Movies, TV & Anime',
  },
  {
    id: 'rivestream',
    name: 'Rivestream',
    logo: 'RS',
    description: 'Movies & TV · Direct & Download',
  },
  {
    id: 'vidrift',
    name: 'VidRift',
    logo: 'VR',
    description: 'Movies & TV · Direct',
  },
  {
    id: 'cinesrc',
    name: 'CineSrc',
    logo: 'CS',
    description: 'Movies & TV · Fast Stream',
  },
  {
    id: 'vidcore',
    name: 'VidCore',
    logo: 'VC',
    description: 'Movies & TV · Direct',
  },
  {
    id: 'autoembed',
    name: 'AutoEmbed',
    logo: 'AE',
    description: 'Movies & TV · Multi-Source',
  },
  {
    id: 'vsembed',
    name: 'VSEmbed',
    logo: 'VSE',
    description: 'Movies & TV · Direct',
  },
  {
    id: 'vidsrcbuzz',
    name: 'VidSrc Buzz',
    logo: 'VB',
    description: 'Movies & TV · Direct',
  },
  {
    id: 'embedwave',
    name: 'EmbedWave',
    logo: 'EW',
    description: 'Movies & TV · Multi HD / 4K',
  },
  {
    id: 'primesrc',
    name: 'PrimeSrc',
    logo: 'PS',
    description: 'Movies & TV',
  },
  {
    id: 'embedmaster',
    name: 'EmbedMaster',
    logo: 'EM',
    description: 'Movies & TV',
  },
  {
    id: 'nhdapi',
    name: 'NHD Stream',
    logo: 'NHD',
    description: 'Ad-Free · Movies, TV & Anime',
  },
  {
    id: 'yenime',
    name: 'Yenime',
    logo: 'YN',
    description: 'Anime · MAL ID',
  },
  {
    id: '2embed',
    name: '2Embed',
    logo: '2E',
    description: 'Anime · AniList & MAL',
  },
  {
    id: 'vidsync',
    name: 'Old Server',
    logo: 'VS',
    description: 'With ads',
  },
  {
    id: 'multiembed-vip',
    name: 'VIP Server',
    logo: 'VIP',
    description: 'Local player',
  },
  {
    id: 'clickhost',
    name: 'ClickHost',
    logo: 'CH',
    description: 'Anime · TMDB',
  },
  {
    id: 'megaplay',
    name: 'VidNest',
    logo: 'VN',
    description: 'Anime · AniList',
  },
  {
    id: 'megabuzz',
    name: 'MegaPlay',
    logo: 'MP',
    description: 'Anime · AniList',
  },
  {
    id: 'megavid',
    name: 'MegaVid',
    logo: 'MV',
    description: 'Anime · AniList',
  },
  {
    id: 'oceanplay',
    name: 'OceanPlay',
    logo: 'OP',
    description: 'Hentai Ocean · Stream',
  },
  {
    id: 'apijav',
    name: 'apiJAV',
    logo: 'JAV',
    description: 'apiJAV Server · Stream',
  },
  {
    id: 'phubplay',
    name: 'Sex-API',
    logo: 'PH1',
    description: 'PHub 1 · 4K Fast Player',
  },
  {
    id: 'upload18',
    name: 'Porn',
    logo: 'PH2',
    description: 'Porn · Upload18 Player',
  },
  {
    id: 'eporner',
    name: 'Indian',
    logo: 'EP',
    description: 'Indian · Eporner Player',
  },
  {
    id: 'adultembed',
    name: 'PHub 1',
    logo: 'PH1',
    description: 'PHub 1 · HD Studio & Amateur Player',
  },
  {
    id: 'phub4',
    name: 'Adult',
    logo: 'PH4',
    description: 'Adult · 4K Video Library',
  },
]

const fallbackTmdbMatches: Record<string, TmdbMatch> = {
  tt1375666: { tmdbId: 27205, mediaType: 'movie', title: 'Inception' },
  tt0816692: { tmdbId: 157336, mediaType: 'movie', title: 'Interstellar' },
  tt0111161: {
    tmdbId: 278,
    mediaType: 'movie',
    title: 'The Shawshank Redemption',
  },
  tt0468569: { tmdbId: 155, mediaType: 'movie', title: 'The Dark Knight' },
  tt0133093: { tmdbId: 603, mediaType: 'movie', title: 'The Matrix' },
  tt0109830: { tmdbId: 13, mediaType: 'movie', title: 'Forrest Gump' },
  tt0110912: { tmdbId: 680, mediaType: 'movie', title: 'Pulp Fiction' },
  tt4154796: {
    tmdbId: 299534,
    mediaType: 'movie',
    title: 'Avengers: Endgame',
  },
  tt1745960: { tmdbId: 361743, mediaType: 'movie', title: 'Top Gun: Maverick' },
  tt0068646: { tmdbId: 238, mediaType: 'movie', title: 'The Godfather' },
  tt0944947: { tmdbId: 1399, mediaType: 'tv', title: 'Game of Thrones' },
  tt0903747: { tmdbId: 1396, mediaType: 'tv', title: 'Breaking Bad' },
  tt4574334: { tmdbId: 66732, mediaType: 'tv', title: 'Stranger Things' },
  tt1475582: { tmdbId: 19885, mediaType: 'tv', title: 'Sherlock' },
  tt0108778: { tmdbId: 1668, mediaType: 'tv', title: 'Friends' },
  tt7366338: { tmdbId: 87108, mediaType: 'tv', title: 'Chernobyl' },
  tt3032476: { tmdbId: 60059, mediaType: 'tv', title: 'Better Call Saul' },
  tt1520211: { tmdbId: 1402, mediaType: 'tv', title: 'The Walking Dead' },
  tt2861424: { tmdbId: 60625, mediaType: 'tv', title: 'Rick and Morty' },
  tt0413573: { tmdbId: 1416, mediaType: 'tv', title: "Grey's Anatomy" },
}

export async function fetchTmdbMatch(
  identifier: string,
  isTitle = false,
  mediaHint?: 'movie' | 'tv',
): Promise<TmdbMatch> {
  const params = new URLSearchParams()
  if (isTitle || (!identifier.startsWith('tt') && isNaN(Number(identifier)))) {
    params.set('title', identifier)
  } else {
    params.set('imdbId', identifier)
  }

  if (mediaHint) {
    params.set('type', mediaHint)
  }

  const fallbackMatch = fallbackTmdbMatches[identifier]

  if (fallbackMatch) {
    return fallbackMatch
  }

  try {
    const response = await fetch(`/api/tmdb?${params}`)
    const body = (await response.json()) as TmdbResponse

    if (!response.ok || body.Response === 'False') {
      if (fallbackMatch) {
        return fallbackMatch
      }

      throw new Error(body.Error ?? 'Could not resolve TMDB id.')
    }

    if (!body.tmdbId || !body.mediaType) {
      if (fallbackMatch) {
        return fallbackMatch
      }

      throw new Error('TMDB response did not include a playable id.')
    }

    return {
      tmdbId: body.tmdbId,
      mediaType: body.mediaType,
      title: body.title,
    }
  } catch (error) {
    if (fallbackMatch) {
      return fallbackMatch
    }

    throw error
  }
}

export async function fetchTmdbWatchAvailability(
  movie:
    | string
    | {
      imdbId?: string
      mediaType?: TmdbMediaType
      tmdbId?: number
    },
  region = defaultWatchRegion,
): Promise<TmdbWatchAvailability> {
  const params = new URLSearchParams({ region })

  if (typeof movie === 'string') {
    params.set('imdbId', movie)
  } else {
    if (movie.imdbId) {
      params.set('imdbId', movie.imdbId)
    }

    if (movie.tmdbId && movie.mediaType) {
      params.set('tmdbId', String(movie.tmdbId))
      params.set('mediaType', movie.mediaType)
    }
  }

  try {
    const response = await fetch(`/api/tmdb-watch-providers?${params}`)
    const body = (await response.json()) as TmdbWatchResponse

    if (!response.ok || body.Response === 'False') {
      throw new Error(body.Error ?? 'Could not load TMDB watch providers.')
    }

    return {
      link: body.link ?? '',
      providers: body.providers ?? [],
      region: body.region ?? region,
      source: body.source,
    }
  } catch {
    return {
      link: '',
      providers: [],
      region,
    }
  }
}

export async function fetchWatchmodeCastCrew(
  movie: {
    imdbId?: string
    mediaType?: TmdbMediaType
    tmdbId?: number
  },
): Promise<CastCrewMember[]> {
  const params = new URLSearchParams()

  if (movie.imdbId) {
    params.set('imdbId', movie.imdbId)
  }

  if (movie.tmdbId && movie.mediaType) {
    params.set('tmdbId', String(movie.tmdbId))
    params.set('mediaType', movie.mediaType)
  }

  if (!params.size) {
    return []
  }

  try {
    const response = await fetch(`/api/watchmode-cast-crew?${params}`)
    const body = (await response.json()) as CastCrewResponse

    if (!response.ok || body.Response === 'False') {
      throw new Error(body.Error ?? 'Could not load cast and crew.')
    }

    return body.members ?? []
  } catch {
    return []
  }
}

export async function fetchTmdbHomeRails(
  region = defaultWatchRegion,
): Promise<TmdbHomeRails> {
  const params = new URLSearchParams({
    day: new Date().toISOString().slice(0, 10),
    region,
  })

  try {
    const response = await fetch(`/api/tmdb-home-rails?${params}`)
    const body = (await response.json()) as TmdbHomeRailsResponse

    if (!response.ok || body.Response === 'False') {
      throw new Error(body.Error ?? 'Could not load TMDB home rails.')
    }

    return {
      featuredMovies: body.featuredMovies ?? [],
      featuredTvShows: body.featuredTvShows ?? [],
      movieCollection: body.movieCollection ?? emptyMediaCollection,
      newReleases: body.newReleases ?? [],
      trendingNow: body.trendingNow ?? [],
      tvShowCollection: body.tvShowCollection ?? emptyMediaCollection,
    }
  } catch {
    return {
      featuredMovies: [],
      featuredTvShows: [],
      movieCollection: emptyMediaCollection,
      newReleases: [],
      trendingNow: [],
      tvShowCollection: emptyMediaCollection,
    }
  }
}

function buildVidsyncUrl(movie: Movie) {
  if (movie.tmdbType === 'tv') {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    const params = new URLSearchParams({
      autoPlay: 'true',
      autoNext: 'true',
      nextButton: 'true',
      theme: streamTheme,
    })

    return `https://vidsrc.pm/embed/tv/${movie.tmdbId}/${season}/${episode}?${params}`
  }

  const params = new URLSearchParams({
    autoPlay: 'true',
    theme: streamTheme,
  })

  return `https://vidsrc.pm/embed/movie/${movie.tmdbId}?${params}`
}


function buildPrimeSrcUrl(movie: Movie) {
  const params = new URLSearchParams()
  if (movie.tmdbId) {
    params.set('tmdb', String(movie.tmdbId))
  } else if (movie.id.startsWith('tt')) {
    params.set('imdb', movie.id)
  } else {
    return ''
  }

  if (movie.tmdbType === 'tv') {
    params.set('season', String(movie.streamSeason ?? 1))
    params.set('episode', String(movie.streamEpisode ?? 1))
    return `https://primesrc.me/embed/tv?${params}`
  }

  return `https://primesrc.me/embed/movie?${params}`
}

export function buildVidRiftUrl(movie: Movie): string {
  if (!movie.tmdbId) {
    return ''
  }

  const queryParams: string[] = []
  if (movie.title) {
    queryParams.push(`title=${encodeURIComponent(movie.title)}`)
  }
  queryParams.push('brand=Lumen')
  queryParams.push(`brandColor=${encodeURIComponent(`#${streamTheme}`)}`)

  const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : ''

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://embed.vidrift.in/embed/tv/${movie.tmdbId}/${season}/${episode}${queryString}`
  }

  return `https://embed.vidrift.in/embed/movie/${movie.tmdbId}${queryString}`
}

function buildEmbedMasterUrl(movie: Movie) {
  const identifier = movie.tmdbId ? String(movie.tmdbId) : (movie.id.startsWith('tt') ? movie.id : '')
  if (!identifier) {
    return ''
  }

  if (movie.tmdbType === 'tv') {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://embedmaster.link/tv/${identifier}/${season}/${episode}`
  }

  return `https://embedmaster.link/movie/${identifier}`
}

export function buildBingeApiUrl(movie: Movie): string {
  const identifier = movie.tmdbId
    ? String(movie.tmdbId)
    : movie.id && movie.id.startsWith('tt')
      ? movie.id
      : ''
  if (!identifier) {
    return ''
  }

  const params = new URLSearchParams({
    autoplay: '1',
    color: streamTheme,
    theme: 'dark',
    episodes: '0',
    next: '0',
    right_click: '0',
  })

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = Math.max(1, movie.streamSeason ?? 1)
    const episode = Math.max(1, movie.streamEpisode ?? 1)
    return `https://bingeapi.st/embed/tv/${encodeURIComponent(identifier)}/${season}/${episode}?${params}`
  }

  return `https://bingeapi.st/embed/movie/${encodeURIComponent(identifier)}?${params}`
}

function buildCineSrcUrl(movie: Movie) {
  if (!movie.tmdbId) {
    return ''
  }

  const color = `%23${streamTheme}`

  if (movie.tmdbType === 'tv') {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://cinesrc.st/embed/tv/${movie.tmdbId}?s=${season}&e=${episode}&color=${color}&autonext=true&autoskip=true`
  }

  return `https://cinesrc.st/embed/movie/${movie.tmdbId}?color=${color}`
}

export function buildVidCoreUrl(movie: Movie): string {
  const tmdbId = movie.tmdbId ?? (movie.id && !movie.id.startsWith('tt') && !isNaN(Number(movie.id)) ? Number(movie.id) : undefined)
  if (!tmdbId) {
    return ''
  }

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://vidcore.org/embed/tv/${tmdbId}/${season}/${episode}`
  }

  return `https://vidcore.org/embed/movie/${tmdbId}`
}

export function buildAutoEmbedUrl(movie: Movie): string {
  const hasTmdb = Boolean(movie.tmdbId)
  const hasImdb = Boolean(movie.id && movie.id.startsWith('tt'))
  const source = hasTmdb ? 'tmdb' : hasImdb ? 'imdb' : ''
  const identifier = hasTmdb ? String(movie.tmdbId) : hasImdb ? movie.id : ''
  if (!source || !identifier) {
    return ''
  }

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://autoembed.me/tv/${source}/${encodeURIComponent(identifier)}-${season}-${episode}`
  }

  return `https://autoembed.me/movie/${source}/${encodeURIComponent(identifier)}`
}

export function buildVSEmbedUrl(movie: Movie): string {
  const identifier = movie.tmdbId ? String(movie.tmdbId) : (movie.id.startsWith('tt') ? movie.id : '')
  if (!identifier) {
    return ''
  }

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://vidsrcme.su/embed/tv/${identifier}/${season}/${episode}`
  }

  return `https://vidsrcme.su/embed/movie/${identifier}`
}

export function buildVidSrcBuzzUrl(movie: Movie): string {
  const identifier = movie.id.startsWith('tt') ? movie.id : (movie.tmdbId ? String(movie.tmdbId) : '')
  if (!identifier) {
    return ''
  }

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://vidsrc.buzz/embed/tv/${identifier}/${season}/${episode}`
  }

  return `https://vidsrc.buzz/embed/movie/${identifier}`
}

export type EmbedWaveServer = 'nxsha' | 'cinesrc' | 'videasy'

export type EmbedWaveOptions = {
  server?: EmbedWaveServer
  autoplay?: boolean
  nobrand?: boolean
}

export function buildEmbedWaveUrl(movie: Movie, options?: EmbedWaveOptions): string {
  const idMatch = movie.id?.match(/^(?:tmdb-(?:movie|tv)-|movie-|tv-)?(\d+)$/i)
  const parsedFromId = idMatch ? Number(idMatch[1]) : undefined
  const tmdbId =
    movie.tmdbId ??
    (parsedFromId && Number.isFinite(parsedFromId) && parsedFromId > 0
      ? parsedFromId
      : undefined)
  if (!tmdbId) {
    return ''
  }

  const isExplicitMovie =
    movie.tmdbType === 'movie' ||
    /^(?:tmdb-)?movie-\d+$/i.test(movie.id || '')
  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    /^(?:tmdb-)?tv-\d+$/i.test(movie.id || '') ||
    (!isExplicitMovie && typeof movie.streamSeason === 'number')

  const baseUrl = isTv
    ? `https://embedwave.cc/embed/tv/${tmdbId}/${Math.max(1, movie.streamSeason ?? 1)}/${Math.max(1, movie.streamEpisode ?? 1)}`
    : `https://embedwave.cc/embed/movie/${tmdbId}`

  const params = new URLSearchParams()
  if (options?.server) {
    params.set('server', options.server)
  }
  if (options?.autoplay) {
    params.set('autoplay', '1')
  }
  if (options?.nobrand) {
    params.set('nobrand', '1')
  }

  const query = params.toString()
  return query ? `${baseUrl}?${query}` : baseUrl
}

export function buildVidSrcShUrl(movie: Movie): string {
  const identifier = movie.tmdbId
    ? String(movie.tmdbId)
    : movie.id && (movie.id.startsWith('tt') || /^\d+$/.test(movie.id))
      ? movie.id
      : ''
  if (!identifier) {
    return ''
  }

  const params = new URLSearchParams({ autoplay: '1' })

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = Math.max(1, movie.streamSeason ?? 1)
    const episode = Math.max(1, movie.streamEpisode ?? 1)
    params.set('autonext', '1')
    return `https://vidsrc.sh/embed/tv/${encodeURIComponent(identifier)}/${season}/${episode}?${params}`
  }

  return `https://vidsrc.sh/embed/movie/${encodeURIComponent(identifier)}?${params}`
}

export function buildRivestreamUrl(movie: Movie): string {
  const identifier = movie.tmdbId
    ? String(movie.tmdbId)
    : movie.id && (movie.id.startsWith('tt') || /^\d+$/.test(movie.id))
      ? movie.id
      : ''
  if (!identifier) {
    return ''
  }

  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'

  const params = new URLSearchParams({
    type: isTv ? 'tv' : 'movie',
    id: identifier,
  })

  if (isTv) {
    params.set('season', String(Math.max(1, movie.streamSeason ?? 1)))
    params.set('episode', String(Math.max(1, movie.streamEpisode ?? 1)))
  }

  return `https://www.rivestream.app/embed?${params}`
}

function buildSuperEmbedPlayerUrl(movie: Movie, preferredServer = '0') {
  const params = new URLSearchParams()

  if (movie.tmdbId) {
    params.set('video_id', String(movie.tmdbId))
    params.set('tmdb', '1')
  } else if (movie.id.startsWith('tt')) {
    params.set('video_id', movie.id)
  } else {
    return ''
  }

  if (movie.tmdbType === 'tv') {
    params.set('s', String(movie.streamSeason ?? 1))
    params.set('e', String(movie.streamEpisode ?? 1))
  }

  params.set('preferred_server', preferredServer)

  return `/se_player.php?${params}`
}

export const DEFAULT_NHD_API_KEYS: string[] = []

export function getNhdApiKey(seed?: string | number): string {
  const procEnv =
    typeof process !== 'undefined' && process?.env
      ? (process.env as Record<string, string | undefined>)
      : undefined
  const envKeysRaw =
    (typeof import.meta !== 'undefined' &&
      (import.meta.env?.VITE_NHD_API_KEYS ||
        import.meta.env?.VITE_NHD_API_KEY ||
        import.meta.env?.NHD_API_KEYS ||
        import.meta.env?.NHD_API_KEY)) ||
    procEnv?.VITE_NHD_API_KEYS ||
    procEnv?.VITE_NHD_API_KEY ||
    procEnv?.NHD_API_KEYS ||
    procEnv?.NHD_API_KEY ||
    ''

  const envKeys = envKeysRaw
    ? envKeysRaw
      .split(',')
      .map((k: string) => k.trim())
      .filter(Boolean)
    : []

  const pool = envKeys.length > 0 ? envKeys : DEFAULT_NHD_API_KEYS
  if (pool.length === 0) return ''

  if (seed !== undefined && seed !== null && seed !== '') {
    const str = String(seed)
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0
    }
    return pool[hash % pool.length]
  }

  return pool[0]
}

export const NHD_API_KEY = ''

function buildNhdUrl(movie: Movie): string {
  const seed = movie.anilistId || movie.tmdbId || movie.id || movie.title || 'default'
  const apiKey = getNhdApiKey(seed)
  const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''

  // 1. Anime with AniList ID
  if (movie.anilistId) {
    const episode = movie.streamEpisode ?? 1
    return `https://nhdapi.com/anime/${encodeURIComponent(movie.anilistId)}/${episode}${keyParam}`
  }

  // 2. TV Show (TMDB / IMDb)
  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    typeof movie.streamSeason === 'number'
  const mediaId = movie.tmdbId
    ? String(movie.tmdbId)
    : movie.id && movie.id.startsWith('tt')
      ? movie.id
      : ''

  if (isTv && mediaId) {
    const season = movie.streamSeason ?? 1
    const episode = movie.streamEpisode ?? 1
    return `https://nhdapi.com/tv/${encodeURIComponent(mediaId)}/${season}/${episode}${keyParam}`
  }

  // 3. Movie (TMDB / IMDb)
  if (mediaId) {
    return `https://nhdapi.com/movie/${encodeURIComponent(mediaId)}${keyParam}`
  }

  return ''
}

function buildYenimeUrl(movie: Movie): string {
  const malId = movie.malId || (movie.anilistId ? movie.anilistId : '')
  if (!malId) return ''
  const episode = movie.streamEpisode ?? 1
  return `https://api.yenime.net/anime/${encodeURIComponent(malId)}/${episode}?autoplay=true&color=e50914`
}

export function build2EmbedAnimeUrl(
  movie: Movie,
  options?: { autoplay?: boolean; preferMal?: boolean },
): string {
  const episode = Math.max(1, movie.streamEpisode ?? 1)
  const autoplay = options?.autoplay ?? true
  const anilistId =
    movie.anilistId ||
    (movie.id && movie.id.startsWith('anilist-')
      ? Number(movie.id.replace('anilist-', ''))
      : movie.id && movie.id.startsWith('al-')
        ? Number(movie.id.replace('al-', ''))
        : undefined)
  const malId =
    movie.malId ||
    (movie.id && movie.id.startsWith('mal-')
      ? Number(movie.id.replace('mal-', ''))
      : undefined)

  const buildAniListUrl = (id: number | string) =>
    `https://2embed.stream/anime/${encodeURIComponent(id)}/${encodeURIComponent(episode)}/play${autoplay ? '?autoplay=true' : ''}`

  const buildMalUrl = (id: number | string) =>
    `https://2embed.stream/anime/stream?id=${encodeURIComponent(id)}&e=${encodeURIComponent(episode)}&type=MAL_ID${autoplay ? '&autoplay=true' : ''}`

  if (options?.preferMal && malId && !isNaN(Number(malId))) {
    return buildMalUrl(malId)
  }

  if (anilistId && !isNaN(Number(anilistId))) {
    return buildAniListUrl(anilistId)
  }

  if (malId && !isNaN(Number(malId))) {
    return buildMalUrl(malId)
  }

  return ''
}

export function buildMegaVidUrl(movie: Movie): string {
  const anilistId =
    movie.anilistId ||
    (movie.id && movie.id.startsWith('anilist-')
      ? Number(movie.id.replace('anilist-', ''))
      : movie.id && movie.id.startsWith('al-')
        ? Number(movie.id.replace('al-', ''))
        : undefined)

  const ep = movie.streamEpisode ?? 1
  const language = movie.streamLanguage === 'dub' ? 'dub' : 'sub'
  const color = encodeURIComponent(`#${streamTheme}`)

  if (anilistId && !isNaN(anilistId)) {
    return `https://megavid.buzz/ani/${encodeURIComponent(anilistId)}/${encodeURIComponent(ep)}/${encodeURIComponent(language)}?color=${color}&autoplay=true`
  }

  if (movie.malId) {
    return `https://megavid.buzz/mal/${encodeURIComponent(movie.malId)}/${encodeURIComponent(ep)}/${encodeURIComponent(language)}?color=${color}&autoplay=true`
  }

  if (movie.id && movie.id.startsWith('kisskh-')) {
    const kisskhId = movie.id.replace('kisskh-', '')
    return `https://megavid.buzz/kisskh/${encodeURIComponent(kisskhId)}?color=${color}&autoplay=true`
  }

  return ''
}

export function buildVidoraUrl(movie: Movie): string {
  const episode = Math.max(1, movie.streamEpisode ?? 1)
  const subOrDub = movie.streamLanguage === 'dub' ? 'dub' : 'sub'

  if ((movie.isAnime || movie.anilistId || movie.malId) && movie.malId) {
    return `https://vidora.ac/anime/${encodeURIComponent(movie.malId)}/${episode}/${subOrDub}?fallback=true`
  }

  const tmdbId =
    movie.tmdbId ??
    (movie.id &&
      !movie.id.startsWith('tt') &&
      !movie.id.startsWith('anilist-') &&
      !movie.id.startsWith('al-') &&
      /^\d+$/.test(movie.id)
      ? Number(movie.id)
      : undefined)
  if (!tmdbId || isNaN(tmdbId)) {
    return ''
  }

  if (
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'
  ) {
    const season = Math.max(1, movie.streamSeason ?? 1)
    return `https://vidora.ac/tv/${encodeURIComponent(tmdbId)}/${season}/${episode}`
  }

  return `https://vidora.ac/movie/${encodeURIComponent(tmdbId)}`
}

export function buildVidBoltUrl(movie: Movie): string {
  const episode = Math.max(1, movie.streamEpisode ?? 1)
  const anilistId =
    movie.anilistId ??
    (movie.id && movie.id.startsWith('anilist-')
      ? Number(movie.id.replace('anilist-', ''))
      : movie.id && movie.id.startsWith('al-')
        ? Number(movie.id.replace('al-', ''))
        : undefined)

  if ((movie.isAnime || movie.anilistId || movie.id?.startsWith('anilist-') || movie.id?.startsWith('al-')) && anilistId && !isNaN(anilistId)) {
    return `https://vidbolt.xyz/anime/${encodeURIComponent(anilistId)}/${episode}`
  }

  const idMatch = movie.id?.match(/^(?:tmdb-(?:movie|tv)-|movie-|tv-)?(\d+)$/i)
  const parsedFromId = idMatch ? Number(idMatch[1]) : undefined
  const tmdbId =
    movie.tmdbId ??
    (parsedFromId && Number.isFinite(parsedFromId) && parsedFromId > 0
      ? parsedFromId
      : undefined)
  if (!tmdbId || isNaN(tmdbId)) {
    return ''
  }

  const isExplicitMovie =
    movie.tmdbType === 'movie' ||
    /^(?:tmdb-)?movie-\d+$/i.test(movie.id || '')
  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    /^(?:tmdb-)?tv-\d+$/i.test(movie.id || '') ||
    (!isExplicitMovie && typeof movie.streamSeason === 'number')

  if (isTv) {
    const season = Math.max(1, movie.streamSeason ?? 1)
    return `https://vidbolt.xyz/tv/${encodeURIComponent(tmdbId)}/${season}/${episode}`
  }

  return `https://vidbolt.xyz/movie/${encodeURIComponent(tmdbId)}`
}

export function buildEmbedHeavenUrl(movie: Movie): string {
  const episode = Math.max(1, movie.streamEpisode ?? 1)
  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    typeof movie.streamSeason === 'number'

  const anilistId =
    movie.anilistId ??
    (movie.id && movie.id.startsWith('anilist-')
      ? Number(movie.id.replace('anilist-', ''))
      : movie.id && movie.id.startsWith('al-')
        ? Number(movie.id.replace('al-', ''))
        : undefined)

  if (
    (movie.isAnime ||
      movie.anilistId ||
      movie.id?.startsWith('anilist-') ||
      movie.id?.startsWith('al-')) &&
    anilistId &&
    !isNaN(anilistId)
  ) {
    return `https://player.embedheaven.st/anime/${encodeURIComponent(anilistId)}/${episode}`
  }

  const tmdbId =
    movie.tmdbId ??
    (movie.id &&
    !movie.id.startsWith('tt') &&
    !movie.id.startsWith('anilist-') &&
    !movie.id.startsWith('al-') &&
    /^\d+$/.test(movie.id)
      ? Number(movie.id)
      : undefined)

  if (tmdbId && !isNaN(tmdbId)) {
    if (isTv) {
      const season = Math.max(1, movie.streamSeason ?? 1)
      return `https://player.embedheaven.st/tv/${encodeURIComponent(tmdbId)}/${season}/${episode}`
    }
    return `https://player.embedheaven.st/movie/${encodeURIComponent(tmdbId)}`
  }

  const imdbId =
    movie.imdbId || (movie.id && movie.id.startsWith('tt') ? movie.id : '')
  if (imdbId) {
    return `https://player.embedheaven.st/embed?id=${encodeURIComponent(imdbId)}&type=${isTv ? 'tv' : 'movie'}`
  }

  return ''
}

export type CinezoOptions = {
  primaryColor?: string
  secondaryColor?: string
  iconColor?: string
  autoplay?: boolean
  poster?: boolean
  chromecast?: boolean
  servericon?: boolean
  setting?: boolean
  pip?: boolean
  font?: string
  fontColor?: string
  fontSize?: number
  opacity?: number
  logoUrl?: string
  server?: string
}

function buildCinezoQueryParams(options?: CinezoOptions, isAnimeDub = false): string {
  const cleanHex = (value: string) => value.trim().replace(/^#/, '')
  const params = new URLSearchParams({
    primarycolor: cleanHex(options?.primaryColor ?? streamTheme),
    secondarycolor: cleanHex(options?.secondaryColor ?? 'c49de8'),
    iconcolor: cleanHex(options?.iconColor ?? 'ffffff'),
    autoplay: String(options?.autoplay ?? true),
    poster: String(options?.poster ?? true),
    chromecast: String(options?.chromecast ?? true),
    servericon: String(options?.servericon ?? true),
    setting: String(options?.setting ?? true),
    pip: String(options?.pip ?? true),
  })

  if (isAnimeDub) {
    params.set('dub', 'true')
  }
  if (options?.font?.trim()) {
    params.set('font', options.font.trim())
  }
  if (options?.fontColor?.trim()) {
    params.set('fontcolor', cleanHex(options.fontColor))
  }
  if (typeof options?.fontSize === 'number' && Number.isFinite(options.fontSize) && options.fontSize > 0) {
    params.set('fontsize', String(options.fontSize))
  }
  if (typeof options?.opacity === 'number' && Number.isFinite(options.opacity)) {
    const clampedOpacity = Math.min(1, Math.max(0, options.opacity))
    params.set('opacity', String(clampedOpacity))
  }
  if (options?.logoUrl?.trim()) {
    params.set('logourl', options.logoUrl.trim())
  }
  if (options?.server?.trim()) {
    params.set('server', options.server.trim())
  }

  return params.toString()
}

export function buildCinezoUrl(movie: Movie, options?: CinezoOptions): string {
  const episode = Math.max(1, movie.streamEpisode ?? 1)
  const anilistId =
    movie.anilistId ??
    (movie.id && movie.id.startsWith('anilist-')
      ? Number(movie.id.replace('anilist-', ''))
      : movie.id && movie.id.startsWith('al-')
        ? Number(movie.id.replace('al-', ''))
        : undefined)

  if ((movie.isAnime || movie.anilistId || movie.id?.startsWith('anilist-') || movie.id?.startsWith('al-')) && anilistId && !isNaN(anilistId)) {
    const query = buildCinezoQueryParams(options, movie.streamLanguage === 'dub')
    return `https://player.cinezo.live/embed/anime/${encodeURIComponent(anilistId)}/${episode}?${query}`
  }

  const idMatch = movie.id?.match(/^(?:tmdb-(?:movie|tv)-|movie-|tv-)?(\d+)$/i)
  const parsedFromId = idMatch ? Number(idMatch[1]) : undefined
  const tmdbId =
    movie.tmdbId ??
    (parsedFromId && Number.isFinite(parsedFromId) && parsedFromId > 0
      ? parsedFromId
      : undefined)
  if (!tmdbId || isNaN(tmdbId)) {
    return ''
  }

  const isExplicitMovie =
    movie.tmdbType === 'movie' ||
    /^(?:tmdb-)?movie-\d+$/i.test(movie.id || '')
  const isTv =
    movie.tmdbType === 'tv' ||
    movie.type === 'series' ||
    movie.type === 'Series' ||
    /^(?:tmdb-)?tv-\d+$/i.test(movie.id || '') ||
    (!isExplicitMovie && typeof movie.streamSeason === 'number')

  const query = buildCinezoQueryParams(options)

  if (isTv) {
    const season = Math.max(1, movie.streamSeason ?? 1)
    return `https://player.cinezo.live/embed/tv/${encodeURIComponent(tmdbId)}/${season}/${episode}?${query}`
  }

  return `https://player.cinezo.live/embed/movie/${encodeURIComponent(tmdbId)}?${query}`
}

export function buildClickHostUrl(movie: Movie): string {
  const identifier = movie.tmdbId
    ? String(movie.tmdbId)
    : movie.id && !movie.id.startsWith('anilist-') && !movie.id.startsWith('al-')
      ? movie.id
      : ''

  if (!identifier) {
    return ''
  }

  const season = movie.streamSeason ?? 1
  const episode = movie.streamEpisode ?? 1

  return `https://embed-api.clickhost.xyz/embed/anime/${encodeURIComponent(identifier)}/${encodeURIComponent(season)}/${encodeURIComponent(episode)}`
}

export type SeasonEpisode = {
  number: number
  name: string
  overview: string
  still: string
  runtime: string
  airDate?: string
}

export async function fetchSeasonEpisodes(
  tmdbId: number,
  season: number,
): Promise<SeasonEpisode[]> {
  try {
    const response = await fetch(`/api/tmdb-episodes?tmdbId=${tmdbId}&season=${season}`)
    const body = (await response.json()) as { Response?: string; episodes?: SeasonEpisode[] }

    if (!response.ok || body.Response === 'False') {
      return []
    }

    return body.episodes ?? []
  } catch {
    return []
  }
}

export type TvSeasonInfo = {
  season: number
  episodeCount: number
  name?: string
}

/** Accurate season list for a TV id (from TMDB) so the season dropdown and
 * per-season episode counts are real, not guessed. */
export async function fetchTvSeasons(tmdbId: number): Promise<TvSeasonInfo[]> {
  try {
    const response = await fetch(`/api/tmdb-episodes?action=seasons&tmdbId=${tmdbId}`)
    const body = (await response.json()) as {
      Response?: string
      seasons?: TvSeasonInfo[]
    }

    if (!response.ok || body.Response === 'False') {
      return []
    }

    return body.seasons ?? []
  } catch {
    return []
  }
}

export type DramaRails = {
  kDrama: Movie[]
  cDrama: Movie[]
  newReleases: Movie[]
  romCom: Movie[]
}

const emptyDramaRails: DramaRails = {
  kDrama: [],
  cDrama: [],
  newReleases: [],
  romCom: [],
}

// Full-catalog TMDB title search (movies + TV). Results carry a tmdbId (no
// AniList id), so they play through the TMDB player.
export async function searchTmdb(query: string): Promise<Movie[]> {
  const trimmed = query.trim()
  if (!trimmed) {
    return []
  }
  try {
    const response = await fetch(
      `/api/tmdb-drama?action=search&query=${encodeURIComponent(trimmed)}`,
    )
    const body = (await response.json()) as { Response?: string; results?: Movie[] }
    if (!response.ok || body.Response === 'False') {
      return []
    }
    return body.results ?? []
  } catch {
    return []
  }
}

// Content for the PIN-locked "Lord" profile — a mature ADULT-ANIMATION theme
// (non-explicit) built from TMDB's animation catalog. Returns a hero-friendly
// flat list plus categorized rails.
export type LordRail = { title: string; items: Movie[] }

export async function fetchMatureCollection(): Promise<{
  movies: Movie[]
  rails: LordRail[]
}> {
  try {
    const response = await fetch('/api/tmdb-drama?action=mature')
    const body = (await response.json()) as {
      Response?: string
      results?: Movie[]
      rails?: LordRail[]
    }
    if (!response.ok || body.Response === 'False') {
      return { movies: [], rails: [] }
    }
    // Guard against a non-array rails shape (e.g. the drama endpoint's object).
    const rails = Array.isArray(body.rails) ? body.rails : []
    return { movies: body.results ?? [], rails }
  } catch {
    return { movies: [], rails: [] }
  }
}

export async function fetchKoreanChineseDramas(): Promise<{
  list: Movie[]
  rails: DramaRails
}> {
  try {
    const response = await fetch('/api/tmdb-drama')
    const body = (await response.json()) as {
      Response?: string
      results?: Movie[]
      rails?: DramaRails
    }

    if (!response.ok || body.Response === 'False') {
      return { list: [], rails: emptyDramaRails }
    }

    return { list: body.results ?? [], rails: body.rails ?? emptyDramaRails }
  } catch {
    return { list: [], rails: emptyDramaRails }
  }
}

export function buildStreamUrl(
  movie: Movie,
  provider: StreamProvider = defaultStreamProvider,
) {
  // 1. Explicit PHub 3 / Eporner videos
  if (
    !movie.tmdbId &&
    (movie.label === 'PHub 3' ||
      movie.id.startsWith('phub3-') ||
      (movie.hentaiSlug && movie.hentaiSlug.startsWith('phub3-')) ||
      provider === 'eporner' ||
      movie.embedUrl?.includes('eporner.com'))
  ) {
    if (movie.embedUrl) {
      return movie.embedUrl
    }
    const cleanSlug = movie.hentaiSlug?.replace(/^phub3-/, '') || movie.id.replace(/^phub3-/, '')
    return `https://www.eporner.com/embed/${cleanSlug}/`
  }

  // 1a2. Explicit PHub 4 videos (`phub4-*`)
  if (
    !movie.tmdbId &&
    (movie.label === 'PHub 4' ||
      movie.type === 'PHub 4 Video' ||
      movie.id.startsWith('phub4-') ||
      (movie.hentaiSlug && movie.hentaiSlug.startsWith('phub4-')) ||
      provider === 'phub4' ||
      movie.embedUrl?.includes('pornapi.sbs/?vl_embed='))
  ) {
    const appId =
      (typeof import.meta !== 'undefined' &&
        ((import.meta as any).env?.VITE_PHUB4_APP_ID || (import.meta as any).env?.PHUB4_APP_ID)) ||
      (typeof process !== 'undefined' &&
        (process.env?.VITE_PHUB4_APP_ID || process.env?.PHUB4_APP_ID)) ||
      ''
    const withApp = (rawUrl: string) => {
      const cleanApp = String(appId || '').trim()
      if (!cleanApp || rawUrl.includes('app=')) return rawUrl
      return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}app=${encodeURIComponent(cleanApp)}`
    }
    if (movie.embedUrl) {
      return withApp(movie.embedUrl)
    }
    const cleanSlug = (movie.hentaiSlug || movie.id).replace(/^phub4-/, '')
    return withApp(`https://pornapi.sbs/?vl_embed=${encodeURIComponent(cleanSlug)}`)
  }

  // 1b. Explicit AdultEmbed / PHub 1 API videos (`ae-*`) must take precedence before legacy `phub1-*`
  const isAdultEmbedItem =
    !movie.tmdbId &&
    (movie.label === 'AdultEmbed' ||
      movie.type === 'AdultEmbed Video' ||
      movie.type === 'PHub 1 Video' ||
      movie.id.startsWith('ae-') ||
      (movie.hentaiSlug && movie.hentaiSlug.startsWith('ae-')) ||
      provider === 'adultembed' ||
      movie.embedUrl?.includes('adultembed.com/player') ||
      movie.embedUrl?.includes('pornalizer.app/player'))

  if (isAdultEmbedItem) {
    if (movie.embedUrl) {
      return movie.embedUrl
    }
    const cleanSlug = movie.hentaiSlug?.replace(/^ae-/, '') || movie.id.replace(/^ae-/, '')
    return `https://adultembed.com/player/embed/${cleanSlug}/`
  }

  // 1c. Legacy PHub 1 player videos
  if (
    !movie.tmdbId &&
    (movie.label === 'PHub 1' ||
      movie.id.startsWith('phub1-') ||
      (movie.hentaiSlug && movie.hentaiSlug.startsWith('phub1-')) ||
      provider === 'phubplay' ||
      movie.embedUrl?.includes('phub1-player'))
  ) {
    if (movie.embedUrl && !movie.embedUrl.includes('upload18.net')) {
      return movie.embedUrl
    }
    const poster = movie.poster || movie.hero || ''
    return `/phub1-player.html?title=${encodeURIComponent(movie.title)}&poster=${encodeURIComponent(poster)}`
  }

  // 2. Explicit PHub 2 videos
  if (
    !movie.tmdbId &&
    (movie.label === 'PHub' ||
      movie.label === 'PHub 2' ||
      movie.id.startsWith('phub-') ||
      movie.id.startsWith('phub2-') ||
      (movie.hentaiSlug && (movie.hentaiSlug.startsWith('phub-') || movie.hentaiSlug.startsWith('phub2-'))))
  ) {
    if (provider === 'upload18' || movie.embedUrl?.includes('upload18.net') || movie.embedUrl?.includes('xvidapi') || movie.label === 'PHub 2' || movie.id.startsWith('phub2-')) {
      if (movie.embedUrl && (movie.embedUrl.includes('upload18.net') || movie.embedUrl.includes('xvidapi'))) {
        return movie.embedUrl
      }
      const cleanSlug = (movie.hentaiSlug || movie.id).replace(/^(?:phub1?|phub2?|phub3)-/, '')
      return `https://upload18.net/play/index/xvidapi-${cleanSlug}`
    }
    if (movie.embedUrl && !movie.embedUrl.includes('upload18.net')) {
      return movie.embedUrl
    }
    const cleanSlug = (movie.hentaiSlug || movie.id).replace(/^(?:phub1?|phub2?|phub3)-/, '')
    return `https://upload18.net/play/index/xvidapi-${cleanSlug}`
  }

  // 3. Explicit JAV videos
  if (!movie.tmdbId && (movie.isJav || movie.label === 'JAV' || movie.id.startsWith('jav-') || (movie.hentaiSlug && movie.hentaiSlug.startsWith('jav-')))) {
    if (movie.embedUrl) {
      return movie.embedUrl
    }
    const cleanSlug = movie.hentaiSlug?.replace(/^jav-/, '') || movie.id.replace(/^jav-/, '')
    return `https://server.apijav.com/?mvapm_embed=${cleanSlug}`
  }

  if (
    !movie.tmdbId &&
    (movie.isHentaiOcean ||
      (movie.hentaiSlug && movie.hentaiSlug.startsWith('hentaiocean-')) ||
      (movie.embedUrl && (movie.embedUrl.includes('hentaiocean.com') || movie.embedUrl.includes('sex-api.com'))))
  ) {
    let rawUrl = ''
    if (movie.hentaiEpisodes && movie.hentaiEpisodes.length > 0) {
      const targetEpNum = movie.streamEpisode ?? 1
      const targetEp =
        movie.hentaiEpisodes.find((ep) => ep.episodeNumber === targetEpNum) ||
        movie.hentaiEpisodes[0]
      if (targetEp?.embedUrl) {
        rawUrl = targetEp.embedUrl
      }
    }
    if (!rawUrl && movie.embedUrl) {
      rawUrl = movie.embedUrl
    }
    if (!rawUrl) {
      const slug = movie.hentaiSlug || movie.id.replace(/^hentaiocean-/, '')
      rawUrl = `https://hentaiocean.com/embed/${slug}?la=1`
    }

    if (
      movie.isJav ||
      rawUrl.includes('apijav.com') ||
      movie.label === 'PHub' ||
      movie.label === 'PHub 2' ||
      movie.label === 'PHub 3' ||
      movie.id.startsWith('phub-') ||
      movie.id.startsWith('phub2-') ||
      movie.id.startsWith('phub3-') ||
      rawUrl.includes('upload18.net') ||
      rawUrl.includes('sex-api.com') ||
      rawUrl.includes('porn-api.com') ||
      rawUrl.includes('xvidapi')
    ) {
      return rawUrl
    }

    const laValue = movie.streamLanguage === 'dub' ? '2' : '1'
    if (rawUrl.includes('la=')) {
      return rawUrl.replace(/la=[^&]+/, `la=${laValue}`)
    }
    const separator = rawUrl.includes('?') ? '&' : '?'
    return `${rawUrl}${separator}la=${laValue}`
  }

  if (
    provider === 'upload18' &&
    !movie.tmdbId &&
    (movie.id.startsWith('phub') || movie.label?.startsWith('PHub') || movie.type === 'PHub Video' || movie.hentaiSlug?.includes('phub') || movie.hentaiSlug?.includes('xvidapi'))
  ) {
    if (movie.embedUrl && (movie.embedUrl.includes('upload18.net') || movie.embedUrl.includes('xvidapi'))) {
      return movie.embedUrl
    }
    const slug = (movie.hentaiSlug || movie.id).replace(/^(?:phub2?|phub3)-/, '')
    return `https://upload18.net/play/index/xvidapi-${slug}`
  }

  if (provider === 'bingeapi') {
    return buildBingeApiUrl(movie)
  }

  if (provider === 'vidrift') {
    return buildVidRiftUrl(movie)
  }

  if (provider === 'clickhost') {
    return buildClickHostUrl(movie)
  }

  if (provider === 'megaplay' || provider === 'megabuzz') {
    // AniList-native anime servers (the app carries no HiAnime/TMDB id for
    // anime), both sub/dub aware and keyed by the AniList id + episode:
    //   MegaPlay -> https://vidnest.fun/anime/{anilistId}/{ep}/{sub|dub}
    //   MegaBuzz -> https://megaplay.buzz/stream/ani/{anilistId}/{ep}/{sub|dub}
    // MegaBuzz needs a referer (see the iframe's referrerPolicy in WatchScreen).
    const anilistId =
      movie.anilistId ||
      (movie.id && movie.id.startsWith('anilist-')
        ? Number(movie.id.replace('anilist-', ''))
        : movie.id && movie.id.startsWith('al-')
          ? Number(movie.id.replace('al-', ''))
          : undefined)

    if (!anilistId || isNaN(anilistId)) {
      return ''
    }
    const ep = movie.streamEpisode ?? 1
    const language = movie.streamLanguage === 'dub' ? 'dub' : 'sub'
    return provider === 'megabuzz'
      ? `https://megaplay.buzz/stream/ani/${anilistId}/${ep}/${language}`
      : `https://vidnest.fun/anime/${anilistId}/${ep}/${language}`
  }

  if (provider === 'megavid') {
    return buildMegaVidUrl(movie)
  }

  if (provider === 'primesrc') {
    return buildPrimeSrcUrl(movie)
  }

  if (provider === 'cinesrc') {
    return buildCineSrcUrl(movie)
  }

  if (provider === 'vidcore') {
    return buildVidCoreUrl(movie)
  }

  if (provider === 'autoembed') {
    return buildAutoEmbedUrl(movie)
  }

  if (provider === 'vsembed') {
    return buildVSEmbedUrl(movie)
  }

  if (provider === 'vidsrcbuzz') {
    return buildVidSrcBuzzUrl(movie)
  }

  if (provider === 'embedwave') {
    return buildEmbedWaveUrl(movie)
  }

  if (provider === 'embedmaster') {
    return buildEmbedMasterUrl(movie)
  }

  if (provider === 'nhdapi') {
    return buildNhdUrl(movie)
  }

  if (provider === 'yenime') {
    return buildYenimeUrl(movie)
  }

  if (provider === '2embed') {
    return build2EmbedAnimeUrl(movie)
  }

  if (provider === 'vidsrcsh') {
    return buildVidSrcShUrl(movie)
  }

  if (provider === 'vidora') {
    return buildVidoraUrl(movie)
  }

  if (provider === 'vidbolt') {
    return buildVidBoltUrl(movie)
  }

  if (provider === 'embedheaven') {
    return buildEmbedHeavenUrl(movie)
  }

  if (provider === 'cinezo') {
    return buildCinezoUrl(movie)
  }

  if (provider === 'rivestream') {
    return buildRivestreamUrl(movie)
  }

  if (provider === 'multiembed-vip') {
    return buildSuperEmbedPlayerUrl(movie, superEmbedVipPreferredServer)
  }

  if (provider === 'vidsync') {
    return buildVidsyncUrl(movie)
  }

  return buildBingeApiUrl(movie) || buildVidSrcShUrl(movie)
}
