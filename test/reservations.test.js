/**
 * Integration tests for /api/reservations (Jira SMAR-24), with Mongoose and MongoDB.
 * Every test starts from an empty Reservations collection and one user.
 */
import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import app from '../src/app.js'
import Reservation from '../src/models/reservation.model.js'
import User from '../src/models/user.model.js'
import Hub from '../src/models/hub.model.js'
import Locker from '../src/models/locker.model.js'
import { HOLD_MINUTES } from '../src/utils/reservationValidation.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

const MINUTE = 60 * 1000
let user
let lockerA // the locker booked in most tests
let lockerB
let brokenLocker // OUT_OF_SERVICE

// A booking of locker A-01 from 10:00 to 12:00 for the test user
const booking = (overrides = {}) => ({
  user_id: user._id.toString(),
  locker_id: lockerA,
  start_time: '2026-12-10T10:00:00.000Z',
  end_time: '2026-12-10T12:00:00.000Z',
  ...overrides
})

const create = (body) => request(app).post('/api/reservations').send(body)

describe('Reservations API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDb('reservations')
  }, 60000)

  afterAll(async () => {
    await closeTestDb()
  })

  beforeEach(async () => {
    await clearTestDb()
    user = await User.create({ name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student' })
    const hub = await Hub.create({ name: 'Hall A', address: '12 avenue Léonard de Vinci, 92400 Courbevoie', opening_hours: 'Mon-Fri 07:30-20:00' })
    const lockers = await Locker.create([
      { number: 'A-01', size: 'M', hub_id: hub._id },
      { number: 'A-02', size: 'L', hub_id: hub._id },
      { number: 'A-03', size: 'S', hub_id: hub._id, status: 'OUT_OF_SERVICE' }
    ])
    ;[lockerA, lockerB, brokenLocker] = lockers.map((l) => l._id.toString())
  })

  describe('POST /api/reservations', () => {
    it('creates the booking in PENDING_PAYMENT, held for 15 minutes (201)', async () => {
      const before = Date.now()
      const res = await create(booking())

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('_id')
      expect(res.body).toMatchObject({ ...booking(), status: 'PENDING_PAYMENT' })
      const holdMs = Date.parse(res.body.hold_expires_at) - before
      expect(holdMs).toBeGreaterThanOrEqual(HOLD_MINUTES * MINUTE)
      expect(holdMs).toBeLessThan(HOLD_MINUTES * MINUTE + 5000)
      expect(res.body.hold_remaining_seconds).toBeGreaterThan(HOLD_MINUTES * 60 - 5)
      expect(res.body.hold_remaining_seconds).toBeLessThanOrEqual(HOLD_MINUTES * 60)

      expect(await Reservation.countDocuments()).toBe(1)
    })

    it('ignores the status and the hold sent by the client', async () => {
      const res = await create(booking({ status: 'CONFIRMED', hold_expires_at: '2030-01-01T00:00:00Z' }))
      expect(res.status).toBe(201)
      expect(res.body.status).toBe('PENDING_PAYMENT')
      expect(Date.parse(res.body.hold_expires_at)).toBeLessThan(Date.now() + HOLD_MINUTES * MINUTE + 5000)
    })

    it('returns 400 when a required field is missing', async () => {
      const res = await create({ user_id: user._id.toString(), locker_id: 4 })
      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/Missing required fields/)
    })

    it('returns 400 for an invalid user_id, locker_id or date', async () => {
      expect((await create(booking({ user_id: 1 }))).status).toBe(400)
      expect((await create(booking({ locker_id: 4 }))).status).toBe(400)
      expect((await create(booking({ start_time: 'tomorrow' }))).status).toBe(400)
    })

    it('returns 400 when end_time is not after start_time', async () => {
      const res = await create(booking({ end_time: '2026-12-10T09:00:00.000Z' }))
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('end_time must be after start_time')
    })

    it('returns 400 when the user does not exist', async () => {
      const res = await create(booking({ user_id: new mongoose.Types.ObjectId().toString() }))
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('user_id does not match any user')
    })

    it('returns 400 when the locker does not exist, 409 when it is out of service', async () => {
      const unknown = await create(booking({ locker_id: new mongoose.Types.ObjectId().toString() }))
      expect(unknown.status).toBe(400)
      expect(unknown.body.error).toBe('locker_id does not match any locker')

      const broken = await create(booking({ locker_id: brokenLocker }))
      expect(broken.status).toBe(409)
      expect(broken.body.error).toBe('This locker is out of service')
    })

    it('returns 409 when the locker is already booked on an overlapping period', async () => {
      await create(booking())
      const res = await create(booking({ start_time: '2026-12-10T11:00:00.000Z', end_time: '2026-12-10T13:00:00.000Z' }))
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('This locker is already booked on an overlapping period')
    })

    it('accepts back-to-back bookings and other lockers (201)', async () => {
      await create(booking())
      const next = await create(booking({ start_time: '2026-12-10T12:00:00.000Z', end_time: '2026-12-10T14:00:00.000Z' }))
      const otherLocker = await create(booking({ locker_id: lockerB }))
      expect(next.status).toBe(201)
      expect(otherLocker.status).toBe(201)
    })

    it('a cancelled booking no longer blocks its locker (201)', async () => {
      const first = await create(booking())
      await request(app).put(`/api/reservations/${first.body._id}`).send({ status: 'CANCELLED' })
      const res = await create(booking())
      expect(res.status).toBe(201)
    })
  })

  describe('GET /api/reservations', () => {
    beforeEach(async () => {
      const other = await User.create({ name: 'Lucas Moreau', email: 'lucas@edu.devinci.fr', role: 'Student' })
      await Reservation.create([
        booking({ status: 'CONFIRMED' }),
        booking({ locker_id: lockerB }),
        booking({ locker_id: lockerB, user_id: other._id, start_time: '2026-12-11T10:00:00.000Z', end_time: '2026-12-11T12:00:00.000Z', status: 'CANCELLED' })
      ])
    })

    it('lists all reservations (200)', async () => {
      const res = await request(app).get('/api/reservations')
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(3)
    })

    it('filters with the query helpers (?status=, ?locker_id=, ?user_id=)', async () => {
      const confirmed = await request(app).get('/api/reservations?status=CONFIRMED')
      expect(confirmed.body).toHaveLength(1)
      expect(confirmed.body[0].locker_id).toBe(lockerA)

      const onLockerB = await request(app).get(`/api/reservations?locker_id=${lockerB}`)
      expect(onLockerB.body).toHaveLength(2)

      const mine = await request(app).get(`/api/reservations?user_id=${user._id}&locker_id=${lockerB}`)
      expect(mine.body).toHaveLength(1)
      expect(mine.body[0].status).toBe('PENDING_PAYMENT')
    })

    it('returns 400 for an invalid filter', async () => {
      expect((await request(app).get('/api/reservations?status=PAID')).status).toBe(400)
      expect((await request(app).get('/api/reservations?locker_id=5')).status).toBe(400)
      expect((await request(app).get('/api/reservations?user_id=42')).status).toBe(400)
    })

    it('GET /api/reservations/:id returns one reservation, 400 for an invalid id, 404 when missing', async () => {
      const created = await Reservation.findOne({ status: 'CONFIRMED' })

      const ok = await request(app).get(`/api/reservations/${created._id}`)
      expect(ok.status).toBe(200)
      expect(ok.body.status).toBe('CONFIRMED')
      expect(ok.body.hold_remaining_seconds).toBeNull()

      expect((await request(app).get('/api/reservations/123')).status).toBe(400)
      const missing = await request(app).get(`/api/reservations/${new mongoose.Types.ObjectId()}`)
      expect(missing.status).toBe(404)
      expect(missing.body.error).toBe('Reservation not found')
    })
  })

  describe('PUT /api/reservations/:id', () => {
    it('confirms the booking after the payment: the countdown disappears (200)', async () => {
      const created = await create(booking())
      const res = await request(app).put(`/api/reservations/${created.body._id}`).send({ status: 'CONFIRMED' })

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ ...booking(), status: 'CONFIRMED', hold_expires_at: null, hold_remaining_seconds: null })
    })

    it('keeps the fields that are not sent (partial update)', async () => {
      const created = await create(booking())
      const res = await request(app).put(`/api/reservations/${created.body._id}`).send({ end_time: '2026-12-10T13:00:00.000Z' })

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ ...booking(), end_time: '2026-12-10T13:00:00.000Z', status: 'PENDING_PAYMENT' })
    })

    it('the client cannot extend the hold', async () => {
      const created = await create(booking())
      const res = await request(app).put(`/api/reservations/${created.body._id}`).send({ hold_expires_at: '2030-01-01T00:00:00Z' })
      expect(res.status).toBe(200)
      expect(res.body.hold_expires_at).toBe(created.body.hold_expires_at)
    })

    it('returns 400 when going back to PENDING_PAYMENT', async () => {
      const created = await create(booking())
      await request(app).put(`/api/reservations/${created.body._id}`).send({ status: 'CONFIRMED' })
      const res = await request(app).put(`/api/reservations/${created.body._id}`).send({ status: 'PENDING_PAYMENT' })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('A reservation cannot go back to PENDING_PAYMENT')
    })

    it('returns 400 for an invalid update or an unknown user', async () => {
      const created = await create(booking())
      const url = `/api/reservations/${created.body._id}`
      expect((await request(app).put(url).send({ status: 'PAID' })).status).toBe(400)
      expect((await request(app).put(url).send({ end_time: '2026-12-10T08:00:00.000Z' })).status).toBe(400)
      expect((await request(app).put(url).send({ user_id: new mongoose.Types.ObjectId().toString() })).status).toBe(400)
      expect((await request(app).put(url).send({ locker_id: new mongoose.Types.ObjectId().toString() })).status).toBe(400)
      expect((await request(app).put(url).send({ locker_id: brokenLocker })).status).toBe(409)
    })

    it('returns 409 when the new period overlaps another booking of the locker', async () => {
      await create(booking())
      const later = await create(booking({ start_time: '2026-12-10T14:00:00.000Z', end_time: '2026-12-10T16:00:00.000Z' }))
      const res = await request(app).put(`/api/reservations/${later.body._id}`).send({ start_time: '2026-12-10T11:00:00.000Z' })
      expect(res.status).toBe(409)
    })

    it('returns 400 for an invalid id and 404 for an unknown one', async () => {
      expect((await request(app).put('/api/reservations/abc').send({ status: 'CONFIRMED' })).status).toBe(400)
      const res = await request(app).put(`/api/reservations/${new mongoose.Types.ObjectId()}`).send({ status: 'CONFIRMED' })
      expect(res.status).toBe(404)
    })
  })

  describe('15-minute hold (fake clock)', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('the locker stays held during 15 minutes, then the booking becomes EXPIRED', async () => {
      const start = new Date('2026-12-01T09:00:00.000Z')
      vi.setSystemTime(start)
      const created = await create(booking())
      const url = `/api/reservations/${created.body._id}`

      vi.setSystemTime(new Date(start.getTime() + 14 * MINUTE))
      const stillHeld = await request(app).get(url)
      expect(stillHeld.body.status).toBe('PENDING_PAYMENT')
      expect(stillHeld.body.hold_remaining_seconds).toBe(60)
      expect((await create(booking())).status).toBe(409)

      vi.setSystemTime(new Date(start.getTime() + HOLD_MINUTES * MINUTE + 1000))
      const expired = await request(app).get(url)
      expect(expired.body.status).toBe('EXPIRED')
      expect(expired.body.hold_expires_at).toBeNull()
    })

    it('an EXPIRED booking can no longer be paid (409) and its locker is free again', async () => {
      const start = new Date('2026-12-01T09:00:00.000Z')
      vi.setSystemTime(start)
      const created = await create(booking())

      vi.setSystemTime(new Date(start.getTime() + 16 * MINUTE))
      const pay = await request(app).put(`/api/reservations/${created.body._id}`).send({ status: 'CONFIRMED' })
      expect(pay.status).toBe(409)
      expect(pay.body.error).toBe('This hold has expired: the reservation can no longer be changed')

      expect((await create(booking())).status).toBe(201)
    })
  })

  describe('database errors', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('every route answers 500 through the global error handler', async () => {
      const id = new mongoose.Types.ObjectId()

      vi.spyOn(Reservation, 'find').mockImplementationOnce(() => { throw new Error('DB failure') })
      const list = await request(app).get('/api/reservations')
      expect(list.status).toBe(500)
      expect(list.body).toEqual({ error: true, message: 'DB failure' })

      vi.spyOn(Reservation, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).get(`/api/reservations/${id}`)).status).toBe(500)

      vi.spyOn(Reservation, 'create').mockRejectedValueOnce(new Error('DB failure'))
      expect((await create(booking())).status).toBe(500)

      vi.spyOn(Reservation, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).put(`/api/reservations/${id}`).send({ status: 'CONFIRMED' })).status).toBe(500)

      vi.spyOn(Reservation, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).delete(`/api/reservations/${id}`)).status).toBe(500)
    })
  })

  describe('DELETE /api/reservations/:id', () => {
    it('deletes a reservation (204), then it is gone (404)', async () => {
      const created = await create(booking())
      const url = `/api/reservations/${created.body._id}`

      expect((await request(app).delete(url)).status).toBe(204)
      expect((await request(app).get(url)).status).toBe(404)
      expect((await request(app).delete(url)).status).toBe(404)
    })

    it('returns 400 for an invalid id', async () => {
      expect((await request(app).delete('/api/reservations/101')).status).toBe(400)
    })
  })
})
