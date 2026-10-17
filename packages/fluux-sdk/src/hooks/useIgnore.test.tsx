/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useIgnore } from './useIgnore'
import { ignoreStore } from '../stores/ignoreStore'

describe('useIgnore hook', () => {
  beforeEach(() => {
    // Reset store state before each test
    ignoreStore.getState().reset()
  })

  it('should return initial state', () => {
    const { result } = renderHook(() => useIgnore())

    expect(result.current.ignoredUsers).toEqual({})
    expect(typeof result.current.addIgnored).toBe('function')
    expect(typeof result.current.removeIgnored).toBe('function')
    expect(typeof result.current.isIgnored).toBe('function')
    expect(typeof result.current.getIgnoredForRoom).toBe('function')
  })

  it('should add an ignored user', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
    })

    expect(result.current.ignoredUsers['room1@muc.example.com']).toHaveLength(1)
    expect(result.current.ignoredUsers['room1@muc.example.com'][0]).toEqual({ identifier: 'user1', displayName: 'User One' })
  })

  it('should not add duplicate ignored user', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One (Duplicate)' })
    })

    expect(result.current.ignoredUsers['room1@muc.example.com']).toHaveLength(1)
  })

  it('should remove an ignored user', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user2', displayName: 'User Two' })
    })

    expect(result.current.ignoredUsers['room1@muc.example.com']).toHaveLength(2)

    act(() => {
      result.current.removeIgnored('room1@muc.example.com', 'user1')
    })

    expect(result.current.ignoredUsers['room1@muc.example.com']).toHaveLength(1)
    expect(result.current.ignoredUsers['room1@muc.example.com'][0].identifier).toBe('user2')
  })

  it('should clear room list when last user is removed', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
    })

    act(() => {
      result.current.removeIgnored('room1@muc.example.com', 'user1')
    })

    expect(result.current.ignoredUsers['room1@muc.example.com']).toBeUndefined()
  })

  it('should accurately evaluate isIgnored', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
    })

    expect(result.current.isIgnored('room1@muc.example.com', 'user1')).toBe(true)
    expect(result.current.isIgnored('room1@muc.example.com', 'user2')).toBe(false)
    expect(result.current.isIgnored('room2@muc.example.com', 'user1')).toBe(false)
  })

  it('should correctly retrieve ignored users via getIgnoredForRoom', () => {
    const { result } = renderHook(() => useIgnore())

    act(() => {
      result.current.addIgnored('room1@muc.example.com', { identifier: 'user1', displayName: 'User One' })
    })

    const ignored = result.current.getIgnoredForRoom('room1@muc.example.com')
    expect(ignored).toHaveLength(1)
    expect(ignored[0].identifier).toBe('user1')

    const empty = result.current.getIgnoredForRoom('room2@muc.example.com')
    expect(empty).toEqual([])
  })
})
