/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useActivityLog } from './useActivityLog'
import { activityLogStore } from '../stores'
import { XMPPProvider } from '../provider'
import { createMockXMPPClientForHooks } from '../core/test-utils'

// Create shared mock client
const mockClient = createMockXMPPClientForHooks()

vi.mock('../provider', async () => {
  const actual = await vi.importActual('../provider')
  return {
    ...actual,
    useXMPPContext: () => ({ client: mockClient }),
  }
})

// Wrapper component that provides XMPP context
function wrapper({ children }: { children: ReactNode }) {
  return <XMPPProvider>{children}</XMPPProvider>
}

describe('useActivityLog hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    activityLogStore.getState().reset()
  })

  describe('initial state', () => {
    it('should return initial empty state', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      expect(result.current.events).toEqual([])
      expect(result.current.actionableEvents).toEqual([])
      expect(result.current.pendingActionableCount).toBe(0)
      expect(result.current.mutedReactionConversations).toBeInstanceOf(Set)
      expect(result.current.mutedReactionConversations.size).toBe(0)
      expect(result.current.mutedReactionMessages).toBeInstanceOf(Set)
      expect(result.current.mutedReactionMessages.size).toBe(0)
      expect(result.current.previewEvent).toBeNull()
    })
  })

  describe('event queries and counts', () => {
    it('should compute actionableEvents and pendingActionableCount correctly', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      act(() => {
        // Add pending actionable event
        activityLogStore.getState().addEvent({
          type: 'subscription-request',
          kind: 'actionable',
          timestamp: new Date(),
          payload: { from: 'alice@example.com' },
          title: 'Subscription request',
        })

        // Add resolved actionable event
        activityLogStore.getState().addEvent({
          type: 'subscription-request',
          kind: 'actionable',
          resolution: 'accepted',
          timestamp: new Date(),
          payload: { from: 'bob@example.com' },
          title: 'Subscription request',
        })

        // Add informational event
        activityLogStore.getState().addEvent({
          type: 'system-notification',
          kind: 'informational',
          timestamp: new Date(),
          payload: { title: 'Info', message: 'Something happened' },
          title: 'System Notification',
        })
      })

      expect(result.current.events).toHaveLength(3)
      expect(result.current.actionableEvents).toHaveLength(1)
      expect(result.current.actionableEvents[0].payload.from).toBe('alice@example.com')
      expect(result.current.pendingActionableCount).toBe(1)
    })
  })

  describe('actions', () => {
    it('should resolve event', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      let eventId = ''
      act(() => {
        const event = activityLogStore.getState().addEvent({
          type: 'subscription-request',
          kind: 'actionable',
          timestamp: new Date(),
          payload: { from: 'alice@example.com' },
          title: 'Subscription request',
        })
        eventId = event.id
      })

      expect(result.current.pendingActionableCount).toBe(1)

      act(() => {
        result.current.resolveEvent(eventId, 'accepted')
      })

      expect(result.current.pendingActionableCount).toBe(0)
      const event = result.current.events.find(e => e.id === eventId)
      expect(event?.resolution).toBe('accepted')
    })

    it('should mute and unmute reactions for conversation', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      act(() => {
        result.current.muteReactionsForConversation('conv1@example.com')
      })

      expect(result.current.mutedReactionConversations.has('conv1@example.com')).toBe(true)

      act(() => {
        result.current.unmuteReactionsForConversation('conv1@example.com')
      })

      expect(result.current.mutedReactionConversations.has('conv1@example.com')).toBe(false)
    })

    it('should mute and unmute reactions for message', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      act(() => {
        result.current.muteReactionsForMessage('msg1')
      })

      expect(result.current.mutedReactionMessages.has('msg1')).toBe(true)

      act(() => {
        result.current.unmuteReactionsForMessage('msg1')
      })

      expect(result.current.mutedReactionMessages.has('msg1')).toBe(false)
    })

    it('should set and clear preview event', () => {
      const { result } = renderHook(() => useActivityLog(), { wrapper })

      const mockEvent = {
        id: '123',
        type: 'system-notification' as const,
        kind: 'informational' as const,
        timestamp: new Date(),
        payload: { title: 'Test', message: 'Test message' },
        title: 'System notification'
      }

      act(() => {
        result.current.setPreviewEvent(mockEvent)
      })

      expect(result.current.previewEvent).toEqual(mockEvent)

      act(() => {
        result.current.setPreviewEvent(null)
      })

      expect(result.current.previewEvent).toBeNull()
    })
  })

  describe('reference stability', () => {
    it('should return stable reference for actionableEvents when no dependencies change', () => {
      const { result, rerender } = renderHook(() => useActivityLog(), { wrapper })

      const actionableEvents1 = result.current.actionableEvents
      rerender()
      const actionableEvents2 = result.current.actionableEvents

      expect(actionableEvents1).toBe(actionableEvents2)
    })

    it('should return stable reference for hook result object when dependencies do not change', () => {
      const { result, rerender } = renderHook(() => useActivityLog(), { wrapper })

      const result1 = result.current
      rerender()
      const result2 = result.current

      // The hook uses useMemo for its entire return object, so it should be strictly equal
      expect(result1).toBe(result2)
    })
  })
})
