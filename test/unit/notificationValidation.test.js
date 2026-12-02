/**
 * Unit tests for src/utils/notificationValidation.js.
 * Pure functions only — no Express or MongoDB involved.
 */
import { describe, it, expect } from 'vitest'
import {
  normalizeChannel,
  isValidNotification
} from '../../src/utils/notificationValidation.js'

describe('normalizeChannel', () => {
  it('normalizes email and SMS casing', () => {
    expect(normalizeChannel('EMAIL')).toBe('email')
    expect(normalizeChannel(' email ')).toBe('email')
    expect(normalizeChannel('sms')).toBe('SMS')
    expect(normalizeChannel('SMS')).toBe('SMS')
  })

  it('returns trimmed value for unknown strings and preserves non-strings', () => {
    expect(normalizeChannel(' push ')).toBe('push')
    expect(normalizeChannel(123)).toBe(123)
  })
})

describe('isValidNotification', () => {
  it('returns true for a valid notification object', () => {
    expect(isValidNotification({
      reservation_id: '665f1c2b8a1e4b3c9d0e1f2a',
      channel: 'email',
      sent_at: '2025-03-01T08:30:00Z',
      delivery_status: 'SENT'
    })).toBe(true)

    expect(isValidNotification({
      reservation_id: '665f1c2b8a1e4b3c9d0e1f2b',
      channel: 'sms'
    })).toBe(true)
  })

  it('returns false when payload or fields are invalid', () => {
    expect(isValidNotification(null)).toBe(false)
    expect(isValidNotification({ channel: 'email' })).toBe(false)
    expect(isValidNotification({ reservation_id: 0, channel: 'email' })).toBe(false)
    expect(isValidNotification({ reservation_id: 101, channel: 'email' })).toBe(false)
    expect(isValidNotification({ reservation_id: '665f1c2b8a1e4b3c9d0e1f2a', channel: 'push' })).toBe(false)
    expect(isValidNotification({ reservation_id: '665f1c2b8a1e4b3c9d0e1f2a', channel: 'email', delivery_status: 'UNKNOWN' })).toBe(false)
    expect(isValidNotification({ reservation_id: '665f1c2b8a1e4b3c9d0e1f2a', channel: 'email', sent_at: 'not-a-date' })).toBe(false)
  })
})
