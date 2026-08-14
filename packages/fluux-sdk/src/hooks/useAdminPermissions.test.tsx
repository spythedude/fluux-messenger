import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAdminPermissions } from './useAdminPermissions'
import { adminStore } from '../stores'
import { USER_COMMANDS } from './adminCommands'

describe('useAdminPermissions', () => {
  beforeEach(() => {
    adminStore.getState().reset()
  })

  describe('isAdmin', () => {
    it('returns true when adminStore is admin', () => {
      adminStore.setState({ isAdmin: true })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.isAdmin).toBe(true)
    })

    it('returns false when adminStore is not admin', () => {
      adminStore.setState({ isAdmin: false })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.isAdmin).toBe(false)
    })
  })

  describe('hasUserCommands', () => {
    it('returns true when a user command is present', () => {
      // Get the first available user command for testing
      const firstUserCommand = Array.from(USER_COMMANDS)[0]
      adminStore.setState({
        commands: [{ node: firstUserCommand, name: 'Test User Command' }],
      })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.hasUserCommands).toBe(true)
    })

    it('returns false when no user commands are present', () => {
      adminStore.setState({
        commands: [{ node: 'some-other-command', name: 'Other Command' }],
      })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.hasUserCommands).toBe(false)
    })

    it('returns false when commands list is empty', () => {
      adminStore.setState({ commands: [] })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.hasUserCommands).toBe(false)
    })
  })

  describe('canManageUser', () => {
    it('returns false for invalid jid (no domain)', () => {
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('invalid-jid')).toBe(false)
    })

    it('returns true when vhosts is empty and user is admin', () => {
      adminStore.setState({ vhosts: [], isAdmin: true })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('user@example.com')).toBe(true)
    })

    it('returns false when vhosts is empty and user is not admin', () => {
      adminStore.setState({ vhosts: [], isAdmin: false })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('user@example.com')).toBe(false)
    })

    it('returns true when user domain is in vhosts list', () => {
      adminStore.setState({ vhosts: ['example.com', 'other.com'] })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('user@example.com')).toBe(true)
    })

    it('returns false when user domain is not in vhosts list', () => {
      adminStore.setState({ vhosts: ['example.com', 'other.com'] })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('user@unknown.com')).toBe(false)
    })

    it('handles jids with resources correctly', () => {
      adminStore.setState({ vhosts: ['example.com'] })
      const { result } = renderHook(() => useAdminPermissions())
      expect(result.current.canManageUser('user@example.com/mobile')).toBe(true)
    })
  })
})
