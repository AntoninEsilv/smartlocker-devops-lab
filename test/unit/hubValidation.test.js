/**
 * Unit tests for src/utils/hubValidation.js (pure function: no Express, no MongoDB).
 */
import { describe, it, expect } from 'vitest'
import { validateHub } from '../../src/utils/hubValidation.js'

const hub = { name: 'Hall A', address: '12 avenue Léonard de Vinci', opening_hours: 'Mon-Fri 08:00-18:00' }

describe('validateHub', () => {
  it('returns null for a valid hub', () => {
    expect(validateHub(hub)).toBeNull()
  })

  it('rejects a missing field', () => {
    expect(validateHub({ name: 'Hall A' })).toMatch(/Missing required fields/)
    expect(validateHub(undefined)).toMatch(/Missing required fields/)
  })

  it('rejects empty or non-string values', () => {
    expect(validateHub({ ...hub, name: '  ' })).toBe('name must be a non-empty string')
    expect(validateHub({ ...hub, address: 12 })).toBe('address must be a non-empty string')
    expect(validateHub({ ...hub, opening_hours: '' })).toBe('opening_hours must be a non-empty string')
  })
})
