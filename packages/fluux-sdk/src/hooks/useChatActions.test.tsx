/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useChatActions } from './useChatActions'
import { chatStore, connectionStore } from '../stores'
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

describe('useChatActions hook', () => {
  beforeEach(() => {
    // Reset store state before each test
    chatStore.setState({
      conversations: new Map(),
      messages: new Map(),
      activeConversationId: null,
      drafts: new Map(),
      mamQueryStates: new Map(),
    })
    connectionStore.setState({
      status: 'offline',
    })

    vi.clearAllMocks()

    // Clear mock functions manually to ensure they are clean
    Object.values(mockClient.chat).forEach((mockFn) => {
      if (vi.isMockFunction(mockFn)) {
        mockFn.mockClear()
      }
    })
  })

  describe('sendMessage', () => {
    it('should call client.chat.sendMessage with correct arguments', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      mockClient.chat.sendMessage.mockResolvedValue('msg-id-1')

      const replyTo = { id: 'reply-to-id' }
      const attachment = { url: 'http://example.com/file', name: 'file.txt', size: 100, type: 'text/plain' }

      let messageId: string | undefined
      await act(async () => {
        messageId = await result.current.sendMessage('alice@example.com', 'Hello', 'chat', replyTo, attachment)
      })

      expect(messageId).toBe('msg-id-1')
      expect(mockClient.chat.sendMessage).toHaveBeenCalledWith(
        'alice@example.com',
        'Hello',
        'chat',
        replyTo,
        undefined,
        attachment
      )
    })
  })

  describe('setActiveConversation', () => {
    it('should load cache and set active conversation', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      let loadCalled = false
      const originalLoad = chatStore.getState().loadMessagesFromCache
      chatStore.setState({
        loadMessagesFromCache: vi.fn().mockImplementation(async (id, options) => {
          loadCalled = true
          return []
        })
      })

      await act(async () => {
        await result.current.setActiveConversation('alice@example.com')
      })

      expect(loadCalled).toBe(true)
      expect(chatStore.getState().activeConversationId).toBe('alice@example.com')

      // Restore
      chatStore.setState({ loadMessagesFromCache: originalLoad })
    })

    it('should set active conversation to null without loading cache', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      const loadMessagesFromCache = vi.spyOn(chatStore.getState(), 'loadMessagesFromCache')

      await act(async () => {
        await result.current.setActiveConversation(null)
      })

      expect(loadMessagesFromCache).not.toHaveBeenCalled()
      expect(chatStore.getState().activeConversationId).toBeNull()
    })
  })

  describe('conversation store actions', () => {
    it('should call addConversation', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      act(() => {
        result.current.addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 0 })
      })

      expect(chatStore.getState().conversations.has('bob@example.com')).toBe(true)
    })

    it('should call deleteConversation', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 0 })

      act(() => {
        result.current.deleteConversation('bob@example.com')
      })

      expect(chatStore.getState().conversations.has('bob@example.com')).toBe(false)
    })

    it('should call markAsRead', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 5 })

      act(() => {
        result.current.markAsRead('bob@example.com')
      })

      expect(chatStore.getState().conversations.get('bob@example.com')?.unreadCount).toBe(0)
    })

    it('should call archiveConversation and unarchiveConversation', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 0 })

      act(() => {
        result.current.archiveConversation('bob@example.com')
      })

      expect(chatStore.getState().isArchived('bob@example.com')).toBe(true)
      expect(result.current.isArchived('bob@example.com')).toBe(true)

      act(() => {
        result.current.unarchiveConversation('bob@example.com')
      })

      expect(chatStore.getState().isArchived('bob@example.com')).toBe(false)
      expect(result.current.isArchived('bob@example.com')).toBe(false)
    })
  })

  describe('client chat actions', () => {
    it('should call sendChatState', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      await act(async () => {
        await result.current.sendChatState('alice@example.com', 'composing', 'chat')
      })

      expect(mockClient.chat.sendChatState).toHaveBeenCalledWith('alice@example.com', 'composing', 'chat')
    })

    it('should call sendReaction', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      await act(async () => {
        await result.current.sendReaction('alice@example.com', 'msg-1', ['👍'], 'chat')
      })

      expect(mockClient.chat.sendReaction).toHaveBeenCalledWith('alice@example.com', 'msg-1', ['👍'], 'chat')
    })

    it('should call sendCorrection', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })
      const attachment = { url: 'http://example.com/file2', name: 'file2.txt', size: 200, type: 'text/plain' }

      await act(async () => {
        await result.current.sendCorrection('alice@example.com', 'msg-1', 'corrected text', attachment)
      })

      expect(mockClient.chat.sendCorrection).toHaveBeenCalledWith('alice@example.com', 'msg-1', 'corrected text', 'chat', attachment)
    })

    it('should call retractMessage', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      await act(async () => {
        await result.current.retractMessage('alice@example.com', 'msg-1')
      })

      expect(mockClient.chat.sendRetraction).toHaveBeenCalledWith('alice@example.com', 'msg-1', 'chat')
    })

    it('should call sendEasterEgg', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      await act(async () => {
        await result.current.sendEasterEgg('alice@example.com', 'chat', 'confetti')
      })

      expect(mockClient.chat.sendEasterEgg).toHaveBeenCalledWith('alice@example.com', 'chat', 'confetti')
    })
  })

  describe('draft and marker actions', () => {
    it('should set, get, and clear draft', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      act(() => {
        result.current.setDraft('alice@example.com', 'Hello Alice')
      })

      expect(result.current.getDraft('alice@example.com')).toBe('Hello Alice')

      act(() => {
        result.current.clearDraft('alice@example.com')
      })

      expect(result.current.getDraft('alice@example.com')).toBe('')
    })

    it('should call clearFirstNewMessageId', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 0, firstNewMessageId: 'msg-1' })

      act(() => {
        result.current.clearFirstNewMessageId('bob@example.com')
      })

      expect(chatStore.getState().conversations.get('bob@example.com')?.firstNewMessageId).toBeUndefined()
    })

    it('should call updateLastSeenMessageId', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().addConversation({ id: 'bob@example.com', type: 'chat', name: 'Bob', unreadCount: 0 })

      act(() => {
        result.current.updateLastSeenMessageId('bob@example.com', 'msg-2')
      })

      expect(chatStore.getState().conversations.get('bob@example.com')?.lastSeenMessageId).toBe('msg-2')
    })

    it('should call clearAnimation', () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      chatStore.getState().triggerAnimation('alice@example.com', 'confetti')

      act(() => {
        result.current.clearAnimation()
      })

      expect(chatStore.getState().activeAnimation).toBeNull()
    })
  })

  describe('fetchHistory', () => {
    it('should not fetch if connection is offline', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      await act(async () => {
        await result.current.fetchHistory('alice@example.com')
      })

      expect(mockClient.chat.queryMAM).not.toHaveBeenCalled()
    })

    it('should fetch history and set MAM loading state', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      connectionStore.setState({ status: 'online' })
      chatStore.getState().addConversation({ id: 'alice@example.com', type: 'chat', name: 'Alice', unreadCount: 0 })

      await act(async () => {
        await result.current.fetchHistory('alice@example.com')
      })

      expect(mockClient.chat.queryMAM).toHaveBeenCalledWith({ with: 'alice@example.com' })
    })

    it('should pass start time if there are cached messages', async () => {
      const { result } = renderHook(() => useChatActions(), { wrapper })

      connectionStore.setState({ status: 'online' })
      chatStore.getState().addConversation({ id: 'alice@example.com', type: 'chat', name: 'Alice', unreadCount: 0 })

      const timestamp = new Date('2023-01-01T12:00:00Z')
      chatStore.getState().addMessage({
        id: 'msg-1',
        conversationId: 'alice@example.com',
        type: 'chat',
        from: 'alice@example.com',
        body: 'hello',
        timestamp,
        isOutgoing: false
      })

      await act(async () => {
        await result.current.fetchHistory('alice@example.com')
      })

      const expectedStartTime = new Date(timestamp.getTime() + 1).toISOString()
      expect(mockClient.chat.queryMAM).toHaveBeenCalledWith({ with: 'alice@example.com', start: expectedStartTime })
    })
  })
})
