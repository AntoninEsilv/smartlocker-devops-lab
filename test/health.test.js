/**
 * Integration test for GET /health.
 */
import request from 'supertest'
import app from '../src/app.js'
import { describe, it, expect } from 'vitest'

describe('GET /health & /api', () => {
  it('returns 200 on /health', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
  })

  it('returns 200 JSON greeting on /api', async () => {
    const res = await request(app).get('/api')
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('ok', true)
    expect(res.body).toHaveProperty('message')
  })
})
