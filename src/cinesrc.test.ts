import { describe, expect, it } from 'vitest'
import {
  build2EmbedAnimeUrl,
  buildBingeApiUrl,
  buildCinezoUrl,
  buildEmbedHeavenUrl,
  buildRivestreamUrl,
  buildStreamUrl,
  buildVidBoltUrl,
  buildVidoraUrl,
  buildVidSrcShUrl,
  defaultStreamProvider,
  isStreamProvider,
  streamProviderOptions,
} from './tmdb'
import type { Movie } from './omdb'

describe('CineSrc server integration', () => {
  it('includes CineSrc in streamProviderOptions', () => {
    const cinesrcOption = streamProviderOptions.find((p) => p.id === 'cinesrc')
    expect(cinesrcOption).toBeDefined()
    expect(cinesrcOption?.name).toBe('CineSrc')
    expect(cinesrcOption?.logo).toBe('CS')
  })

  it('builds valid CineSrc embed URL for a movie', () => {
    const movie: Movie = {
      id: 'movie-1084242',
      tmdbId: 1084242,
      tmdbType: 'movie',
      rank: 1,
      title: 'Sample Movie',
      logoTitle: 'Sample Movie',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Action', 'Thriller'],
      year: '2026',
      runtime: '120 min',
      rating: '8.5',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'A test movie synopsis',
      cast: [],
      director: 'Director',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const url = buildStreamUrl(movie, 'cinesrc')
    expect(url).toBe('https://cinesrc.st/embed/movie/1084242?color=%2347A8FF')
  })

  it('builds valid CineSrc embed URL for a TV show with season and episode', () => {
    const tvShow: Movie = {
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      streamSeason: 2,
      streamEpisode: 5,
      rank: 1,
      title: 'Breaking Bad',
      logoTitle: 'Breaking Bad',
      label: 'TV Series',
      type: 'Series',
      genres: ['Crime', 'Drama'],
      year: '2008',
      runtime: '45 min',
      rating: '9.5',
      maturity: 'TV-MA',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'TV synopsis',
      cast: [],
      director: 'Vince Gilligan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const url = buildStreamUrl(tvShow, 'cinesrc')
    expect(url).toBe('https://cinesrc.st/embed/tv/1396?s=2&e=5&color=%2347A8FF&autonext=true&autoskip=true')
  })

  it('defaults season and episode to 1 for TV shows when not provided', () => {
    const tvShow: Movie = {
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      rank: 1,
      title: 'Breaking Bad',
      logoTitle: 'Breaking Bad',
      label: 'TV Series',
      type: 'Series',
      genres: ['Crime', 'Drama'],
      year: '2008',
      runtime: '45 min',
      rating: '9.5',
      maturity: 'TV-MA',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'TV synopsis',
      cast: [],
      director: 'Vince Gilligan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const url = buildStreamUrl(tvShow, 'cinesrc')
    expect(url).toBe('https://cinesrc.st/embed/tv/1396?s=1&e=1&color=%2347A8FF&autonext=true&autoskip=true')
  })

  it('includes BingeAPI as default server in streamProviderOptions', () => {
    expect(defaultStreamProvider).toBe('bingeapi')
    expect(isStreamProvider('bingeapi')).toBe(true)
    const bingeOption = streamProviderOptions.find((p) => p.id === 'bingeapi')
    expect(bingeOption).toBeDefined()
    expect(bingeOption?.name).toBe('BingeAPI')
    expect(bingeOption?.logo).toBe('BA')
  })

  it('builds valid BingeAPI embed URL for TMDB and IMDb movies', () => {
    const tmdbMovie: Movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie',
      rank: 1,
      title: 'Inception',
      logoTitle: 'Inception',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Sci-Fi'],
      year: '2010',
      runtime: '148 min',
      rating: '8.8',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'A test movie synopsis',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const imdbMovie: Movie = {
      ...tmdbMovie,
      id: 'tt1375666',
      tmdbId: undefined,
    }

    expect(buildBingeApiUrl(tmdbMovie)).toBe(
      'https://bingeapi.st/embed/movie/27205?autoplay=1&color=47A8FF&theme=dark&episodes=0&next=0&right_click=0',
    )
    expect(buildStreamUrl(tmdbMovie, 'bingeapi')).toBe(
      'https://bingeapi.st/embed/movie/27205?autoplay=1&color=47A8FF&theme=dark&episodes=0&next=0&right_click=0',
    )
    expect(buildStreamUrl(imdbMovie, 'bingeapi')).toBe(
      'https://bingeapi.st/embed/movie/tt1375666?autoplay=1&color=47A8FF&theme=dark&episodes=0&next=0&right_click=0',
    )
  })

  it('builds valid BingeAPI embed URL for TV shows and clamps season/episode >= 1', () => {
    const tvShow: Movie = {
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      streamSeason: 2,
      streamEpisode: 5,
      rank: 1,
      title: 'Breaking Bad',
      logoTitle: 'Breaking Bad',
      label: 'TV Series',
      type: 'Series',
      genres: ['Drama'],
      year: '2008',
      runtime: '45 min',
      rating: '9.5',
      maturity: 'TV-MA',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'TV synopsis',
      cast: [],
      director: 'Vince Gilligan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const specialTvShow: Movie = {
      ...tvShow,
      id: 'tt0903747',
      tmdbId: undefined,
      streamSeason: 0,
      streamEpisode: 0,
    }

    expect(buildStreamUrl(tvShow, 'bingeapi')).toBe(
      'https://bingeapi.st/embed/tv/1396/2/5?autoplay=1&color=47A8FF&theme=dark&episodes=0&next=0&right_click=0',
    )
    expect(buildStreamUrl(specialTvShow, 'bingeapi')).toBe(
      'https://bingeapi.st/embed/tv/tt0903747/1/1?autoplay=1&color=47A8FF&theme=dark&episodes=0&next=0&right_click=0',
    )
  })

  it('includes VidSrc.sh in streamProviderOptions and builds movie/TV URLs', () => {
    expect(isStreamProvider('vidsrcsh')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'vidsrcsh')
    expect(option).toBeDefined()
    expect(option?.name).toBe('VidSrc.sh')
    expect(option?.logo).toBe('VSH')

    const tmdbMovie: Movie = {
      id: 'movie-68721',
      tmdbId: 68721,
      tmdbType: 'movie',
      rank: 1,
      title: 'Iron Man 3',
      logoTitle: 'Iron Man 3',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Action'],
      year: '2013',
      runtime: '130 min',
      rating: '7.1',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'Shane Black',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const imdbMovie: Movie = { ...tmdbMovie, id: 'tt1300854', tmdbId: undefined }
    const tmdbTv: Movie = {
      ...tmdbMovie,
      id: 'tv-1399',
      tmdbId: 1399,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 1,
      streamEpisode: 1,
    }
    const imdbTv: Movie = {
      ...tmdbTv,
      id: 'tt0944947',
      tmdbId: undefined,
      streamSeason: 0,
      streamEpisode: 0,
    }

    expect(buildVidSrcShUrl(tmdbMovie)).toBe('https://vidsrc.sh/embed/movie/68721?autoplay=1')
    expect(buildStreamUrl(imdbMovie, 'vidsrcsh')).toBe('https://vidsrc.sh/embed/movie/tt1300854?autoplay=1')
    expect(buildStreamUrl(tmdbTv, 'vidsrcsh')).toBe('https://vidsrc.sh/embed/tv/1399/1/1?autoplay=1&autonext=1')
    expect(buildStreamUrl(imdbTv, 'vidsrcsh')).toBe('https://vidsrc.sh/embed/tv/tt0944947/1/1?autoplay=1&autonext=1')
  })

  it('includes Vidora in streamProviderOptions and builds movie, TV, and anime MAL URLs', () => {
    expect(isStreamProvider('vidora')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'vidora')
    expect(option).toBeDefined()
    expect(option?.name).toBe('Vidora')
    expect(option?.logo).toBe('VD')

    const movie: Movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie',
      rank: 1,
      title: 'Inception',
      logoTitle: 'Inception',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Sci-Fi'],
      year: '2010',
      runtime: '148 min',
      rating: '8.8',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const tv: Movie = {
      ...movie,
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 2,
      streamEpisode: 5,
    }
    const animeSub: Movie = {
      ...movie,
      id: 'anilist-16498',
      tmdbId: undefined,
      anilistId: 16498,
      malId: 16498,
      isAnime: true,
      streamEpisode: 1,
      streamLanguage: 'sub',
    }
    const animeDub: Movie = {
      ...animeSub,
      streamEpisode: 3,
      streamLanguage: 'dub',
    }

    expect(buildVidoraUrl(movie)).toBe('https://vidora.ac/movie/27205')
    expect(buildStreamUrl(movie, 'vidora')).toBe('https://vidora.ac/movie/27205')
    expect(buildStreamUrl(tv, 'vidora')).toBe('https://vidora.ac/tv/1396/2/5')
    expect(buildStreamUrl(animeSub, 'vidora')).toBe('https://vidora.ac/anime/16498/1/sub?fallback=true')
    expect(buildStreamUrl(animeDub, 'vidora')).toBe('https://vidora.ac/anime/16498/3/dub?fallback=true')
  })

  it('includes VidBolt in streamProviderOptions and builds movie, TV, and anime AniList URLs', () => {
    expect(isStreamProvider('vidbolt')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'vidbolt')
    expect(option).toBeDefined()
    expect(option?.name).toBe('VidBolt')
    expect(option?.logo).toBe('VBL')

    const movie: Movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie',
      rank: 1,
      title: 'Inception',
      logoTitle: 'Inception',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Sci-Fi'],
      year: '2010',
      runtime: '148 min',
      rating: '8.8',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const tv: Movie = {
      ...movie,
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 2,
      streamEpisode: 5,
    }
    const anime: Movie = {
      ...movie,
      id: 'anilist-16498',
      tmdbId: undefined,
      anilistId: 16498,
      isAnime: true,
      streamEpisode: 3,
    }

    expect(buildVidBoltUrl(movie)).toBe('https://vidbolt.xyz/movie/27205')
    expect(buildStreamUrl(movie, 'vidbolt')).toBe('https://vidbolt.xyz/movie/27205')
    expect(buildStreamUrl(tv, 'vidbolt')).toBe('https://vidbolt.xyz/tv/1396/2/5')
    expect(buildStreamUrl(anime, 'vidbolt')).toBe('https://vidbolt.xyz/anime/16498/3')
    expect(
      buildVidBoltUrl({ ...anime, id: 'al-21', anilistId: undefined, streamEpisode: 0 }),
    ).toBe('https://vidbolt.xyz/anime/21/1')
    expect(
      buildVidBoltUrl({ ...movie, id: 'movie-1007757', tmdbId: undefined, streamSeason: 1 }),
    ).toBe('https://vidbolt.xyz/movie/1007757')
    expect(
      buildVidBoltUrl({ ...tv, id: 'tmdb-tv-1399', tmdbId: undefined, streamSeason: 1, streamEpisode: 1 }),
    ).toBe('https://vidbolt.xyz/tv/1399/1/1')
  })

  it('includes EmbedHeaven in streamProviderOptions and builds movie, TV, anime, and legacy IMDb URLs', () => {
    expect(isStreamProvider('embedheaven')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'embedheaven')
    expect(option).toBeDefined()
    expect(option?.name).toBe('EmbedHeaven')
    expect(option?.logo).toBe('EH')

    const movie: Movie = {
      id: 'movie-550',
      tmdbId: 550,
      tmdbType: 'movie',
      rank: 1,
      title: 'Fight Club',
      logoTitle: 'Fight Club',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Drama'],
      year: '1999',
      runtime: '139 min',
      rating: '8.8',
      maturity: 'R',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'David Fincher',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const tv: Movie = {
      ...movie,
      id: 'tv-108978',
      tmdbId: 108978,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 1,
      streamEpisode: 1,
    }
    const anime: Movie = {
      ...movie,
      id: 'anilist-21',
      tmdbId: undefined,
      anilistId: 21,
      isAnime: true,
      streamEpisode: 1,
    }
    const legacyImdb: Movie = {
      ...movie,
      id: 'tt0137523',
      tmdbId: undefined,
      imdbId: 'tt0137523',
    }

    expect(buildEmbedHeavenUrl(movie)).toBe('https://player.embedheaven.st/movie/550')
    expect(buildStreamUrl(movie, 'embedheaven')).toBe('https://player.embedheaven.st/movie/550')
    expect(buildStreamUrl(tv, 'embedheaven')).toBe('https://player.embedheaven.st/tv/108978/1/1')
    expect(buildStreamUrl(anime, 'embedheaven')).toBe('https://player.embedheaven.st/anime/21/1')
    expect(buildStreamUrl(legacyImdb, 'embedheaven')).toBe('https://player.embedheaven.st/embed?id=tt0137523&type=movie')
  })

  it('includes Cinezo in streamProviderOptions and builds movie, TV, and anime sub/dub URLs', () => {
    expect(isStreamProvider('cinezo')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'cinezo')
    expect(option).toBeDefined()
    expect(option?.name).toBe('Cinezo')
    expect(option?.logo).toBe('CZ')

    const movie: Movie = {
      id: 'movie-550',
      tmdbId: 550,
      tmdbType: 'movie',
      rank: 1,
      title: 'Fight Club',
      logoTitle: 'Fight Club',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Drama'],
      year: '1999',
      runtime: '139 min',
      rating: '8.8',
      maturity: 'R',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'David Fincher',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const tv: Movie = {
      ...movie,
      id: 'tv-1399',
      tmdbId: 1399,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 1,
      streamEpisode: 1,
    }
    const animeSub: Movie = {
      ...movie,
      id: 'anilist-16498',
      tmdbId: undefined,
      anilistId: 16498,
      isAnime: true,
      streamEpisode: 4,
      streamLanguage: 'sub',
    }
    const animeDub: Movie = {
      ...animeSub,
      streamLanguage: 'dub',
    }

    const movieUrl = new URL(buildCinezoUrl(movie))
    expect(movieUrl.origin + movieUrl.pathname).toBe('https://player.cinezo.live/embed/movie/550')
    expect(movieUrl.searchParams.get('primarycolor')).toBe('47A8FF')
    expect(movieUrl.searchParams.get('secondarycolor')).toBe('c49de8')
    expect(movieUrl.searchParams.get('iconcolor')).toBe('ffffff')
    expect(movieUrl.searchParams.get('autoplay')).toBe('true')
    expect(movieUrl.searchParams.get('poster')).toBe('true')
    expect(movieUrl.searchParams.get('chromecast')).toBe('true')
    expect(movieUrl.searchParams.get('servericon')).toBe('true')
    expect(movieUrl.searchParams.get('setting')).toBe('true')
    expect(movieUrl.searchParams.get('pip')).toBe('true')

    expect(buildStreamUrl(movie, 'cinezo')).toBe(movieUrl.toString())

    const tvUrl = new URL(buildStreamUrl(tv, 'cinezo'))
    expect(tvUrl.origin + tvUrl.pathname).toBe('https://player.cinezo.live/embed/tv/1399/1/1')

    const animeSubUrl = new URL(buildStreamUrl(animeSub, 'cinezo'))
    expect(animeSubUrl.origin + animeSubUrl.pathname).toBe('https://player.cinezo.live/embed/anime/16498/4')
    expect(animeSubUrl.searchParams.get('dub')).toBeNull()

    const animeDubUrl = new URL(buildStreamUrl(animeDub, 'cinezo'))
    expect(animeDubUrl.origin + animeDubUrl.pathname).toBe('https://player.cinezo.live/embed/anime/16498/4')
    expect(animeDubUrl.searchParams.get('dub')).toBe('true')

    const al21Url = new URL(buildCinezoUrl({ ...animeSub, id: 'al-21', anilistId: undefined, streamEpisode: 0 }))
    expect(al21Url.origin + al21Url.pathname).toBe('https://player.cinezo.live/embed/anime/21/1')

    const customUrl = new URL(
      buildCinezoUrl(movie, {
        primaryColor: '#e8b86d',
        font: 'Roboto',
        fontColor: '#e8b86d',
        fontSize: 20,
        opacity: 0.8,
        logoUrl: 'https://example.com/logo.png',
        server: 'hindi',
      }),
    )
    expect(customUrl.searchParams.get('primarycolor')).toBe('e8b86d')
    expect(customUrl.searchParams.get('font')).toBe('Roboto')
    expect(customUrl.searchParams.get('fontcolor')).toBe('e8b86d')
    expect(customUrl.searchParams.get('fontsize')).toBe('20')
    expect(customUrl.searchParams.get('opacity')).toBe('0.8')
    expect(customUrl.searchParams.get('logourl')).toBe('https://example.com/logo.png')
    expect(customUrl.searchParams.get('server')).toBe('hindi')
  })

  it('includes Rivestream in streamProviderOptions and builds movie/TV embed URLs', () => {
    expect(isStreamProvider('rivestream')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === 'rivestream')
    expect(option).toBeDefined()
    expect(option?.name).toBe('Rivestream')
    expect(option?.logo).toBe('RS')

    const movie: Movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie',
      rank: 1,
      title: 'Inception',
      logoTitle: 'Inception',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Sci-Fi'],
      year: '2010',
      runtime: '148 min',
      rating: '8.8',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Movie synopsis',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }
    const tv: Movie = {
      ...movie,
      id: 'tv-1396',
      tmdbId: 1396,
      tmdbType: 'tv',
      type: 'Series',
      streamSeason: 2,
      streamEpisode: 5,
    }

    expect(buildRivestreamUrl(movie)).toBe('https://www.rivestream.app/embed?type=movie&id=27205')
    expect(buildStreamUrl(movie, 'rivestream')).toBe('https://www.rivestream.app/embed?type=movie&id=27205')
    expect(buildStreamUrl(tv, 'rivestream')).toBe('https://www.rivestream.app/embed?type=tv&id=1396&season=2&episode=5')
  })

  it('builds valid NHD embed URL for a movie and TV show', () => {
    const movie: Movie = {
      id: 'movie-666243',
      tmdbId: 666243,
      tmdbType: 'movie',
      rank: 1,
      title: 'Sample Movie',
      logoTitle: 'Sample Movie',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Action'],
      year: '2026',
      runtime: '120 min',
      rating: '8.5',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'A test movie synopsis',
      cast: [],
      director: 'Director',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const movieUrl = buildStreamUrl(movie, 'nhdapi')
    expect(movieUrl).toContain('https://nhdapi.com/movie/666243')

    const tvShow: Movie = {
      ...movie,
      id: 'tv-94997',
      tmdbId: 94997,
      tmdbType: 'tv',
      streamSeason: 2,
      streamEpisode: 3,
    }

    const tvUrl = buildStreamUrl(tvShow, 'nhdapi')
    expect(tvUrl).toContain('https://nhdapi.com/tv/94997/2/3')
  })

  it('includes 2Embed in streamProviderOptions and builds AniList and MAL endpoints with optional autoplay', () => {
    expect(isStreamProvider('2embed')).toBe(true)
    const option = streamProviderOptions.find((p) => p.id === '2embed')
    expect(option).toBeDefined()
    expect(option?.name).toBe('2Embed')
    expect(option?.logo).toBe('2E')

    const baseAnime: Movie = {
      id: 'anilist-16498',
      anilistId: 16498,
      malId: 16498,
      isAnime: true,
      streamEpisode: 3,
      rank: 1,
      title: 'Attack on Titan',
      logoTitle: 'Attack on Titan',
      label: 'Anime',
      type: 'Anime',
      genres: ['Action', 'Anime'],
      year: '2013',
      runtime: '24 min',
      rating: '9.0',
      maturity: 'TV-MA',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Anime synopsis',
      cast: [],
      director: '',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    // AniList endpoint (with autoplay default & without autoplay)
    expect(buildStreamUrl(baseAnime, '2embed')).toBe(
      'https://2embed.stream/anime/16498/3/play?autoplay=true',
    )
    expect(build2EmbedAnimeUrl(baseAnime, { autoplay: false })).toBe(
      'https://2embed.stream/anime/16498/3/play',
    )

    // MyAnimeList endpoint when explicitly preferred or when AniList ID is absent
    const malAnime: Movie = {
      ...baseAnime,
      id: 'mal-5114',
      anilistId: undefined,
      malId: 5114,
      streamEpisode: 4,
    }
    expect(buildStreamUrl(malAnime, '2embed')).toBe(
      'https://2embed.stream/anime/stream?id=5114&e=4&type=MAL_ID&autoplay=true',
    )
    expect(build2EmbedAnimeUrl(malAnime, { autoplay: false })).toBe(
      'https://2embed.stream/anime/stream?id=5114&e=4&type=MAL_ID',
    )
    expect(
      build2EmbedAnimeUrl({ ...baseAnime, malId: 5114 }, { preferMal: true, autoplay: true }),
    ).toBe('https://2embed.stream/anime/stream?id=5114&e=3&type=MAL_ID&autoplay=true')

    // Clamps episode <= 0 to 1 and parses al- / anilist- prefixes
    expect(
      build2EmbedAnimeUrl({ ...baseAnime, id: 'al-21', anilistId: undefined, malId: undefined, streamEpisode: 0 }),
    ).toBe('https://2embed.stream/anime/21/1/play?autoplay=true')
  })

  it('correctly distinguishes admin main account from regular accounts', async () => {
    const { isMainAccount, MAIN_ACCOUNT_EMAIL } = await import('./accounts-api')
    expect(isMainAccount(MAIN_ACCOUNT_EMAIL)).toBe(true)
    expect(isMainAccount('user@example.com')).toBe(false)
    expect(isMainAccount(null)).toBe(false)
    expect(isMainAccount(undefined)).toBe(false)
  })
})
