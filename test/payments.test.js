/**
 * Integration tests for /api/payments (Jira SMAR-28), with Mongoose and MongoDB.
 * Every test starts from empty collections and two reservations.
 */
import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import app from '../src/app.js'
import Payment from '../src/models/payment.model.js'
import Reservation from '../src/models/reservation.model.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

let booking1, booking2
const unknownId = () => new mongoose.Types.ObjectId().toString()
const pay = (body) => request(app).post('/api/payments').send(body)
const webhook = (body) => request(app).post('/api/payments/webhook').send(body)
const newPayment = (overrides = {}) => ({ reservation_id: booking1, amount: 5, provider_ref: 'PSP-1', ...overrides })

describe('Payments API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDb('payments')
    await Payment.init() // unique index on provider_ref
  }, 60000)

  afterAll(async () => {
    await closeTestDb()
  })

  beforeEach(async () => {
    await clearTestDb()
    const period = { start_time: '2026-12-10T10:00:00Z', end_time: '2026-12-10T12:00:00Z' }
    const reservations = await Reservation.create([1, 2].map(() => ({
      ...period,
      user_id: new mongoose.Types.ObjectId(),
      locker_id: new mongoose.Types.ObjectId()
    })))
    ;[booking1, booking2] = reservations.map((r) => r._id.toString())
  })

  describe('POST /api/payments', () => {
    it('creates a PENDING payment; the middleware rounds the amount (201)', async () => {
      const res = await pay(newPayment({ amount: 4.999 }))
      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('_id')
      expect(res.body).toMatchObject({ reservation_id: booking1, amount: 5, provider_ref: 'PSP-1', status: 'PENDING' })
    })

    it('refuses card data and a status other than PENDING (400)', async () => {
      const card = await pay(newPayment({ card_number: '4111111111111111' }))
      expect(card.status).toBe(400)
      expect(card.body.error).toBe('Card data must not be sent to this API')

      const paid = await pay(newPayment({ status: 'SUCCEEDED' }))
      expect(paid.status).toBe(400)
      expect(paid.body.error).toBe('status is set by the PSP webhook, a new payment is PENDING')
      expect((await pay(newPayment({ status: 'PENDING' }))).status).toBe(201)
    })

    it('returns 400 for missing or invalid fields, or an unknown reservation', async () => {
      expect((await pay({ amount: 5, provider_ref: 'PSP-1' })).status).toBe(400)
      expect((await pay(newPayment({ reservation_id: 103 }))).status).toBe(400)
      expect((await pay(newPayment({ amount: 0 }))).status).toBe(400)
      expect((await pay(newPayment({ provider_ref: ' ' }))).status).toBe(400)

      const unknown = await pay(newPayment({ reservation_id: unknownId() }))
      expect(unknown.status).toBe(400)
      expect(unknown.body.error).toBe('reservation_id does not match any reservation')
    })

    it('returns 409 when the provider_ref is already used', async () => {
      await pay(newPayment())
      const res = await pay(newPayment({ reservation_id: booking2 }))
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('provider_ref already in use')
    })
  })

  describe('POST /api/payments/webhook (PSP answer)', () => {
    beforeEach(async () => {
      await pay(newPayment())
    })

    it('marks the payment SUCCEEDED, and a retry changes nothing (200)', async () => {
      const res = await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      expect(res.status).toBe(200)
      expect(res.body.status).toBe('SUCCEEDED')

      const retry = await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      expect(retry.status).toBe(200)
      expect(retry.body.status).toBe('SUCCEEDED')
    })

    it('marks the payment FAILED (200), then refuses another answer (409)', async () => {
      expect((await webhook({ provider_ref: 'PSP-1', status: 'FAILED' })).body.status).toBe('FAILED')
      const late = await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      expect(late.status).toBe(409)
      expect(late.body.error).toBe('Payment is already FAILED')
    })

    it('returns 400 for an invalid answer and 404 for an unknown reference', async () => {
      expect((await webhook({ provider_ref: 'PSP-1', status: 'REFUNDED' })).status).toBe(400)
      expect((await webhook({ status: 'SUCCEEDED' })).status).toBe(400)
      expect((await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED', cvv: '123' })).status).toBe(400)
      expect((await webhook({ provider_ref: 'PSP-404', status: 'SUCCEEDED' })).status).toBe(404)
    })

    it('returns 409 for a second successful payment on the same reservation', async () => {
      await pay(newPayment({ provider_ref: 'PSP-2' }))
      await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      const res = await webhook({ provider_ref: 'PSP-2', status: 'SUCCEEDED' })
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('This reservation already has a successful payment')
    })
  })

  describe('GET /api/payments', () => {
    beforeEach(async () => {
      await Payment.create([
        newPayment({ status: 'SUCCEEDED' }),
        newPayment({ provider_ref: 'PSP-2', status: 'FAILED' }),
        newPayment({ reservation_id: booking2, provider_ref: 'PSP-3' })
      ])
    })

    it('lists payments and filters them (?reservation_id=, ?status=)', async () => {
      expect((await request(app).get('/api/payments')).body).toHaveLength(3)
      expect((await request(app).get(`/api/payments?reservation_id=${booking1}`)).body).toHaveLength(2)
      const ok = await request(app).get(`/api/payments?reservation_id=${booking1}&status=SUCCEEDED`)
      expect(ok.body).toHaveLength(1)
      expect(ok.body[0].provider_ref).toBe('PSP-1')

      expect((await request(app).get('/api/payments?reservation_id=101')).status).toBe(400)
      expect((await request(app).get('/api/payments?status=PAID')).status).toBe(400)
    })

    it('GET /api/payments/:id returns one payment, 400 for an invalid id, 404 when missing', async () => {
      const payment = await Payment.findOne({ provider_ref: 'PSP-3' })
      const ok = await request(app).get(`/api/payments/${payment._id}`)
      expect(ok.status).toBe(200)
      expect(ok.body.reservation_id).toBe(booking2)

      expect((await request(app).get('/api/payments/1')).status).toBe(400)
      const missing = await request(app).get(`/api/payments/${unknownId()}`)
      expect(missing.status).toBe(404)
      expect(missing.body.error).toBe('Payment not found')
    })
  })

  describe('PUT /api/payments/:id', () => {
    let payment
    const put = (body, id = payment._id) => request(app).put(`/api/payments/${id}`).send(body)

    beforeEach(async () => {
      payment = await Payment.create(newPayment())
    })

    it('updates the fields sent (200)', async () => {
      const res = await put({ amount: 7.5, provider_ref: 'PSP-9', reservation_id: booking2 })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ amount: 7.5, provider_ref: 'PSP-9', reservation_id: booking2, status: 'PENDING' })
    })

    it('SUCCEEDED and FAILED only come from the webhook, no way back to PENDING (400)', async () => {
      expect((await put({ status: 'SUCCEEDED' })).status).toBe(400)
      expect((await put({ status: 'FAILED' })).status).toBe(400)
      await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      expect((await put({ status: 'PENDING' })).status).toBe(400)
      expect((await put({ status: 'SUCCEEDED' })).status).toBe(200) // unchanged
    })

    it('REFUNDED only after SUCCEEDED (409, then 200)', async () => {
      const early = await put({ status: 'REFUNDED' })
      expect(early.status).toBe(409)
      expect(early.body.error).toBe('A payment can only be refunded after it has succeeded')

      await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })
      const refund = await put({ status: 'REFUNDED' })
      expect(refund.status).toBe(200)
      expect(refund.body.status).toBe('REFUNDED')
    })

    it('returns 400/409 for invalid data, card data, an unknown reservation or a used reference', async () => {
      await Payment.create(newPayment({ provider_ref: 'PSP-2' }))
      expect((await put({ amount: -1 })).status).toBe(400)
      expect((await put({ cvc: '123' })).status).toBe(400)
      expect((await put({ reservation_id: unknownId() })).status).toBe(400)
      expect((await put({ provider_ref: 'PSP-2' })).status).toBe(409)
      expect((await put({ provider_ref: 'PSP-1' })).status).toBe(200) // its own reference
    })

    it('returns 400 for an invalid id and 404 for an unknown one', async () => {
      expect((await put({ amount: 6 }, 'abc')).status).toBe(400)
      expect((await put({ amount: 6 }, unknownId())).status).toBe(404)
    })
  })

  describe('DELETE /api/payments/:id', () => {
    it('deletes a payment (204), then it is gone (404); 400 for an invalid id', async () => {
      const payment = await Payment.create(newPayment())
      const url = `/api/payments/${payment._id}`
      expect((await request(app).delete(url)).status).toBe(204)
      expect((await request(app).get(url)).status).toBe(404)
      expect((await request(app).delete(url)).status).toBe(404)
      expect((await request(app).delete('/api/payments/1')).status).toBe(400)
    })
  })

  describe('database errors', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const duplicate = () => Object.assign(new Error('E11000 duplicate key'), { code: 11000 })

    it('every route answers 500 through the global error handler', async () => {
      const id = unknownId()
      vi.spyOn(Payment, 'find').mockImplementationOnce(() => { throw new Error('DB failure') })
      expect((await request(app).get('/api/payments')).status).toBe(500)
      vi.spyOn(Payment, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).get(`/api/payments/${id}`)).status).toBe(500)
      vi.spyOn(Payment, 'create').mockRejectedValueOnce(new Error('DB failure'))
      expect((await pay(newPayment())).status).toBe(500)
      vi.spyOn(Payment, 'findOne').mockImplementationOnce(() => { throw new Error('DB failure') })
      expect((await webhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED' })).status).toBe(500)
      vi.spyOn(Payment, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).put(`/api/payments/${id}`).send({ amount: 6 })).status).toBe(500)
      vi.spyOn(Payment, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).delete(`/api/payments/${id}`)).status).toBe(500)
    })

    it('a duplicate reference written at the same time still gives 409', async () => {
      vi.spyOn(Payment, 'create').mockRejectedValueOnce(duplicate())
      expect((await pay(newPayment())).status).toBe(409)

      const payment = await Payment.create(newPayment())
      vi.spyOn(Payment.prototype, 'save').mockRejectedValueOnce(duplicate())
      expect((await request(app).put(`/api/payments/${payment._id}`).send({ amount: 6 })).status).toBe(409)
    })
  })
})
