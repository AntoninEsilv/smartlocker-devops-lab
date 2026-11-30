/**
 * Unit tests for src/db/mongo.js.
 * Uses spies on mongoose to verify connection/disconnection logic in isolation.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import mongoose from 'mongoose'
import { connectToDb, disconnectFromDb, getDb } from '../../src/db/mongo.js'

describe('mongo connection helper', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('throws an error when MONGO_URI is missing', async () => {
    await expect(connectToDb('')).rejects.toThrow('MONGO_URI environment variable is not defined')
  })

  it('connects with mongoose and logs database name', async () => {
    const connectSpy = vi.spyOn(mongoose, 'connect').mockImplementation(async () => {
      mongoose.connection.name = 'smartlocker'
      return mongoose
    })
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await connectToDb('mongodb://localhost:27017/smartlocker')

    expect(connectSpy).toHaveBeenCalledWith('mongodb://localhost:27017/smartlocker')
    expect(logSpy).toHaveBeenCalledWith('Connected to MongoDB:', 'smartlocker')
    delete mongoose.connection.name
  })

  it('disconnects only when readyState is non-zero and exposes getDb()', async () => {
    const disconnectSpy = vi.spyOn(mongoose, 'disconnect').mockResolvedValue()

    // readyState is 0 in unit test -> disconnect should not be called
    await disconnectFromDb()
    expect(disconnectSpy).not.toHaveBeenCalled()

    // Simulate active connection readyState
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1)
    await disconnectFromDb()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)

    expect(getDb()).toBe(mongoose.connection.db)
  })
})
