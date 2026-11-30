/**
 * Unit tests for the Mongoose models (no database: schema validation and query building only).
 */
import { describe, it, expect } from 'vitest'
import Hub from '../../src/models/hub.model.js'
import Locker from '../../src/models/locker.model.js'

const HUB_ID = '64b7f0c2a1b2c3d4e5f60718'

// Runs the schema validators (no database needed) and returns the invalid fields
async function invalidFields (doc) {
  const err = await doc.validate().catch((e) => e)
  return err ? Object.keys(err.errors).sort() : []
}

describe('Hub model', () => {
  it('trims the fields and accepts a complete hub', async () => {
    const hub = new Hub({ name: '  Hall A ', address: 'Courbevoie', opening_hours: '8-18' })
    expect(await invalidFields(hub)).toEqual([])
    expect(hub.name).toBe('Hall A')
  })

  it('requires name, address and opening_hours', async () => {
    expect(await invalidFields(new Hub({}))).toEqual(['address', 'name', 'opening_hours'])
  })

  it('query helper byName() matches the name case-insensitively', () => {
    const query = Hub.findOne().byName(' hall a ')
    expect(query.getFilter()).toEqual({ name: 'hall a' })
    expect(query.getOptions().collation).toMatchObject({ strength: 2 })
  })
})

describe('Locker model', () => {
  it('is AVAILABLE by default', async () => {
    const locker = new Locker({ number: 'A-01', size: 'S', hub_id: HUB_ID })
    expect(await invalidFields(locker)).toEqual([])
    expect(locker.status).toBe('AVAILABLE')
  })

  it('rejects an unknown size or status', async () => {
    const locker = new Locker({ number: 'A-01', size: 'XL', hub_id: HUB_ID, status: 'BROKEN' })
    expect(await invalidFields(locker)).toEqual(['size', 'status'])
  })

  it('query helpers byStatus() and inHub() build the filter, and ignore undefined values', () => {
    expect(Locker.find().byStatus('AVAILABLE').inHub(HUB_ID).getFilter()).toEqual({ status: 'AVAILABLE', hub_id: HUB_ID })
    expect(Locker.find().byStatus(undefined).inHub(undefined).getFilter()).toEqual({})
  })
})
