/**
 * Unit tests for src/utils/httpError.js.
 */
import { describe, it, expect, vi } from 'vitest'
import { httpError, sendError } from '../../src/utils/httpError.js'

function makeRes () {
  return {
    statusCode: 0,
    body: null,
    status (code) { this.statusCode = code; return this },
    json (obj) { this.body = obj; return this }
  }
}

describe('httpError / sendError', () => {
  it('creates an Error carrying an HTTP status', () => {
    const err = httpError(404, 'Hub not found')
    expect(err).toBeInstanceOf(Error)
    expect(err.status).toBe(404)
    expect(err.message).toBe('Hub not found')
  })

  it('answers a 4xx error with { error } and does not call next', () => {
    const res = makeRes()
    const next = vi.fn()
    sendError(httpError(409, 'conflict'), res, next)
    expect(res.statusCode).toBe(409)
    expect(res.body).toEqual({ error: 'conflict' })
    expect(next).not.toHaveBeenCalled()
  })

  it('passes any other error to next (global error handler)', () => {
    const next = vi.fn()
    const err = new Error('database down')
    sendError(err, makeRes(), next)
    expect(next).toHaveBeenCalledWith(err)
  })
})
