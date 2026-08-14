/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi, type MockInstance } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createActor } from 'xstate'
import { useSystemState } from './useSystemState'
import { PresenceContext } from '../provider/PresenceContext'
import { presenceMachine } from '../core/presenceMachine'

let presenceActor: ReturnType<typeof createActor<typeof presenceMachine>>
let sendSpy: MockInstance

function wrapper({ children }: { children: ReactNode }) {
  return (
    <PresenceContext.Provider value={{ presenceActor }}>
      {children}
    </PresenceContext.Provider>
  )
}

describe('useSystemState hook', () => {
  beforeEach(() => {
    presenceActor = createActor(presenceMachine).start()
    sendSpy = vi.spyOn(presenceActor, 'send')
    vi.clearAllMocks()
  })

  describe('notifySystemState', () => {
    it('should send IDLE_DETECTED with since date when state is idle', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })
      const now = new Date()

      act(() => {
        result.current.notifySystemState('idle', now)
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'IDLE_DETECTED', since: now })
    })

    it('should not send IDLE_DETECTED if since date is not provided when state is idle', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySystemState('idle')
      })

      expect(sendSpy).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'IDLE_DETECTED' }))
    })

    it('should send ACTIVITY_DETECTED when state is active', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySystemState('active')
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'ACTIVITY_DETECTED' })
    })

    it('should send SLEEP_DETECTED when state is asleep', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySystemState('asleep')
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'SLEEP_DETECTED' })
    })

    it('should send WAKE_DETECTED when state is awake', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySystemState('awake')
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'WAKE_DETECTED' })
    })

    it('should not send events for visible or hidden states', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySystemState('visible')
        result.current.notifySystemState('hidden')
      })

      expect(sendSpy).not.toHaveBeenCalled()
    })
  })

  describe('convenience methods', () => {
    it('notifyIdle should call notifySystemState with idle', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })
      const now = new Date()

      act(() => {
        result.current.notifyIdle(now)
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'IDLE_DETECTED', since: now })
    })

    it('notifyActive should call notifySystemState with active', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifyActive()
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'ACTIVITY_DETECTED' })
    })

    it('notifySleep should call notifySystemState with asleep', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifySleep()
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'SLEEP_DETECTED' })
    })

    it('notifyWake should call notifySystemState with awake', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      act(() => {
        result.current.notifyWake()
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'WAKE_DETECTED' })
    })
  })

  describe('autoAwayConfig', () => {
    it('should return initial autoAwayConfig', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })

      expect(result.current.autoAwayConfig).toBeDefined()
      expect(result.current.autoAwayConfig.enabled).toBeDefined()
    })

    it('setAutoAwayConfig should send SET_AUTO_AWAY_CONFIG event', () => {
      const { result } = renderHook(() => useSystemState(), { wrapper })
      const config = { enabled: true, thresholdSeconds: 120 }

      act(() => {
        result.current.setAutoAwayConfig(config)
      })

      expect(sendSpy).toHaveBeenCalledWith({ type: 'SET_AUTO_AWAY_CONFIG', config })
    })
  })
})
