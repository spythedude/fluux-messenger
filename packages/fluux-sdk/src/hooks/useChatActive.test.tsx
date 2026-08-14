/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useChatActive } from './useChatActive'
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

describe('useChatActive hook', () => {
  beforeEach(() => {
    // Reset store state before each test
    chatStore.setState({
      conversations: new Map(),
      messages: new Map(),
      activeConversationId: null,
      drafts: new Map(),
      activeAnimation: null,
      targetMessageId: null,
      mamQueryStates: new Map(),
    })

    connectionStore.setState({
      status: 'offline',
      serverInfo: null
    })

    // Reset mock client calls
    vi.clearAllMocks()
  })

  describe('activeConversation and activeMessages reactivity', () => {
    it('should return null for activeConversation and empty array for activeMessages initially', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      expect(result.current.activeConversationId).toBeNull()
      expect(result.current.activeConversation).toBeNull()
      expect(result.current.activeMessages).toEqual([])
    })

    it('should update activeConversation when a conversation is set as active', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().setActiveConversation('alice@example.com')
      })

      expect(result.current.activeConversationId).toBe('alice@example.com')
      expect(result.current.activeConversation?.name).toBe('Alice')
    })

    it('should update activeMessages when messages are added to the active conversation', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().setActiveConversation('alice@example.com')
      })

      expect(result.current.activeMessages).toHaveLength(0)

      act(() => {
        chatStore.getState().addMessage({
          type: 'chat',
          id: 'msg-1',
          conversationId: 'alice@example.com',
          from: 'alice@example.com',
          body: 'Hello!',
          timestamp: new Date(),
          isOutgoing: false,
        })
      })

      expect(result.current.activeMessages).toHaveLength(1)
      expect(result.current.activeMessages[0].body).toBe('Hello!')
    })

    it('should not update activeMessages when messages are added to a non-active conversation', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().addConversation({
          id: 'bob@example.com',
          name: 'Bob',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().setActiveConversation('alice@example.com')
      })

      act(() => {
        chatStore.getState().addMessage({
          type: 'chat',
          id: 'msg-1',
          conversationId: 'bob@example.com',
          from: 'bob@example.com',
          body: 'Hey!',
          timestamp: new Date(),
          isOutgoing: false,
        })
      })

      expect(result.current.activeMessages).toHaveLength(0)
    })
  })

  describe('actions', () => {
    it('setActiveConversation should load messages from cache and update store', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
      })

      // Mock the loadMessagesFromCache method on the store
      const loadMessagesSpy = vi.spyOn(chatStore.getState(), 'loadMessagesFromCache')

      await act(async () => {
        await result.current.setActiveConversation('alice@example.com')
      })

      expect(loadMessagesSpy).toHaveBeenCalledWith('alice@example.com', { limit: 100 })
      expect(chatStore.getState().activeConversationId).toBe('alice@example.com')
      expect(result.current.activeConversationId).toBe('alice@example.com')

      loadMessagesSpy.mockRestore()
    })

    it('sendMessage should call client.chat.sendMessage', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      await act(async () => {
        await result.current.sendMessage('alice@example.com', 'Hello', 'chat')
      })

      expect(mockClient.chat.sendMessage).toHaveBeenCalledWith(
        'alice@example.com',
        'Hello',
        'chat',
        undefined,
        undefined,
        undefined
      )
    })

    it('sendChatState should call client.chat.sendChatState', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      await act(async () => {
        await result.current.sendChatState('alice@example.com', 'composing', 'chat')
      })

      expect(mockClient.chat.sendChatState).toHaveBeenCalledWith(
        'alice@example.com',
        'composing',
        'chat'
      )
    })

    it('sendReaction should call client.chat.sendReaction', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      await act(async () => {
        await result.current.sendReaction('alice@example.com', 'msg-1', ['👍'], 'chat')
      })

      expect(mockClient.chat.sendReaction).toHaveBeenCalledWith(
        'alice@example.com',
        'msg-1',
        ['👍'],
        'chat'
      )
    })

    it('draft management (setDraft, getDraft, clearDraft) should interact with store correctly', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      // Initial state
      expect(result.current.getDraft('alice@example.com')).toBe('')

      // Set draft
      act(() => {
        result.current.setDraft('alice@example.com', 'Draft message')
      })

      expect(result.current.getDraft('alice@example.com')).toBe('Draft message')

      // Clear draft
      act(() => {
        result.current.clearDraft('alice@example.com')
      })

      expect(result.current.getDraft('alice@example.com')).toBe('')
    })

    it('markAsRead should call store method', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 5,
        })
      })

      expect(chatStore.getState().conversations.get('alice@example.com')?.unreadCount).toBe(5)

      act(() => {
        result.current.markAsRead('alice@example.com')
      })

      expect(chatStore.getState().conversations.get('alice@example.com')?.unreadCount).toBe(0)
    })

    it('clearFirstNewMessageId should clear the marker', () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 1,
          firstNewMessageId: 'msg-1'
        })
      })

      expect(chatStore.getState().conversations.get('alice@example.com')?.firstNewMessageId).toBe('msg-1')

      act(() => {
        result.current.clearFirstNewMessageId('alice@example.com')
      })

      expect(chatStore.getState().conversations.get('alice@example.com')?.firstNewMessageId).toBeUndefined()
    })

    it('fetchHistory should query MAM if online and active chat', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        connectionStore.setState({ status: 'online' })
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().setActiveConversation('alice@example.com')
      })

      await act(async () => {
        await result.current.fetchHistory()
      })

      expect(mockClient.chat.queryMAM).toHaveBeenCalledWith({
        with: 'alice@example.com',
      })
    })

    it('fetchHistory should not query MAM if offline', async () => {
      const { result } = renderHook(() => useChatActive(), { wrapper })

      act(() => {
        connectionStore.setState({ status: 'offline' })
        chatStore.getState().addConversation({
          id: 'alice@example.com',
          name: 'Alice',
          type: 'chat',
          unreadCount: 0,
        })
        chatStore.getState().setActiveConversation('alice@example.com')
      })

      await act(async () => {
        await result.current.fetchHistory()
      })

      expect(mockClient.chat.queryMAM).not.toHaveBeenCalled()
    })
  })
})
