import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LoginScreen,
  LordScreen,
  WatchScreen,
  formatYtCompactViews,
  formatYtRelativeTime,
} from './App'
import { MAIN_ACCOUNT_EMAIL } from './accounts-api'

describe('Porn, Indian, Adult tabs, YouTube Home UI, and Account Server Rename', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({}),
        }),
      ),
    )
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('formats view counts and relative timestamps in YouTube style', () => {
    expect(formatYtCompactViews(1_300_000)).toBe('1.3M')
    expect(formatYtCompactViews(340_000)).toBe('340K')
    expect(formatYtCompactViews(1_900_000)).toBe('1.9M')
    expect(formatYtCompactViews(2_000_000)).toBe('2M')
    expect(formatYtCompactViews(950)).toBe('950')

    const sixDaysAgo = new Date(Date.now() - 6 * 86_400 * 1000).toISOString()
    expect(formatYtRelativeTime(sixDaysAgo)).toBe('6d ago')
  })

  it('renders YouTube grid layout across Porn, Indian, and Adult tabs without PHub 1/2/3/4 names', async () => {
    const onPlay = vi.fn()
    const onBack = vi.fn()
    const onToggleSave = vi.fn()

    const { container, rerender } = render(
      <LordScreen
        movies={[]}
        rails={[]}
        loading={false}
        activeTab="phub2"
        onPlay={onPlay}
        onBack={onBack}
        onToggleSave={onToggleSave}
      />,
    )

    expect(screen.queryByText('AdultEmbed')).not.toBeInTheDocument()
    expect(screen.queryByText('PHub 1')).not.toBeInTheDocument()
    expect(screen.queryByText('PHub 2')).not.toBeInTheDocument()
    expect(screen.queryByText('PHub 3')).not.toBeInTheDocument()
    expect(screen.queryByText('PHub 4')).not.toBeInTheDocument()
    expect(screen.getAllByText('Porn').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Indian').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Adult').length).toBeGreaterThanOrEqual(1)

    const root = container.querySelector('.lord-screen')
    expect(root).toHaveClass('is-yt-phub')

    expect(container.querySelector('.yt-phub-container')).toBeInTheDocument()
    expect(container.querySelector('.yt-chips-scroller')).toBeInTheDocument()
    expect(container.querySelector('.yt-home-grid')).toBeInTheDocument()
    const cards = container.querySelectorAll('.yt-home-card')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards[0].querySelector('.yt-home-thumb-wrap')).toBeInTheDocument()
    expect(cards[0].querySelector('.yt-home-avatar')).toBeInTheDocument()
    expect(cards[0].querySelector('.yt-home-title')).toBeInTheDocument()
    expect(cards[0].querySelector('.yt-home-channel')).toBeInTheDocument()
    expect(cards[0].querySelector('.yt-home-more-btn')).toBeInTheDocument()

    // Open 3-dots menu on the first card and trigger Save to My List
    const moreBtn = cards[0].querySelector('.yt-home-more-btn') as HTMLButtonElement
    fireEvent.click(moreBtn)
    const saveItem = screen.getByRole('menuitem', { name: 'Save to My List' })
    fireEvent.click(saveItem)
    expect(onToggleSave).toHaveBeenCalledTimes(1)

    // Switch to Indian (phub3) and confirm YouTube Home grid + Indian category chip render cleanly
    rerender(
      <LordScreen
        movies={[]}
        rails={[]}
        loading={false}
        activeTab="phub3"
        onPlay={onPlay}
        onBack={onBack}
        onToggleSave={onToggleSave}
      />,
    )
    expect(container.querySelector('.yt-phub-container')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Indian' })).toBeInTheDocument()
    expect(container.querySelectorAll('.yt-home-card').length).toBeGreaterThan(0)
    const fetchCalls = vi.mocked(fetch).mock.calls.map((args) => String(args[0]))
    expect(fetchCalls.some((url) => url.includes('eporner') && url.includes('query=indian'))).toBe(true)

    // Switch to Adult (phub4) and confirm YouTube Home grid + 4K Library fetch render cleanly
    rerender(
      <LordScreen
        movies={[]}
        rails={[]}
        loading={false}
        activeTab="phub4"
        onPlay={onPlay}
        onBack={onBack}
        onToggleSave={onToggleSave}
      />,
    )
    expect(container.querySelector('.yt-phub-container')).toBeInTheDocument()
    // Shows only unique Adult videos (zero duplicates)
    const adultCards = Array.from(container.querySelectorAll('.yt-home-card'))
    expect(adultCards.length).toBeGreaterThan(0)
    const adultTitles = adultCards.map((c) => c.querySelector('.yt-home-title')?.textContent)
    expect(new Set(adultTitles).size).toBe(adultTitles.length)
    const phub4FetchCalls = vi.mocked(fetch).mock.calls.map((args) => String(args[0]))
    expect(phub4FetchCalls.some((url) => url.includes('/api/phub4'))).toBe(true)

    // Adult search filters accurately even when /api/phub4 fails
    const searchInput = screen.getByLabelText('Search titles')
    fireEvent.change(searchInput, { target: { value: 'indica' } })
    const matchingCards = Array.from(container.querySelectorAll('.yt-home-card'))
    expect(matchingCards.length).toBe(1)
    expect(matchingCards[0].textContent?.toLowerCase()).toContain('indica')

    fireEvent.change(searchInput, { target: { value: 'xyznonexistentterm999' } })
    expect(await screen.findByText('No videos found matching your current filters.')).toBeInTheDocument()
  })

  it('allows changing and resetting server names inside Account Manage Streaming Servers list', () => {
    const onRenameServer = vi.fn()
    const { rerender, unmount } = render(
      <LoginScreen
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onBack={vi.fn()}
        onSwitchProfile={vi.fn()}
        profiles={[{ name: 'Admin', avatarColor: 'red' }]}
        designMode="apple"
        disabledServers={[]}
        onToggleDisableServer={vi.fn()}
        serverNames={{}}
        onRenameServer={onRenameServer}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Security' }))
    fireEvent.click(screen.getByRole('button', { name: /Manage Streaming Servers/i }))

    expect(screen.getByText('VidSrc.sh')).toBeInTheDocument()
    expect(screen.getByText('Porn')).toBeInTheDocument()
    expect(screen.getByText('Indian')).toBeInTheDocument()
    expect(screen.getByText('Adult')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Change server name for Adult' }))
    const input = screen.getByLabelText('New name for Adult') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Adult VIP' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onRenameServer).toHaveBeenCalledWith('phub4', 'Adult VIP')

    rerender(
      <LoginScreen
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onBack={vi.fn()}
        onSwitchProfile={vi.fn()}
        profiles={[{ name: 'Admin', avatarColor: 'red' }]}
        designMode="apple"
        disabledServers={[]}
        onToggleDisableServer={vi.fn()}
        serverNames={{ phub4: 'Adult VIP' }}
        onRenameServer={onRenameServer}
      />,
    )

    expect(screen.getByText('Adult VIP')).toBeInTheDocument()
    expect(screen.getByText('(Default: Adult)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Change server name for Adult VIP' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onRenameServer).toHaveBeenCalledWith('phub4', '')
    unmount()
  })

  it('allows changing and resetting server names directly from WatchScreen server selector', () => {
    const onRenameServer = vi.fn()
    const movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie' as const,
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
      synopsis: 'Mind-bending thriller',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const { rerender, unmount } = render(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
        serverNames={{}}
        onRenameServer={onRenameServer}
      />,
    )

    fireEvent.click(screen.getAllByRole('button', { name: 'Change server name for BingeAPI' })[0])
    const input = screen.getByLabelText('New name for BingeAPI') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Binge 4K' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onRenameServer).toHaveBeenCalledWith('bingeapi', 'Binge 4K')

    rerender(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
        serverNames={{ bingeapi: 'Binge 4K' }}
        onRenameServer={onRenameServer}
      />,
    )

    expect(screen.getAllByRole('radio', { name: 'Binge 4K' }).length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Change server name for Binge 4K' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onRenameServer).toHaveBeenCalledWith('bingeapi', '')
    unmount()
  })

  it('allows admin drag-and-drop server reordering on WatchScreen and Account Manage Streaming Servers', () => {
    const onReorderServers = vi.fn()
    const onResetServerOrder = vi.fn()
    const movie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie' as const,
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
      synopsis: 'Mind-bending thriller',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const { rerender, unmount } = render(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
        serverNames={{}}
        serverOrder={[]}
        onReorderServers={onReorderServers}
      />,
    )

    const sourceRadio = screen.getAllByRole('radio', { name: 'VidSrc.sh' })[0]
    const targetRadio = screen.getAllByRole('radio', { name: 'BingeAPI' })[0]
    const sourceCard = sourceRadio.closest('.server-option-wrapper') as HTMLElement
    const targetCard = targetRadio.closest('.server-option-wrapper') as HTMLElement

    fireEvent.dragStart(sourceCard)
    fireEvent.dragOver(targetCard)
    fireEvent.drop(targetCard)
    expect(onReorderServers).toHaveBeenCalledWith('vidsrcsh', 'bingeapi')

    rerender(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
        serverNames={{}}
        serverOrder={['vidsrcsh', 'bingeapi']}
        onReorderServers={onReorderServers}
      />,
    )

    const watchRadios = screen.getAllByRole('radio')
    expect(watchRadios[0]).toHaveAttribute('aria-label', 'VidSrc.sh')
    expect(watchRadios[1]).toHaveAttribute('aria-label', 'BingeAPI')
    unmount()

    const accountRender = render(
      <LoginScreen
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onBack={vi.fn()}
        onSwitchProfile={vi.fn()}
        profiles={[{ name: 'Admin', avatarColor: 'red' }]}
        designMode="apple"
        disabledServers={[]}
        onToggleDisableServer={vi.fn()}
        serverNames={{}}
        onRenameServer={vi.fn()}
        serverOrder={['vidsrcsh', 'bingeapi']}
        onReorderServers={onReorderServers}
        onResetServerOrder={onResetServerOrder}
      />,
    )

    fireEvent.click(accountRender.getByRole('button', { name: 'Security' }))
    fireEvent.click(accountRender.getByRole('button', { name: /Manage Streaming Servers/i }))

    const cinesrcRow = accountRender.getByText('CineSrc').closest('.admin-server-item') as HTMLElement
    const vidsrcRow = accountRender.getByText('VidSrc.sh').closest('.admin-server-item') as HTMLElement

    fireEvent.dragStart(cinesrcRow)
    fireEvent.dragOver(vidsrcRow)
    fireEvent.drop(vidsrcRow)
    expect(onReorderServers).toHaveBeenCalledWith('cinesrc', 'vidsrcsh')

    fireEvent.click(accountRender.getByRole('button', { name: 'Reset Order' }))
    expect(onResetServerOrder).toHaveBeenCalled()
  })

  it('shows 2Embed only on anime WatchScreen and hides it on movies and TV shows', () => {
    const baseMovie = {
      id: 'movie-27205',
      tmdbId: 27205,
      tmdbType: 'movie' as const,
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
      synopsis: 'Mind-bending thriller',
      cast: [],
      director: 'Christopher Nolan',
      awards: '',
      boxOffice: '',
      ratings: [],
    }

    const { rerender, unmount } = render(
      <WatchScreen
        movie={baseMovie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
      />,
    )
    expect(screen.queryByRole('radio', { name: '2Embed' })).not.toBeInTheDocument()

    rerender(
      <WatchScreen
        movie={{
          ...baseMovie,
          id: 'tv-1396',
          tmdbId: 1396,
          tmdbType: 'tv',
          type: 'Series',
          title: 'Breaking Bad',
          streamSeason: 1,
          streamEpisode: 1,
        }}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="bingeapi"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
      />,
    )
    expect(screen.queryByRole('radio', { name: '2Embed' })).not.toBeInTheDocument()

    rerender(
      <WatchScreen
        movie={{
          ...baseMovie,
          id: 'anilist-16498',
          tmdbId: undefined,
          tmdbType: undefined,
          anilistId: 16498,
          malId: 16498,
          isAnime: true,
          type: 'Anime',
          genres: ['Action', 'Anime'],
          title: 'Attack on Titan',
          streamEpisode: 1,
        }}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="2embed"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
      />,
    )
    expect(screen.getAllByRole('radio', { name: '2Embed' }).length).toBeGreaterThan(0)
    unmount()
  })

  it('shows section-specific related videos with ready posters on WatchScreen for Porn, Indian, and Adult', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL) => {
        const url = String(input)
        if (url.includes('/api/xvid') || url.includes('xvidapi.com')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                list: [
                  {
                    vod_id: 901,
                    vod_name: 'Related Porn Scene One',
                    vod_pic: 'http://upload18.cc/video/901/poster.jpg',
                    type_name: 'Teen',
                    vod_play_url: 'Full$https://upload18.net/play/index/xvidapi-901',
                  },
                  {
                    vod_id: 902,
                    vod_name: 'Related Porn Scene Two',
                    vod_pic: 'https://upload18.cc/video/902/poster.jpg',
                    type_name: 'Teen',
                    vod_play_url: 'Full$https://upload18.net/play/index/xvidapi-902',
                  },
                ],
              }),
          })
        }
        if (url.includes('/api/eporner') || url.includes('eporner.com')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                videos: [
                  {
                    id: 'ind991',
                    title: 'Desi Indian Related Video One',
                    keywords: 'Indian, Desi',
                    length_min: '12:10',
                    views: 15000,
                    embed: 'https://www.eporner.com/embed/ind991/',
                    default_thumb: {
                      size: 'big',
                      width: 640,
                      height: 360,
                      src: 'https://static-ca-cdn.eporner.com/thumbs/ind991.jpg',
                    },
                  },
                ],
              }),
          })
        }
        return Promise.resolve({
          ok: false,
          json: () => Promise.resolve({}),
        })
      }),
    )

    const baseWatchProps = {
      relatedMovies: [],
      isSaved: false,
      isLiked: false,
      streamLoading: false,
      streamError: '',
      streamSandboxEnabled: false,
      onBack: vi.fn(),
      onSave: vi.fn(),
      onToggleLike: vi.fn(),
      onStartWatching: vi.fn(),
      onUpdateProgress: vi.fn(),
      onStreamSandboxChange: vi.fn(),
      onStreamProviderChange: vi.fn(),
    }

    // 1. Porn (phub2)
    const pornMovie = {
      id: 'phub2-73341265',
      rank: 0,
      title: 'Porn Feature Title',
      logoTitle: 'HD',
      label: 'PHub 2',
      type: 'PHub Video',
      genres: ['Teen'],
      year: '2026',
      runtime: '18:31',
      rating: '★ 4.9',
      maturity: '18+',
      progress: 0,
      hero: 'https://upload18.cc/video/73341265/poster.jpg',
      poster: 'https://upload18.cc/video/73341265/poster.jpg',
      still: 'https://upload18.cc/video/73341265/poster.jpg',
      synopsis: 'Porn synopsis',
      cast: ['Andrea'],
      director: 'PHub 2',
      awards: 'HD',
      boxOffice: '',
      ratings: [],
      embedUrl: 'https://upload18.net/play/index/xvidapi-73341265',
      hentaiSlug: 'phub2-73341265',
    }

    const { container, rerender, unmount } = render(
      <WatchScreen {...baseWatchProps} movie={pornMovie} streamProvider="upload18" />,
    )

    expect(await screen.findByText('Related Porn Scene One')).toBeInTheDocument()
    const pornMore = container.querySelector('.watch-phub-more-section')
    expect(pornMore).toBeInTheDocument()
    const pornThumb = pornMore?.querySelector('.yt-home-thumb-wrap img') as HTMLImageElement
    expect(pornThumb).toHaveAttribute('loading', 'eager')
    expect(pornThumb.getAttribute('src')).toMatch(/^https:\/\//)

    // 2. Indian (phub3) -> routes Eporner thumbnails through /api/img and triggers Indian-scoped lookup
    const indianMovie = {
      ...pornMovie,
      id: 'phub3-cur1',
      label: 'PHub 3',
      type: 'PHub 3 Video',
      genres: ['Indian'],
      cast: [],
      director: 'Eporner',
      embedUrl: 'https://www.eporner.com/embed/cur1/',
      hentaiSlug: 'phub3-cur1',
    }

    rerender(
      <WatchScreen {...baseWatchProps} movie={indianMovie} streamProvider="eporner" />,
    )

    expect(await screen.findByText('Desi Indian Related Video One')).toBeInTheDocument()
    const indianMore = container.querySelector('.watch-phub-more-section')
    const indianThumb = indianMore?.querySelector('.yt-home-thumb-wrap img') as HTMLImageElement
    expect(indianThumb.getAttribute('src')).toContain('/api/img?url=')
    expect(indianThumb).toHaveAttribute('loading', 'eager')

    // Poster recovers to inline SVG fallback on error (never blank)
    fireEvent.error(indianThumb)
    expect(indianThumb.getAttribute('src')).toContain('data:image/svg+xml')

    // 3. Adult (phub4) -> shows Adult related videos (never short-circuited by previous liveRelated)
    const adultMovie = {
      ...pornMovie,
      id: 'phub4-135569',
      label: 'PHub 4',
      type: 'PHub 4 Video',
      genres: ['Big Tits', 'Brunette'],
      cast: ['Indica Marie'],
      director: 'My Pervy Family',
      embedUrl: 'https://pornapi.sbs/?vl_embed=135569',
      hentaiSlug: 'phub4-135569',
      poster: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93822987.jpg',
      still: 'https://pornapi.sbs/wp-content/uploads/vl-posters/v93822987.jpg',
    }

    rerender(
      <WatchScreen {...baseWatchProps} movie={adultMovie} streamProvider="phub4" />,
    )

    const adultMore = container.querySelector('.watch-phub-more-section')
    expect(adultMore).toBeInTheDocument()
    const adultCards = adultMore?.querySelectorAll('.yt-home-card') ?? []
    expect(adultCards.length).toBe(9)
    expect(
      screen.queryByText('Desi Indian Related Video One'),
    ).not.toBeInTheDocument()
    const adultThumb = adultMore?.querySelector('.yt-home-thumb-wrap img') as HTMLImageElement
    expect(adultThumb).toHaveAttribute('loading', 'eager')
    expect(adultThumb.getAttribute('src')).toContain('https://pornapi.sbs/')

    unmount()
  })

  it('loads distinct videos on Next page in Adult section instead of repeating Page 1 videos', async () => {
    const page1Items = Array.from({ length: 24 }, (_, i) => ({
      id: 70000 + i,
      title: `Adult Page 1 Scene ${i + 1}`,
      duration_seconds: 1200,
      duration_formatted: '20:00',
      poster: { local_url: `https://pornapi.sbs/wp-content/uploads/vl-posters/p1_${i}.jpg` },
      has_4k: true,
      views: 5000 - i,
      tags: ['4K', 'Brunette'],
    }))
    const page2Items = Array.from({ length: 24 }, (_, i) => ({
      id: 80000 + i,
      title: `Adult Page 2 Scene ${i + 1}`,
      duration_seconds: 1200,
      duration_formatted: '20:00',
      poster: { local_url: `https://pornapi.sbs/wp-content/uploads/vl-posters/p2_${i}.jpg` },
      has_4k: true,
      views: 3000 - i,
      tags: ['4K', 'Blonde'],
    }))

    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL) => {
        const url = String(input)
        if (url.includes('/api/phub4') && url.includes('action=videos')) {
          const parsedUrl = new URL(url, 'http://localhost')
          const isPage2 = parsedUrl.searchParams.get('page') === '2'
          return Promise.resolve({
            ok: true,
            headers: new Headers(),
            json: () =>
              Promise.resolve({
                items: isPage2 ? page2Items : page1Items,
                pagination: {
                  page: isPage2 ? 2 : 1,
                  per_page: 24,
                  total: 48,
                  total_pages: 2,
                  has_prev: isPage2,
                  has_next: !isPage2,
                },
              }),
          })
        }
        return Promise.resolve({
          ok: false,
          headers: new Headers(),
          json: () => Promise.resolve({}),
        })
      }),
    )

    const { container, unmount } = render(
      <LordScreen
        movies={[]}
        rails={[]}
        loading={false}
        activeTab="phub4"
        onPlay={vi.fn()}
        onBack={vi.fn()}
      />,
    )

    expect((await screen.findAllByText('Adult Page 1 Scene 1')).length).toBeGreaterThan(0)
    const nextBtn = screen.getByRole('button', { name: /Next/i })
    fireEvent.click(nextBtn)

    expect((await screen.findAllByText('Adult Page 2 Scene 1')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Adult Page 1 Scene 1')).not.toBeInTheDocument()
    const page2Cards = Array.from(container.querySelectorAll('.yt-home-card'))
    expect(page2Cards).toHaveLength(24)
    unmount()
  })

  it('switches EmbedWave backend servers (Multi HD, Cinesrc, 4K) with autoplay and no-referrer on WatchScreen', () => {
    const movie = {
      id: 'movie-533535',
      tmdbId: 533535,
      tmdbType: 'movie' as const,
      rank: 1,
      title: 'Deadpool & Wolverine',
      logoTitle: 'Deadpool & Wolverine',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Action'],
      year: '2024',
      runtime: '128 min',
      rating: '8.0',
      maturity: 'R',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Test movie',
      cast: [],
      director: 'Shawn Levy',
      awards: 'N/A',
      boxOffice: 'N/A',
      ratings: [],
    }

    const { container, unmount } = render(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="embedwave"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={vi.fn()}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
      />,
    )

    const iframe = () => container.querySelector('iframe.stream-player') as HTMLIFrameElement
    expect(iframe()).not.toBeNull()
    expect(iframe().getAttribute('src')).toBe('https://embedwave.cc/embed/movie/533535?autoplay=1')
    expect(iframe().getAttribute('referrerpolicy') || iframe().referrerPolicy).toBe('no-referrer')

    fireEvent.click(screen.getByRole('button', { name: 'Cinesrc' }))
    expect(iframe().getAttribute('src')).toBe('https://embedwave.cc/embed/movie/533535?server=cinesrc&autoplay=1')

    fireEvent.click(screen.getByRole('button', { name: '4K' }))
    expect(iframe().getAttribute('src')).toBe('https://embedwave.cc/embed/movie/533535?server=videasy&autoplay=1')

    fireEvent.click(screen.getByRole('button', { name: 'Multi HD' }))
    expect(iframe().getAttribute('src')).toBe('https://embedwave.cc/embed/movie/533535?autoplay=1')
    unmount()
  })

  it('tracks Cinezo WATCH_PROGRESS messages from player.cinezo.live and ignores spoofed origins', () => {
    window.localStorage.removeItem('progress_movie_12345')
    const onUpdateProgress = vi.fn()
    const movie = {
      id: 'movie-12345',
      tmdbId: 12345,
      tmdbType: 'movie' as const,
      rank: 1,
      title: 'The Dark Knight',
      logoTitle: 'The Dark Knight',
      label: 'Feature Film',
      type: 'Movie',
      genres: ['Action'],
      year: '2008',
      runtime: '152 min',
      rating: '9.0',
      maturity: 'PG-13',
      progress: 0,
      hero: '',
      poster: '',
      still: '',
      synopsis: 'Test movie',
      cast: [],
      director: 'Christopher Nolan',
      awards: 'N/A',
      boxOffice: 'N/A',
      ratings: [],
    }

    const { unmount } = render(
      <WatchScreen
        movie={movie}
        relatedMovies={[]}
        isSaved={false}
        isLiked={false}
        streamLoading={false}
        streamError=""
        streamProvider="cinezo"
        streamSandboxEnabled={true}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onToggleLike={vi.fn()}
        onStartWatching={vi.fn()}
        onUpdateProgress={onUpdateProgress}
        onStreamSandboxChange={vi.fn()}
        onStreamProviderChange={vi.fn()}
        currentUserEmail={MAIN_ACCOUNT_EMAIL}
        currentUser={{ name: 'Admin', email: MAIN_ACCOUNT_EMAIL, avatarColor: 'red' }}
        disabledServers={[]}
      />,
    )

    onUpdateProgress.mockClear()

    // Untrusted origin should be ignored
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://evil.example.com',
        data: {
          type: 'WATCH_PROGRESS',
          data: { mediaId: 'movie_12345', eventType: 'pause', currentTime: 999, duration: 7200 },
        },
      }),
    )
    expect(window.localStorage.getItem('progress_movie_12345')).toBeNull()
    expect(onUpdateProgress).not.toHaveBeenCalled()

    // Trusted Cinezo origin updates localStorage and triggers Lumen progress sync
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://player.cinezo.live',
        data: {
          type: 'WATCH_PROGRESS',
          data: { mediaId: 'movie_12345', eventType: 'pause', currentTime: 1247.5, duration: 7200 },
        },
      }),
    )

    const stored = JSON.parse(window.localStorage.getItem('progress_movie_12345') || '{}')
    expect(stored.currentTime).toBe(1247.5)
    expect(stored.duration).toBe(7200)
    expect(stored.eventType).toBe('pause')
    expect(stored.watched_percentage).toBe(17.3)
    expect(onUpdateProgress).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'movie-12345' }),
      1247,
      7200,
      false,
      false,
    )
    unmount()
  })
})
