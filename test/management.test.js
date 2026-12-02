/**
 * Integration tests for /api/management (Jira SMAR-19), with Mongoose and MongoDB.
 * Every test starts from empty collections, one Management user (Sophie)
 * and one Student user (Alice).
 */
import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import app from '../src/app.js'
import Management from '../src/models/management.model.js'
import User from '../src/models/user.model.js'
import { connectTestDb, closeTestDb } from './helpers/db.js'

const AS_MANAGEMENT = { 'X-User-Role': 'Management' }
let sophie
let alice

const unknownId = () => new mongoose.Types.ObjectId().toString()
const post = (body, headers = AS_MANAGEMENT) => request(app).post('/api/management').set(headers).send(body)

describe('Management API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDb('management')
    await Management.init() // builds the unique index on user_id
  }, 60000)

  afterAll(async () => {
    await closeTestDb()
  })

  beforeEach(async () => {
    await Management.deleteMany({})
    await User.deleteMany({})
    sophie = await User.create({ name: 'Sophie Bernard', email: 'sophie@devinci.fr', role: 'Management' })
    alice = await User.create({ name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student' })
  })

  describe('role-based access (requireRole)', () => {
    it('returns 401 without the X-User-Role header', async () => {
      const res = await post({ user_id: sophie._id, job: 'Locker administrator' }, {})
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('Missing X-User-Role header')
    })

    it('returns 403 for another role, on POST, PUT and DELETE', async () => {
      const asStudent = { 'X-User-Role': 'Student' }
      const member = await Management.create({ user_id: sophie._id, job: 'Locker administrator' })

      expect((await post({ user_id: sophie._id, job: 'x' }, asStudent)).status).toBe(403)
      expect((await request(app).put(`/api/management/${member._id}`).set(asStudent).send({ job: 'x' })).status).toBe(403)
      expect((await request(app).delete(`/api/management/${member._id}`).set(asStudent)).status).toBe(403)
      expect(await Management.countDocuments()).toBe(1)
    })

    it('reading is open to everyone (200 without header)', async () => {
      const res = await request(app).get('/api/management')
      expect(res.status).toBe(200)
    })
  })

  describe('POST /api/management', () => {
    it('creates a profile; the middleware tidies the job title (201)', async () => {
      const res = await post({ user_id: sophie._id.toString(), job: '  Locker    administrator ' })

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('_id')
      expect(res.body).toMatchObject({ user_id: sophie._id.toString(), job: 'Locker administrator' })
      expect(await Management.countDocuments()).toBe(1)
    })

    it('returns 400 when a field is missing or invalid', async () => {
      expect((await post({ job: 'Locker administrator' })).status).toBe(400)
      expect((await post({ user_id: 3, job: 'Locker administrator' })).status).toBe(400)
      expect((await post({ user_id: sophie._id, job: '   ' })).status).toBe(400)
      expect((await post({ user_id: sophie._id, job: 'x'.repeat(101) })).status).toBe(400)
    })

    it('returns 400 when the user does not exist', async () => {
      const res = await post({ user_id: unknownId(), job: 'Locker administrator' })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('user_id does not match any user')
    })

    it('returns 409 when the user is not a Management user', async () => {
      const res = await post({ user_id: alice._id, job: 'Locker administrator' })
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('Only a user with the Management role can have a management profile')
    })

    it('returns 409 when the user already has a profile', async () => {
      await post({ user_id: sophie._id, job: 'Locker administrator' })
      const res = await post({ user_id: sophie._id, job: 'Hub manager' })
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('This user already has a management profile')
    })

    it('the unique index also refuses a second profile written directly (E11000)', async () => {
      await Management.create({ user_id: sophie._id, job: 'Locker administrator' })
      await expect(Management.create({ user_id: sophie._id, job: 'Hub manager' })).rejects.toThrow(/E11000/)
    })
  })

  describe('GET /api/management', () => {
    beforeEach(async () => {
      const marc = await User.create({ name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Management' })
      await Management.create([
        { user_id: sophie._id, job: 'Locker administrator' },
        { user_id: marc._id, job: 'Hub manager' }
      ])
    })

    it('lists the profiles (200)', async () => {
      const res = await request(app).get('/api/management')
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
    })

    it('filters with the query helpers (?job= case-insensitive, ?user_id=)', async () => {
      const admins = await request(app).get('/api/management?job=ADMIN')
      expect(admins.body).toHaveLength(1)
      expect(admins.body[0].job).toBe('Locker administrator')

      const forSophie = await request(app).get(`/api/management?user_id=${sophie._id}`)
      expect(forSophie.body).toHaveLength(1)

      expect((await request(app).get('/api/management?user_id=3')).status).toBe(400)
    })

    it('GET /api/management/:id returns one profile, 400 for an invalid id, 404 when missing', async () => {
      const member = await Management.findOne({ job: 'Hub manager' })

      const ok = await request(app).get(`/api/management/${member._id}`)
      expect(ok.status).toBe(200)
      expect(ok.body.job).toBe('Hub manager')

      expect((await request(app).get('/api/management/1')).status).toBe(400)
      const missing = await request(app).get(`/api/management/${unknownId()}`)
      expect(missing.status).toBe(404)
      expect(missing.body.error).toBe('Management member not found')
    })
  })

  describe('PUT /api/management/:id', () => {
    let member

    beforeEach(async () => {
      member = await Management.create({ user_id: sophie._id, job: 'Locker administrator' })
    })

    const put = (body, id = member._id) => request(app).put(`/api/management/${id}`).set(AS_MANAGEMENT).send(body)

    it('updates the job, keeps user_id; the middleware tidies the title (200)', async () => {
      const res = await put({ job: '  Hub   manager ' })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ user_id: sophie._id.toString(), job: 'Hub manager' })
    })

    it('moves the profile to another Management user (200)', async () => {
      const marc = await User.create({ name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Management' })
      const res = await put({ user_id: marc._id.toString() })
      expect(res.status).toBe(200)
      expect(res.body.user_id).toBe(marc._id.toString())
    })

    it('returns 409 when the new user already has a profile or is not Management', async () => {
      const marc = await User.create({ name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Management' })
      await Management.create({ user_id: marc._id, job: 'Hub manager' })

      expect((await put({ user_id: marc._id })).status).toBe(409)
      expect((await put({ user_id: alice._id })).status).toBe(409)
    })

    it('returns 400 for an invalid update or an unknown user', async () => {
      expect((await put({ job: '' })).status).toBe(400)
      expect((await put({ user_id: 'abc' })).status).toBe(400)
      expect((await put({ user_id: unknownId() })).status).toBe(400)
    })

    it('returns 400 for an invalid id and 404 for an unknown one', async () => {
      expect((await put({ job: 'Hub manager' }, 'abc')).status).toBe(400)
      expect((await put({ job: 'Hub manager' }, unknownId())).status).toBe(404)
    })
  })

  describe('database errors', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const duplicateKeyError = () => Object.assign(new Error('E11000 duplicate key'), { code: 11000 })

    it('every route answers 500 through the global error handler', async () => {
      const id = unknownId()

      vi.spyOn(Management, 'find').mockImplementationOnce(() => { throw new Error('DB failure') })
      const list = await request(app).get('/api/management')
      expect(list.status).toBe(500)
      expect(list.body).toEqual({ error: true, message: 'DB failure' })

      vi.spyOn(Management, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).get(`/api/management/${id}`)).status).toBe(500)

      vi.spyOn(Management, 'create').mockRejectedValueOnce(new Error('DB failure'))
      expect((await post({ user_id: sophie._id, job: 'Locker administrator' })).status).toBe(500)

      vi.spyOn(Management, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).put(`/api/management/${id}`).set(AS_MANAGEMENT).send({ job: 'x' })).status).toBe(500)

      vi.spyOn(Management, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).delete(`/api/management/${id}`).set(AS_MANAGEMENT)).status).toBe(500)
    })

    it('a duplicate key written at the same time still gives 409', async () => {
      vi.spyOn(Management, 'create').mockRejectedValueOnce(duplicateKeyError())
      expect((await post({ user_id: sophie._id, job: 'Locker administrator' })).status).toBe(409)

      const member = await Management.create({ user_id: sophie._id, job: 'Locker administrator' })
      vi.spyOn(Management.prototype, 'save').mockRejectedValueOnce(duplicateKeyError())
      const res = await request(app).put(`/api/management/${member._id}`).set(AS_MANAGEMENT).send({ job: 'Hub manager' })
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('This user already has a management profile')
    })
  })

  describe('DELETE /api/management/:id', () => {
    it('deletes a profile (204), then it is gone (404)', async () => {
      const member = await Management.create({ user_id: sophie._id, job: 'Locker administrator' })
      const url = `/api/management/${member._id}`

      expect((await request(app).delete(url).set(AS_MANAGEMENT)).status).toBe(204)
      expect((await request(app).get(url)).status).toBe(404)
      expect((await request(app).delete(url).set(AS_MANAGEMENT)).status).toBe(404)
    })

    it('returns 400 for an invalid id', async () => {
      expect((await request(app).delete('/api/management/1').set(AS_MANAGEMENT)).status).toBe(400)
    })
  })
})
