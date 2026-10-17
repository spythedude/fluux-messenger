/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useLastActivity } from './useLastActivity'
import { rosterStore } from '../stores'
import { XMPPProvider } from '../provider'
import { createMockXMPPClientForHooks } from '../core/test-utils'
import type { Contact } from '../core'
import React from 'react'

const mockClient = vi.hoisted(() => createMockXMPPClientForHooks())

vi.mock('../provider', async () => {
  const actual = await vi.importActual('../provider')
  return {
    ...actual,
    useXMPPContext: () => ({ client: mockClient }),
  }
})

function wrapper({ children }: { children: ReactNode }) {
  return <XMPPProvider>{children}</XMPPProvider>
}

function createContact(jid: string, presence: Contact['presence'] = 'offline', lastSeen?: Date): Contact {
  return {
    jid,
    name: jid.split('@')[0],
    presence,
    groups: [],
    resources: new Map(),
    colorLight: '#000000',
    colorDark: '#ffffff',
    lastSeen,
  }
}

describe('useLastActivity', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    act(() => {
      rosterStore.getState().setContacts([])
    })
  })

  it('should not query when bareJid is null', () => {
    renderHook(() => useLastActivity(null), { wrapper })
    expect(mockClient.lastActivity.queryLastActivity).not.toHaveBeenCalled()
  })

  it('should not query when contact is online', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'online'))
    })

    renderHook(() => useLastActivity('alice@example.com'), { wrapper })

    expect(mockClient.lastActivity.queryLastActivity).not.toHaveBeenCalled()
  })

  it('should query when contact is offline and lacks lastSeen', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'offline'))
    })

    renderHook(() => useLastActivity('alice@example.com'), { wrapper })

    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledWith('alice@example.com')
    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledTimes(1)
  })

  it('should not query when contact already has lastSeen', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'offline', new Date()))
    })

    renderHook(() => useLastActivity('alice@example.com'), { wrapper })

    expect(mockClient.lastActivity.queryLastActivity).not.toHaveBeenCalled()
  })

  it('should not query when value is cached in client', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'offline'))
    })

    mockClient.lastActivity.getCached.mockReturnValue(new Date())

    renderHook(() => useLastActivity('alice@example.com'), { wrapper })

    expect(mockClient.lastActivity.getCached).toHaveBeenCalledWith('alice@example.com')
    expect(mockClient.lastActivity.queryLastActivity).not.toHaveBeenCalled()
  })

  it('should query only once per mount cycle for the same JID', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'offline'))
    })
    mockClient.lastActivity.getCached.mockReturnValue(null)

    const { rerender } = renderHook((props: { jid: string | null }) => useLastActivity(props.jid), {
      initialProps: { jid: 'alice@example.com' },
      wrapper
    })

    // Trigger re-render with same JID
    rerender({ jid: 'alice@example.com' })

    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledTimes(1)
  })

  it('should query again if JID changes', () => {
    act(() => {
      rosterStore.getState().addOrUpdateContact(createContact('alice@example.com', 'offline'))
      rosterStore.getState().addOrUpdateContact(createContact('bob@example.com', 'offline'))
    })
    mockClient.lastActivity.getCached.mockReturnValue(null)

    const { rerender } = renderHook((props: { jid: string | null }) => useLastActivity(props.jid), {
      initialProps: { jid: 'alice@example.com' },
      wrapper
    })

    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledWith('alice@example.com')

    // Trigger re-render with new JID
    rerender({ jid: 'bob@example.com' })

    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledWith('bob@example.com')
    expect(mockClient.lastActivity.queryLastActivity).toHaveBeenCalledTimes(2)
  })
})
