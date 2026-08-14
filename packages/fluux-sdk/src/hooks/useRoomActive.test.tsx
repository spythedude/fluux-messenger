/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useRoomActive } from './useRoomActive'
import { roomStore } from '../stores'
import { wrapper, createRoom, createRoomMessage } from './renderStability.helpers'

describe('useRoomActive hook', () => {
  beforeEach(() => {
    roomStore.getState().reset()
  })

  it('should return undefined for activeRoom when there is no active room', () => {
    const { result } = renderHook(() => useRoomActive(), { wrapper })

    expect(result.current.activeRoomJid).toBeNull()
    expect(result.current.activeRoom).toBeUndefined()
    expect(result.current.activeMessages).toEqual([])
  })

  it('should return activeRoom state correctly when a room is active', () => {
    const roomA = createRoom('roomA@conference.example.com', { joined: true, isBookmarked: true, name: 'Room A Subject' })

    act(() => {
      roomStore.getState().addRoom(roomA)
      roomStore.getState().setActiveRoom('roomA@conference.example.com')
    })

    const { result } = renderHook(() => useRoomActive(), { wrapper })

    expect(result.current.activeRoomJid).toBe('roomA@conference.example.com')
    expect(result.current.activeRoom).toBeDefined()
    expect(result.current.activeRoom?.jid).toBe('roomA@conference.example.com')
    expect(result.current.activeRoom?.name).toBe('Room A Subject')
  })

  it('should return messages for active room', () => {
    const roomA = createRoom('roomA@conference.example.com', { joined: true })

    act(() => {
      roomStore.getState().addRoom(roomA)
      roomStore.getState().setActiveRoom('roomA@conference.example.com')

      roomStore.getState().addMessage(
        'roomA@conference.example.com',
        createRoomMessage('roomA@conference.example.com', 'user1', 'Hello!', {
          id: 'msg-active-1',
        })
      )
    })

    const { result } = renderHook(() => useRoomActive(), { wrapper })

    expect(result.current.activeMessages).toHaveLength(1)
    expect(result.current.activeMessages[0].body).toBe('Hello!')
  })

  it('should return typing users for active room', () => {
    const roomA = createRoom('roomA@conference.example.com', { joined: true })

    act(() => {
      roomStore.getState().addRoom(roomA)
      roomStore.getState().setActiveRoom('roomA@conference.example.com')
      roomStore.getState().setTyping('roomA@conference.example.com', 'user2', true)
    })

    const { result } = renderHook(() => useRoomActive(), { wrapper })

    expect(result.current.activeTypingUsers).toEqual(['user2'])
  })

  it('should return MAM query state correctly', () => {
    const roomA = createRoom('roomA@conference.example.com', { joined: true })

    act(() => {
      roomStore.getState().addRoom(roomA)
      roomStore.getState().setActiveRoom('roomA@conference.example.com')

      // Merge empty messages with complete=true to set MAM query state
      roomStore.getState().mergeRoomMAMMessages(
        'roomA@conference.example.com',
        [],
        { first: '', last: '', count: 0 },
        true,
        'backward'
      )
    })

    const { result } = renderHook(() => useRoomActive(), { wrapper })

    expect(result.current.activeMAMState).toEqual({
      isLoading: false,
      hasQueried: true,
      isHistoryComplete: true,
      isCaughtUpToLive: false,
      oldestFetchedId: undefined, // empty string doesn't get set as oldest
      forwardGapTimestamp: undefined,
      error: null,
    })
  })
})
