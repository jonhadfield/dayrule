import { afterEach, describe, expect, it, vi } from 'vitest'
import { __setWaitingForTests, applyUpdate, useAppUpdate } from './pwa'

afterEach(() => {
  __setWaitingForTests(null)
  useAppUpdate.setState({ ready: false })
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('applyUpdate', () => {
  it('reloads after SKIP_WAITING even when controllerchange never fires', async () => {
    vi.useFakeTimers()
    const worker = { postMessage: vi.fn() } as unknown as ServiceWorker
    __setWaitingForTests(worker)
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { addEventListener: vi.fn() },
    })
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })

    applyUpdate()
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(400)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads once when controllerchange fires before the timeout', async () => {
    vi.useFakeTimers()
    const worker = { postMessage: vi.fn() } as unknown as ServiceWorker
    __setWaitingForTests(worker)

    let onChange: (() => void) | undefined
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        addEventListener: (type: string, listener: () => void) => {
          if (type === 'controllerchange') onChange = listener
        },
      },
    })
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })

    applyUpdate()
    onChange?.()
    expect(reload).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(400)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads when nothing is waiting', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    applyUpdate()
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
