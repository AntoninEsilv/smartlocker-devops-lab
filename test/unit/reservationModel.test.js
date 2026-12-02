/**
 * Unit tests for the Reservation Mongoose model: document middleware and
 * query helpers, checked without any database.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import Reservation from '../../src/models/reservation.model.js'

const userId = new mongoose.Types.ObjectId()
const lockerId = new mongoose.Types.ObjectId()

describe('Reservation model', () => {
  it('a new reservation is PENDING_PAYMENT by default', () => {
    const reservation = new Reservation({ user_id: userId, locker_id: lockerId, start_time: '2026-12-10T10:00:00Z', end_time: '2026-12-10T12:00:00Z' })
    expect(reservation.status).toBe('PENDING_PAYMENT')
  })

  it('validate middleware: rejects a period that ends before it starts', async () => {
    const reservation = new Reservation({ user_id: userId, locker_id: lockerId, start_time: '2026-12-10T12:00:00Z', end_time: '2026-12-10T10:00:00Z' })
    await expect(reservation.validate()).rejects.toThrow('end_time must be after start_time')
  })

  it('schema validation: rejects an unknown status', async () => {
    const reservation = new Reservation({ user_id: userId, locker_id: lockerId, start_time: '2026-12-10T10:00:00Z', end_time: '2026-12-10T12:00:00Z', status: 'PAID' })
    await expect(reservation.validate()).rejects.toThrow(/status/)
  })

  it('query helpers build the expected MongoDB filters', () => {
    expect(Reservation.find().active().getFilter()).toEqual({ status: { $in: ['PENDING_PAYMENT', 'CONFIRMED'] } })
    expect(Reservation.find().forLocker(lockerId).getFilter()).toEqual({ locker_id: lockerId })
    expect(Reservation.find().byStatus('EXPIRED').forUser(userId).getFilter()).toEqual({ status: 'EXPIRED', user_id: userId })
    expect(Reservation.find().byStatus().forLocker().forUser().getFilter()).toEqual({})

    const start = '2026-12-10T10:00:00Z'
    const end = '2026-12-10T12:00:00Z'
    expect(Reservation.find().overlapping(start, end).getFilter()).toEqual({
      start_time: { $lt: new Date(end) },
      end_time: { $gt: new Date(start) }
    })
  })
})
