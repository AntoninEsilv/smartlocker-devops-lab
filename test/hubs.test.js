/**
 * Integration tests for /api/hubs (SMAR-39), against a real MongoDB test database:
 * Express route → controller → Mongoose model → MongoDB.
 * Each test starts from the same data: hubs A and B, and one locker in hub B.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import Hub from '../src/models/hub.model.js'
import Locker from '../src/models/locker.model.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

const ADDRESS = '12 avenue Léonard de Vinci, 92400 Courbevoie'
const hubA = { name: 'Pôle Léonard de Vinci – Hall A', address: ADDRESS, opening_hours: 'Mon-Fri 07:30-20:00' }
const hubB = { name: 'Pôle Léonard de Vinci – Hall B', address: ADDRESS, opening_hours: 'Mon-Sat 08:00-19:00' }
const newHub = { name: 'Campus Nanterre – Bâtiment C', address: '200 avenue de la République, 92000 Nanterre', opening_hours: 'Mon-Fri 08:00-18:00' }
const UNKNOWN_ID = '000000000000000000000000'

let idA, idB

beforeAll(() => connectTestDb('hubs'))
afterAll(() => closeTestDb())

beforeEach(async () => {
  await clearTestDb()
  const [a, b] = await Hub.create([hubA, hubB])
  idA = a.id
  idB = b.id
  await Locker.create({ number: 'B-01', size: 'M', hub_id: b._id })
})

describe('Hubs API (/api/hubs) - integration with MongoDB', () => {
  describe('GET', () => {
    it('GET /api/hubs returns the hubs stored in MongoDB (200)', async () => {
      const res = await request(app).get('/api/hubs')
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
      expect(res.body[0]).toMatchObject({ _id: idA, ...hubA })
      expect(res.body[0]).toHaveProperty('createdAt')
    })

    it('GET /api/hubs/:id returns one hub (200)', async () => {
      const res = await request(app).get(`/api/hubs/${idA}`)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ _id: idA, ...hubA })
    })

    it('GET /api/hubs/:id returns 404 for an unknown id', async () => {
      const res = await request(app).get(`/api/hubs/${UNKNOWN_ID}`)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Hub not found' })
    })

    it('GET /api/hubs/:id returns 404 for a malformed id', async () => {
      const res = await request(app).get('/api/hubs/999')
      expect(res.status).toBe(404)
    })
  })

  describe('POST', () => {
    it('creates a hub with trimmed fields and saves it in MongoDB (201)', async () => {
      const res = await request(app).post('/api/hubs').send({ ...newHub, name: `  ${newHub.name}  `, _id: UNKNOWN_ID })
      expect(res.status).toBe(201)
      expect(res.body).toMatchObject(newHub)
      expect(res.body._id).not.toBe(UNKNOWN_ID)

      const saved = await Hub.findById(res.body._id).lean()
      expect(saved.name).toBe(newHub.name)
      expect(await Hub.countDocuments()).toBe(3)
    })

    it('returns 400 when a required field is missing', async () => {
      const res = await request(app).post('/api/hubs').send({ name: 'Hub D', address: ADDRESS })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'Missing required fields: name, address and opening_hours are required' })
    })

    it('returns 400 when address is not a string', async () => {
      const res = await request(app).post('/api/hubs').send({ ...newHub, address: 12 })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'address must be a non-empty string' })
    })

    it('returns 409 when a hub with the same name exists (case-insensitive)', async () => {
      const res = await request(app).post('/api/hubs').send({ ...newHub, name: 'pôle léonard de vinci – hall a' })
      expect(res.status).toBe(409)
      expect(res.body).toEqual({ error: 'A hub with this name already exists' })
      expect(await Hub.countDocuments()).toBe(2)
    })
  })

  describe('PUT', () => {
    it('updates only the opening hours and keeps the id (200)', async () => {
      const res = await request(app).put(`/api/hubs/${idA}`).send({ opening_hours: 'Mon-Sat 07:00-21:00', _id: UNKNOWN_ID })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ _id: idA, name: hubA.name, opening_hours: 'Mon-Sat 07:00-21:00' })

      const saved = await Hub.findById(idA).lean()
      expect(saved.opening_hours).toBe('Mon-Sat 07:00-21:00')
    })

    it('keeps its own name when it is sent again (200)', async () => {
      const res = await request(app).put(`/api/hubs/${idA}`).send({ name: hubA.name })
      expect(res.status).toBe(200)
    })

    it('returns 404 for an unknown id', async () => {
      const res = await request(app).put(`/api/hubs/${UNKNOWN_ID}`).send({ opening_hours: 'Mon-Fri 08:00-18:00' })
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Hub not found' })
    })

    it('returns 400 for an invalid update', async () => {
      const res = await request(app).put(`/api/hubs/${idA}`).send({ address: '' })
      expect(res.status).toBe(400)
    })

    it('returns 409 when renaming a hub to an existing name', async () => {
      const res = await request(app).put(`/api/hubs/${idA}`).send({ name: hubB.name })
      expect(res.status).toBe(409)
    })
  })

  describe('DELETE', () => {
    it('refuses to delete a hub that still has lockers (409, model middleware)', async () => {
      const res = await request(app).delete(`/api/hubs/${idB}`)
      expect(res.status).toBe(409)
      expect(res.body).toEqual({ error: 'This hub still has lockers: delete or move them first' })
      expect(await Hub.exists({ _id: idB })).toBeTruthy()
    })

    it('deletes an empty hub (204) and it is gone afterwards (404)', async () => {
      const res = await request(app).delete(`/api/hubs/${idA}`)
      expect(res.status).toBe(204)

      const check = await request(app).get(`/api/hubs/${idA}`)
      expect(check.status).toBe(404)
    })

    it('a locker cannot be created in a deleted hub (400)', async () => {
      await request(app).delete(`/api/hubs/${idA}`)
      const res = await request(app).post('/api/lockers').send({ number: 'C-01', size: 'S', hub_id: idA })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'hub_id does not match any hub' })
    })

    it('returns 404 when deleting an unknown id', async () => {
      const res = await request(app).delete(`/api/hubs/${UNKNOWN_ID}`)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Hub not found' })
    })
  })
})
