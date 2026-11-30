import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const unlockFromDevice = vi.fn()
const keyringLock = vi.fn()

vi.mock('../crypto/client', () => ({
  keyring: () => ({
    lock: keyringLock,
    unlockFromDevice,
    rememberDevice: vi.fn(),
    forgetDevice: vi.fn(),
  }),
}))

vi.mock('./profile', () => ({
  profiles: {
    get: vi.fn(),
    save: vi.fn(),
    update: vi.fn(),
    clear: vi.fn(),
  },
}))

import { profiles } from './profile'
import { lock, resume, useAccount } from './session'

const profile = {
  key: 'current' as const,
  userId: 'u1',
  email: 'ada@example.com',
  salt: 's',
  kdf: { v: 1 as const, ops: 1, mem: 1 },
  wrappedPassword: { nonce: 'n', ciphertext: 'c' },
  remember: true,
}

beforeEach(() => {
  sessionStorage.clear()
  keyringLock.mockReset().mockResolvedValue(undefined)
  unlockFromDevice.mockReset().mockResolvedValue(true)
  vi.mocked(profiles.get).mockReset().mockResolvedValue(profile)
  useAccount.setState({
    status: 'unlocked',
    profile,
    suggestTwoStep: false,
  })
})

afterEach(() => {
  sessionStorage.clear()
})

describe('lock with Stay unlocked', () => {
  it('shows the locked screen without relying on a reload', async () => {
    await lock()
    expect(keyringLock).toHaveBeenCalledOnce()
    expect(useAccount.getState().status).toBe('locked')
    expect(useAccount.getState().profile).toEqual(profile)
  })

  it('does not auto-unlock from the device key after Lock now', async () => {
    await lock()
    await resume()
    expect(unlockFromDevice).not.toHaveBeenCalled()
    expect(useAccount.getState().status).toBe('locked')
  })

  it('still auto-unlocks on a fresh tab when Stay unlocked is on', async () => {
    await resume()
    expect(unlockFromDevice).toHaveBeenCalledWith('u1')
    expect(useAccount.getState().status).toBe('unlocked')
  })
})
