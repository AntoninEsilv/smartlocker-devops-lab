/**
 * Integration tests for /api/lockers (SMAR-39), against a real MongoDB test database:
 * Express route → controller → Mongoose model (query helpers + middleware) → MongoDB.
 * Each test starts from the same data: hubs A and B, lockers A-01, A-02 (hub A) and B-01 (hub B, out of service).
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import Hub from '../src/models/hub.model.js'
import Locker from '../src/models/locker.model.js'
import User from '../src/models/user.model.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

const ADDRESS = '12 avenue Léonard de Vinci, 92400 Courbevoie'
const UNKNOWN_ID = '000000000000000000000000'

let hubA, hubB, a01, a02, b01

beforeAll(() => connectTestDb('lockers'))
afterAll(() => closeTestDb())

beforeEach(async () => {
  await clearTestDb()
  const hubs = await Hub.create([
    { name: 'Hall A', address: ADDRESS, opening_hours: 'Mon-Fri 07:30-20:00' },
    { name: 'Hall B', address: ADDRESS, opening_hours: 'Mon-Sat 08:00-19:00' }
  ])
  hubA = hubs[0].id
  hubB = hubs[1].id
  const lockers = await Locker.create([
    { number: 'A-01', size: 'S', hub_id: hubA },
    { number: 'A-02', size: 'M', hub_id: hubA },
    { number: 'B-01', size: 'L', hub_id: hubB, status: 'OUT_OF_SERVICE' }
  ])
  ;[a01, a02, b01] = lockers.map((l) => l.id)
})

describe('Lockers API (/api/lockers) - integration with MongoDB', () => {
  describe('GET', () => {
    it('GET /api/lockers returns all lockers (200)', async () => {
      const res = await request(app).get('/api/lockers')
      expect(res.status).toBe(200)
      expect(res.body.map((l) => l.number)).toEqual(['A-01', 'A-02', 'B-01'])
      expect(res.body[0]).toMatchObject({ _id: a01, size: 'S', hub_id: hubA, status: 'AVAILABLE' })
    })

    it('GET /api/lockers?status=AVAILABLE returns only available lockers', async () => {
      const res = await request(app).get('/api/lockers?status=AVAILABLE')
      expect(res.status).toBe(200)
      expect(res.body.map((l) => l._id)).toEqual([a01, a02])
    })

    it('GET /api/lockers?hub_id=…&status=… combines both filters', async () => {
      const res = await request(app).get(`/api/lockers?hub_id=${hubB}&status=OUT_OF_SERVICE`)
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0]._id).toBe(b01)
    })

    it('GET /api/lockers?status=BROKEN returns 400', async () => {
      const res = await request(app).get('/api/lockers?status=BROKEN')
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'status must be one of: AVAILABLE, OUT_OF_SERVICE' })
    })

    it('GET /api/lockers?hub_id=abc returns 400', async () => {
      const res = await request(app).get('/api/lockers?hub_id=abc')
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'hub_id must be a valid hub id' })
    })

    it('GET /api/lockers/:id returns one locker (200)', async () => {
      const res = await request(app).get(`/api/lockers/${a01}`)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ _id: a01, number: 'A-01', size: 'S', hub_id: hubA, status: 'AVAILABLE' })
    })

    it('GET /api/lockers/:id returns 404 for an unknown or malformed id', async () => {
      const unknown = await request(app).get(`/api/lockers/${UNKNOWN_ID}`)
      expect(unknown.status).toBe(404)
      expect(unknown.body).toEqual({ error: 'Locker not found' })

      const malformed = await request(app).get('/api/lockers/999')
      expect(malformed.status).toBe(404)
    })
  })

  describe('POST', () => {
    it('creates a locker in a hub, AVAILABLE by default, saved in MongoDB (201)', async () => {
      const res = await request(app).post('/api/lockers').send({ number: '  A-03 ', size: 'M', hub_id: hubA })
      expect(res.status).toBe(201)
      expect(res.body).toMatchObject({ number: 'A-03', size: 'M', hub_id: hubA, status: 'AVAILABLE' })
      expect(res.body).toHaveProperty('_id')

      const saved = await Locker.findById(res.body._id).lean()
      expect(saved.number).toBe('A-03')
    })

    it('creates a locker directly OUT_OF_SERVICE (201)', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'B-02', size: 'S', hub_id: hubB, status: 'OUT_OF_SERVICE' })
      expect(res.status).toBe(201)
      expect(res.body.status).toBe('OUT_OF_SERVICE')
    })

    it('returns 400 when a required field is missing', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'A-05', size: 'S' })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'Missing required fields: number, size and hub_id are required' })
    })

    it('returns 400 when size is invalid', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'A-05', size: 'XL', hub_id: hubA })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'size must be one of: S, M, L' })
    })

    it('returns 400 when hub_id is not a valid id', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'A-05', size: 'S', hub_id: 1 })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'hub_id must be a valid hub id' })
    })

    it('returns 400 when the hub does not exist (model middleware)', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'A-05', size: 'S', hub_id: UNKNOWN_ID })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'hub_id does not match any hub' })
      expect(await Locker.countDocuments()).toBe(3)
    })

    it('returns 409 when the number already exists in the same hub (case-insensitive)', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'a-01', size: 'S', hub_id: hubA })
      expect(res.status).toBe(409)
      expect(res.body).toEqual({ error: 'A locker with this number already exists in this hub' })
    })

    it('accepts the same number in another hub (201)', async () => {
      const res = await request(app).post('/api/lockers').send({ number: 'A-01', size: 'S', hub_id: hubB })
      expect(res.status).toBe(201)
    })
  })

  describe('PUT', () => {
    it('puts a locker out of service, keeps the other fields and the id (200)', async () => {
      const res = await request(app).put(`/api/lockers/${a01}`).send({ status: 'OUT_OF_SERVICE', _id: UNKNOWN_ID })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ _id: a01, number: 'A-01', size: 'S', hub_id: hubA, status: 'OUT_OF_SERVICE' })

      const saved = await Locker.findById(a01).lean()
      expect(saved.status).toBe('OUT_OF_SERVICE')
    })

    it('changes the size and moves the locker to another hub (200)', async () => {
      const res = await request(app).put(`/api/lockers/${a02}`).send({ size: 'L', hub_id: hubB })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ _id: a02, size: 'L', hub_id: hubB })
    })

    it('refuses to move a locker to a hub that does not exist (400)', async () => {
      const res = await request(app).put(`/api/lockers/${a02}`).send({ hub_id: UNKNOWN_ID })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'hub_id does not match any hub' })
    })

    it('returns 404 for an unknown id', async () => {
      const res = await request(app).put(`/api/lockers/${UNKNOWN_ID}`).send({ status: 'AVAILABLE' })
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Locker not found' })
    })

    it('returns 400 for an invalid update', async () => {
      const res = await request(app).put(`/api/lockers/${a01}`).send({ size: 'XL' })
      expect(res.status).toBe(400)
    })

    it('returns 409 when renaming a locker to a number already used in its hub', async () => {
      const res = await request(app).put(`/api/lockers/${a02}`).send({ number: 'A-01' })
      expect(res.status).toBe(409)
    })
  })

  describe('DELETE', () => {
    it('refuses to delete a locker held for payment, allows it once the booking is cancelled', async () => {
      // A booking on this locker, by an existing user (Reservations reference the MongoDB ids)
      const user = await User.create({ name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student' })
      const booking = await request(app).post('/api/reservations').send({
        locker_id: a01, user_id: user.id, start_time: '2030-01-01T08:00:00Z', end_time: '2030-01-01T10:00:00Z'
      })
      expect(booking.status).toBe(201)
      expect(booking.body.status).toBe('PENDING_PAYMENT')

      const refused = await request(app).delete(`/api/lockers/${a01}`)
      expect(refused.status).toBe(409)
      expect(refused.body).toEqual({ error: 'This locker has an active booking and cannot be deleted' })
      expect(await Locker.exists({ _id: a01 })).toBeTruthy()

      const cancel = await request(app).put(`/api/reservations/${booking.body._id}`).send({ status: 'CANCELLED' })
      expect(cancel.status).toBe(200)

      const res = await request(app).delete(`/api/lockers/${a01}`)
      expect(res.status).toBe(204)
    })

    it('deletes a locker without booking (204) and it is gone afterwards (404)', async () => {
      const res = await request(app).delete(`/api/lockers/${b01}`)
      expect(res.status).toBe(204)
      expect(res.body).toEqual({})

      const check = await request(app).get(`/api/lockers/${b01}`)
      expect(check.status).toBe(404)
      expect(await Locker.countDocuments()).toBe(2)
    })

    it('returns 404 when deleting an unknown id', async () => {
      const res = await request(app).delete(`/api/lockers/${UNKNOWN_ID}`)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Locker not found' })
    })
  })
})
