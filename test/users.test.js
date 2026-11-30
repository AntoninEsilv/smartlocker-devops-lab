import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import app from '../src/app.js'
import User from '../src/models/user.model.js'
import { connectToDb, disconnectFromDb } from '../src/db/mongo.js'

let mongoServer

describe('Users API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    const uri = process.env.TEST_MONGO_URI
    if (uri) {
      await connectToDb(uri)
    } else {
      mongoServer = await MongoMemoryServer.create()
      await connectToDb(mongoServer.getUri())
    }
    await User.init()
  }, 60000)

  beforeEach(async () => {
    await User.deleteMany({})
  })

  afterAll(async () => {
    await disconnectFromDb()
    if (mongoServer) {
      await mongoServer.stop()
    }
  })

  it('creates a user (with middleware normalization) and lists users', async () => {
    const createRes = await request(app)
      .post('/api/users')
      .send({
        name: '  Alice Martin  ',
        email: '  ALICE.MARTIN@EDU.DEVINCI.FR  ',
        phone: '+33612345678',
        role: 'Student'
      })

    expect(createRes.status).toBe(201)
    expect(createRes.body).toHaveProperty('_id')
    expect(createRes.body.name).toBe('Alice Martin')
    expect(createRes.body.email).toBe('alice.martin@edu.devinci.fr')
    expect(createRes.body.role).toBe('Student')
    expect(createRes.body.active).toBe(true)

    const listRes = await request(app).get('/api/users')
    expect(listRes.status).toBe(200)
    expect(Array.isArray(listRes.body)).toBe(true)
    expect(listRes.body.length).toBe(1)
    expect(listRes.body[0].email).toBe('alice.martin@edu.devinci.fr')
  })

  it('filters users using Mongoose query helpers (?role= and ?active=true)', async () => {
    await User.create([
      { name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student', active: true },
      { name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Teacher', active: false },
      { name: 'Sophie Bernard', email: 'sophie@devinci.fr', role: 'Management', active: true }
    ])

    const students = await request(app).get('/api/users?role=Student')
    expect(students.status).toBe(200)
    expect(students.body).toHaveLength(1)
    expect(students.body[0].name).toBe('Alice Martin')

    const activeUsers = await request(app).get('/api/users?active=true')
    expect(activeUsers.status).toBe(200)
    expect(activeUsers.body).toHaveLength(2)
  })

  it('GET /api/users/:id returns a user, 400 on invalid id, or 404 when missing', async () => {
    const created = await User.create({
      name: 'Lucas Moreau',
      email: 'lucas@edu.devinci.fr',
      role: 'Student'
    })

    const res = await request(app).get(`/api/users/${created._id}`)
    expect(res.status).toBe(200)
    expect(res.body.email).toBe('lucas@edu.devinci.fr')

    const invalid = await request(app).get('/api/users/not-an-object-id')
    expect(invalid.status).toBe(400)

    const missingId = new mongoose.Types.ObjectId()
    const missing = await request(app).get(`/api/users/${missingId}`)
    expect(missing.status).toBe(404)
    expect(missing.body).toHaveProperty('error', 'User not found')
  })

  it('POST /api/users returns 400 on invalid payload and 409 on duplicate email', async () => {
    const bad = await request(app)
      .post('/api/users')
      .send({ name: 'Incomplete User' })
    expect(bad.status).toBe(400)

    await request(app)
      .post('/api/users')
      .send({ name: 'Emma Petit', email: 'emma@edu.devinci.fr', role: 'Student' })

    const dup = await request(app)
      .post('/api/users')
      .send({ name: 'Emma Clone', email: 'emma@edu.devinci.fr', role: 'Student' })
    expect(dup.status).toBe(409)
  })

  it('PUT /api/users/:id updates a user or returns 400/404/409', async () => {
    const u1 = await User.create({ name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Teacher' })
    const u2 = await User.create({ name: 'Sophie Bernard', email: 'sophie@devinci.fr', role: 'Management' })

    const res = await request(app)
      .put(`/api/users/${u1._id}`)
      .send({ phone: '+33600001111', email: ' MARC.D@DEVINCI.FR ' })
    expect(res.status).toBe(200)
    expect(res.body.phone).toBe('+33600001111')
    expect(res.body.email).toBe('marc.d@devinci.fr')

    const badId = await request(app).put('/api/users/bad-id').send({ phone: '+33600001111' })
    expect(badId.status).toBe(400)

    const badBody = await request(app).put(`/api/users/${u1._id}`).send({ role: 'InvalidRole' })
    expect(badBody.status).toBe(400)

    const dupEmail = await request(app).put(`/api/users/${u1._id}`).send({ email: u2.email })
    expect(dupEmail.status).toBe(409)

    const missingId = new mongoose.Types.ObjectId()
    const missing = await request(app).put(`/api/users/${missingId}`).send({ phone: '+33600001111' })
    expect(missing.status).toBe(404)
  })

  it('DELETE /api/users/:id deletes a user or returns 400/404', async () => {
    const user = await User.create({ name: 'Hugo Lefebvre', email: 'hugo@devinci.fr', role: 'Teacher' })

    const del = await request(app).delete(`/api/users/${user._id}`)
    expect(del.status).toBe(204)

    const check = await request(app).get(`/api/users/${user._id}`)
    expect(check.status).toBe(404)

    const badId = await request(app).delete('/api/users/bad-id')
    expect(badId.status).toBe(400)

    const missingId = new mongoose.Types.ObjectId()
    const missing = await request(app).delete(`/api/users/${missingId}`)
    expect(missing.status).toBe(404)
  })

  it('forwards unexpected database errors to the global error handler', async () => {
    vi.spyOn(User, 'find').mockImplementationOnce(() => {
      throw new Error('DB failure')
    })
    const res = await request(app).get('/api/users')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: true, message: 'DB failure' })

    vi.spyOn(User, 'findById').mockRejectedValueOnce(new Error('DB failure'))
    const resById = await request(app).get(`/api/users/${new mongoose.Types.ObjectId()}`)
    expect(resById.status).toBe(500)

    vi.spyOn(User, 'create').mockRejectedValueOnce(new Error('DB failure'))
    const resCreate = await request(app)
      .post('/api/users')
      .send({ name: 'Test', email: 'test@devinci.fr', role: 'Student' })
    expect(resCreate.status).toBe(500)

    vi.spyOn(User, 'findByIdAndUpdate').mockRejectedValueOnce(new Error('DB failure'))
    const resUpdate = await request(app)
      .put(`/api/users/${new mongoose.Types.ObjectId()}`)
      .send({ name: 'Updated' })
    expect(resUpdate.status).toBe(500)

    vi.spyOn(User, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
    const resDelete = await request(app).delete(`/api/users/${new mongoose.Types.ObjectId()}`)
    expect(resDelete.status).toBe(500)
  })
})
