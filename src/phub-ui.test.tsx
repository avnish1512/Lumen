import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LoginScreen,
  LordScreen,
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
    expect(container.querySelectorAll('.yt-home-card').length).toBeGreaterThan(0)
    const phub4FetchCalls = vi.mocked(fetch).mock.calls.map((args) => String(args[0]))
    expect(phub4FetchCalls.some((url) => url.includes('/api/phub4'))).toBe(true)
  })

  it('allows changing and resetting server names inside Account Manage Streaming Servers list', () => {
    const onRenameServer = vi.fn()
    const { rerender } = render(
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

    expect(screen.getByText('Rivestream')).toBeInTheDocument()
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
  })
})
