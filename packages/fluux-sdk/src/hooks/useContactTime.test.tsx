/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useContactTime } from './useContactTime'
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

describe('useContactTime hook', () => {
  const systemTime = new Date('2024-01-01T12:00:00Z').getTime()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(systemTime)
    vi.clearAllMocks()

    // Default Intl mock for 24h testing, we can override later for 12h
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function() {
      return {
        format: () => '15:00', // Contains '15' -> no 12h format
        resolvedOptions: () => ({} as any),
        formatToParts: () => [],
        formatRange: () => '',
        formatRangeToParts: () => [],
      } as unknown as Intl.DateTimeFormat
    } as any)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('returns null when bareJid is null', () => {
    const { result } = renderHook(() => useContactTime(null), { wrapper })
    expect(result.current).toBeNull()
    expect(mockClient.entityTime.getCached).not.toHaveBeenCalled()
    expect(mockClient.entityTime.queryTime).not.toHaveBeenCalled()
  })

  it('returns computed time based on cached data when supported', () => {
    mockClient.entityTime.getCached.mockReturnValue({
      supported: true,
      offsetMinutes: 120, // UTC+2 (should result in 14:00 since UTC is 12:00)
    })

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })
    expect(result.current).toBe('14:00')
    expect(mockClient.entityTime.getCached).toHaveBeenCalledWith('user@example.com')
    expect(mockClient.entityTime.queryTime).not.toHaveBeenCalled()
  })

  it('returns null when cached data indicates not supported', () => {
    mockClient.entityTime.getCached.mockReturnValue({
      supported: false,
    })

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })
    expect(result.current).toBeNull()
    expect(mockClient.entityTime.getCached).toHaveBeenCalledWith('user@example.com')
    expect(mockClient.entityTime.queryTime).not.toHaveBeenCalled()
  })

  it('queries time when not cached and formats response', async () => {
    mockClient.entityTime.getCached.mockReturnValue(undefined)

    let resolveQuery: (val: any) => void = () => {}
    const queryPromise = new Promise(resolve => { resolveQuery = resolve })
    mockClient.entityTime.queryTime.mockReturnValue(queryPromise)

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })

    // Initially null while querying
    expect(result.current).toBeNull()
    expect(mockClient.entityTime.queryTime).toHaveBeenCalledWith('user@example.com')

    // Resolve the query with UTC-5 (offset = -300 minutes -> 07:00 since UTC is 12:00)
    await act(async () => {
      resolveQuery({ supported: true, offsetMinutes: -300 })
      await queryPromise
    })

    expect(result.current).toBe('07:00')
  })

  it('returns null if queried time indicates unsupported', async () => {
    mockClient.entityTime.getCached.mockReturnValue(undefined)

    let resolveQuery: (val: any) => void = () => {}
    const queryPromise = new Promise(resolve => { resolveQuery = resolve })
    mockClient.entityTime.queryTime.mockReturnValue(queryPromise)

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })

    await act(async () => {
      resolveQuery({ supported: false })
      await queryPromise
    })

    expect(result.current).toBeNull()
  })

  it('ignores delayed promise resolution if jid changes', async () => {
    mockClient.entityTime.getCached.mockReturnValue(undefined)

    let resolveQuery1: (val: any) => void = () => {}
    const queryPromise1 = new Promise(resolve => { resolveQuery1 = resolve })

    let resolveQuery2: (val: any) => void = () => {}
    const queryPromise2 = new Promise(resolve => { resolveQuery2 = resolve })

    mockClient.entityTime.queryTime
      .mockReturnValueOnce(queryPromise1)
      .mockReturnValueOnce(queryPromise2)

    const { result, rerender } = renderHook(
      ({ jid }) => useContactTime(jid),
      { wrapper, initialProps: { jid: 'user1@example.com' } }
    )

    expect(mockClient.entityTime.queryTime).toHaveBeenCalledWith('user1@example.com')

    // Switch contact before first query resolves
    rerender({ jid: 'user2@example.com' })
    expect(mockClient.entityTime.queryTime).toHaveBeenCalledWith('user2@example.com')

    // Resolve first query
    await act(async () => {
      resolveQuery1({ supported: true, offsetMinutes: 60 })
      await queryPromise1
    })

    // Should still be null since we are now looking at user2
    expect(result.current).toBeNull()

    // Resolve second query
    await act(async () => {
      resolveQuery2({ supported: true, offsetMinutes: 120 })
      await queryPromise2
    })

    // Now it should show user2's time (14:00)
    expect(result.current).toBe('14:00')
  })

  it('updates time every minute via setInterval', () => {
    mockClient.entityTime.getCached.mockReturnValue({
      supported: true,
      offsetMinutes: 0, // UTC (should start at 12:00)
    })

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })
    expect(result.current).toBe('12:00')

    // Advance by 60 seconds
    act(() => {
      vi.advanceTimersByTime(60000)
    })

    expect(result.current).toBe('12:01')
  })

  it('formats correctly in 12-hour locale', () => {
    // Override default Intl mock to simulate a 12h locale
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function() {
      return {
        format: () => '3:00 PM', // Contains '3' -> use 12h format
        resolvedOptions: () => ({} as any),
        formatToParts: () => [],
        formatRange: () => '',
        formatRangeToParts: () => [],
      } as unknown as Intl.DateTimeFormat
    } as any)

    mockClient.entityTime.getCached.mockReturnValue({
      supported: true,
      offsetMinutes: 120, // UTC+2 (should result in 14:00 -> 2:00 PM)
    })

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })
    expect(result.current).toBe('2:00 PM')
  })

  it('formats correctly in 12-hour locale for AM times', () => {
    // Override default Intl mock to simulate a 12h locale
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function() {
      return {
        format: () => '3:00 PM', // Contains '3' -> use 12h format
        resolvedOptions: () => ({} as any),
        formatToParts: () => [],
        formatRange: () => '',
        formatRangeToParts: () => [],
      } as unknown as Intl.DateTimeFormat
    } as any)

    mockClient.entityTime.getCached.mockReturnValue({
      supported: true,
      offsetMinutes: -300, // UTC-5 (should result in 07:00 -> 7:00 AM)
    })

    const { result } = renderHook(() => useContactTime('user@example.com'), { wrapper })
    expect(result.current).toBe('7:00 AM')
  })
})
