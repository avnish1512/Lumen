import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const currentUserKey = 'omdb.apple-tv-style.current-user'
const profilesListKey = 'omdb.apple-tv-style.profiles-list'

function seedSignedInUser() {
  const user = {
    name: 'Avnish',
    email: 'avnishpc00@gmail.com',
    avatarColor: 'red',
  }
  window.localStorage.setItem(currentUserKey, JSON.stringify(user))
  window.localStorage.setItem(
    `${profilesListKey}.${user.email}`,
    JSON.stringify([
      { name: 'Avnish', avatarColor: 'red' },
      { name: 'Children', avatarColor: 'kids' },
    ]),
  )
}

function makeMovie(id: number, title: string, year: string, genre: string) {
  return {
    id: `tmdb-movie-${id}`,
    tmdbId: id,
    tmdbType: 'movie',
    title,
    type: 'movie',
    year,
    genres: [genre],
    rating: '8.4',
    poster: `https://image.tmdb.org/t/p/w500/${id}.jpg`,
    still: `https://image.tmdb.org/t/p/w780/${id}.jpg`,
    description: `${title} overview`,
    runtime: '124 min',
    cast: [],
    director: 'Test Director',
    rank: 1,
    badges: [],
    maturity: 'PG-13',
  }
}

describe('search back navigation preserves results without re-searching', () => {
  let searchCallCount = 0

  beforeEach(() => {
    searchCallCount = 0
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString()
        if (url.includes('/api/tmdb-drama') && url.includes('action=search')) {
          searchCallCount += 1
          const parsed = new URL(url, 'http://localhost')
          const q = parsed.searchParams.get('query') || ''
          const results = q.toLowerCase().includes('nebula')
            ? [makeMovie(990002, 'Nebula Drift', '2025', 'Sci-Fi')]
            : [makeMovie(990001, 'Quantum Horizon', '2024', 'Action')]
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ results }),
          })
        }

        if (url.includes('/api/tmdb')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ results: [] }),
          })
        }

        return Promise.resolve({
          ok: false,
          status: 404,
          json: () => Promise.resolve({}),
        })
      }),
    )
    window.localStorage.clear()
    window.sessionStorage.clear()
    window.location.hash = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('holds existing search results when returning from DetailScreen without re-running search, while still searching on new queries', async () => {
    seedSignedInUser()
    window.location.hash = '#search'

    render(<App />)

    const searchInput = await screen.findByLabelText('Search movie')
    fireEvent.change(searchInput, { target: { value: 'Quantum Horizon' } })

    await waitFor(
      () => {
        expect(searchCallCount).toBe(1)
        expect(screen.getByText('Quantum Horizon')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    const resultButton = screen.getByText('Quantum Horizon').closest('button')
    expect(resultButton).not.toBeNull()
    fireEvent.click(resultButton!)

    const backButton = await screen.findByTitle('Back')
    fireEvent.click(backButton)

    const returnedInput = await screen.findByLabelText('Search movie')
    expect(returnedInput).toHaveValue('Quantum Horizon')
    expect(screen.getByText('Quantum Horizon')).toBeInTheDocument()

    // Wait longer than the 400ms search debounce to verify returning does not trigger a refresh
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600))
    })

    expect(searchCallCount).toBe(1)
    expect(screen.queryByText('Searching Lumen')).not.toBeInTheDocument()
    expect(screen.getByText('Quantum Horizon')).toBeInTheDocument()

    // Editing the query after returning still executes a fresh search
    fireEvent.change(returnedInput, { target: { value: 'Nebula Drift' } })

    await waitFor(
      () => {
        expect(searchCallCount).toBe(2)
        expect(screen.getByText('Nebula Drift')).toBeInTheDocument()
      },
      { timeout: 3000 },
    )
  })

  it('expands the navbar search button inline with a live dropdown instead of navigating to the search page', async () => {
    seedSignedInUser()
    window.location.hash = '#home'

    const { container } = render(<App />)

    const searchBtn = await waitFor(() => {
      const btn = container.querySelector('.apple-nav-search-trigger') as HTMLButtonElement | null
      expect(btn).not.toBeNull()
      return btn!
    })
    expect(searchBtn).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(searchBtn)
    expect(searchBtn).toHaveAttribute('aria-expanded', 'true')
    expect(window.location.hash).not.toBe('#search')

    const dropdown = await screen.findByRole('listbox', { name: 'Search results' })
    expect(dropdown).toBeInTheDocument()

    const inlineInput = screen.getByLabelText('Search movies, TV, anime...')
    fireEvent.change(inlineInput, { target: { value: 'Quantum Horizon' } })

    await waitFor(
      () => {
        expect(searchCallCount).toBe(1)
        expect(screen.getByRole('option', { name: /Quantum Horizon/i })).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox', { name: 'Search results' })).not.toBeInTheDocument()
    expect(searchBtn).toHaveAttribute('aria-expanded', 'false')

    // Re-open and click the dropdown item to open DetailScreen directly
    fireEvent.click(searchBtn)
    const option = await screen.findByRole('option', { name: /Quantum Horizon/i })
    fireEvent.click(option)

    expect(await screen.findByTitle('Back')).toBeInTheDocument()
    expect(screen.queryByRole('listbox', { name: 'Search results' })).not.toBeInTheDocument()
  })
})
