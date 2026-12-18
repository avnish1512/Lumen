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

  it('renders YouTube grid layout across Porn, Indian, and Adult tabs without PHub 1/2/3/4 names', () => {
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
    // 8 rows x 3 columns = 24 cards, matching the Porn section page density
    expect(container.querySelectorAll('.yt-home-card').length).toBe(24)
    const phub4FetchCalls = vi.mocked(fetch).mock.calls.map((args) => String(args[0]))
    expect(phub4FetchCalls.some((url) => url.includes('/api/phub4'))).toBe(true)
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
})
