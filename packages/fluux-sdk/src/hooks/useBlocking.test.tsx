/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useBlocking } from './useBlocking'
import { blockingStore } from '../stores'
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

describe('useBlocking hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    blockingStore.getState().reset()
  })

  it('should reflect blockedJids state from store', () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    expect(result.current.blockedJids).toEqual([])

    act(() => {
      blockingStore.getState().setBlocklist(['spam@example.com', 'troll@example.com'])
    })

    expect(result.current.blockedJids).toEqual(['spam@example.com', 'troll@example.com'])
  })

  it('should accurately return isBlocked status from the store', () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    act(() => {
      blockingStore.getState().setBlocklist(['spam@example.com'])
    })

    expect(result.current.isBlocked('spam@example.com')).toBe(true)
    expect(result.current.isBlocked('friend@example.com')).toBe(false)
  })

  it('should call client.blocking.fetchBlocklist when fetchBlocklist is called', async () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    await act(async () => {
      await result.current.fetchBlocklist()
    })

    expect(mockClient.blocking.fetchBlocklist).toHaveBeenCalledTimes(1)
  })

  it('should call client.blocking.blockJid when blockJid is called', async () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    await act(async () => {
      await result.current.blockJid('spam@example.com')
    })

    expect(mockClient.blocking.blockJid).toHaveBeenCalledWith('spam@example.com')
  })

  it('should call client.blocking.unblockJid when unblockJid is called', async () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    await act(async () => {
      await result.current.unblockJid('troll@example.com')
    })

    expect(mockClient.blocking.unblockJid).toHaveBeenCalledWith('troll@example.com')
  })

  it('should call client.blocking.unblockAll when unblockAll is called', async () => {
    const { result } = renderHook(() => useBlocking(), { wrapper })

    await act(async () => {
      await result.current.unblockAll()
    })

    expect(mockClient.blocking.unblockAll).toHaveBeenCalledTimes(1)
  })
})
