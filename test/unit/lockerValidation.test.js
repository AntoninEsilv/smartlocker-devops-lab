/**
 * Unit tests for src/utils/lockerValidation.js (pure function: no Express, no MongoDB).
 */
import { describe, it, expect } from 'vitest'
import { validateLocker } from '../../src/utils/lockerValidation.js'

const locker = { number: 'A-01', size: 'M', hub_id: '64b7f0c2a1b2c3d4e5f60718', status: 'AVAILABLE' }

describe('validateLocker', () => {
  it('returns null for a valid locker', () => {
    expect(validateLocker(locker)).toBeNull()
  })

  it('rejects a missing field', () => {
    expect(validateLocker({ number: 'A-01', size: 'M' })).toMatch(/Missing required fields/)
  })

  it('rejects an empty number', () => {
    expect(validateLocker({ ...locker, number: ' ' })).toBe('number must be a non-empty string')
  })

  it('rejects a size other than S, M or L', () => {
    expect(validateLocker({ ...locker, size: 'XL' })).toBe('size must be one of: S, M, L')
  })

  it('rejects a hub_id that is not a MongoDB id', () => {
    expect(validateLocker({ ...locker, hub_id: 1 })).toBe('hub_id must be a valid hub id')
    expect(validateLocker({ ...locker, hub_id: 'abc' })).toBe('hub_id must be a valid hub id')
  })

  it('rejects an unknown status', () => {
    expect(validateLocker({ ...locker, status: 'BROKEN' })).toBe('status must be one of: AVAILABLE, OUT_OF_SERVICE')
  })
})
