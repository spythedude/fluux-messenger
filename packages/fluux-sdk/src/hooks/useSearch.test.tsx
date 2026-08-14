/**
 * @vitest-environment happy-dom
 */
import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useSearch } from './useSearch'
import { searchStore } from '../stores/searchStore'

describe('useSearch hook', () => {
  let originalState: any;

  beforeEach(() => {
    if (!originalState) {
        originalState = searchStore.getState()
    }
    // We only wipe data and boolean flags, leave functions untouched.
    searchStore.setState({
      ...originalState,
      query: '',
      isSearching: false,
      results: [],
      error: null,
      previewResult: null,
      isSearchingMAM: false,
      mamResults: [],
      hasMoreMAMResults: false,
      mamError: null,
      resultContext: new Map(),
      searchScope: null,
      searchFilter: 'all',
      inPrefixSuggestions: [],
      isInPrefixActive: false,
    }, true)

    vi.clearAllMocks()
  })

  it('should return default state initially', () => {
    const { result } = renderHook(() => useSearch())

    expect(result.current.query).toBe('')
    expect(result.current.isSearching).toBe(false)
    expect(result.current.results).toEqual([])
    expect(result.current.mamResults).toEqual([])
    expect(result.current.searchScope).toBeNull()
  })

  it('should reflect store updates', () => {
    const { result } = renderHook(() => useSearch())

    act(() => {
      searchStore.setState({ query: 'test query', isSearching: true })
    })

    expect(result.current.query).toBe('test query')
    expect(result.current.isSearching).toBe(true)
  })

  it('should bind functions correctly', () => {
    const { result } = renderHook(() => useSearch())

    expect(typeof result.current.search).toBe('function')
    expect(typeof result.current.clearSearch).toBe('function')
    expect(typeof result.current.searchMAM).toBe('function')
    expect(typeof result.current.setSearchScope).toBe('function')
    expect(typeof result.current.setPreviewResult).toBe('function')
    expect(typeof result.current.loadMoreMAMResults).toBe('function')
    expect(typeof result.current.setSearchFilter).toBe('function')
    expect(typeof result.current.selectInPrefixSuggestion).toBe('function')
  })

  it('should call store clearSearch function', () => {
    const clearSearchMock = vi.fn()
    searchStore.setState({ clearSearch: clearSearchMock })

    const { result } = renderHook(() => useSearch())

    act(() => {
      // Re-fetch the function directly from the hook to avoid closure issues
      result.current.clearSearch()
    })

    expect(clearSearchMock).toHaveBeenCalled()
  })
})
