/**
 * Unit tests for src/utils/paymentValidation.js and the Payment model
 * (validate middleware and query helpers), without any database.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import Payment from '../../src/models/payment.model.js'
import {
  checkPaymentStatusChange,
  hasCardData,
  roundAmount,
  validatePayment,
  validateWebhook
} from '../../src/utils/paymentValidation.js'

const RESERVATION_ID = '665f1c2b8a1e4b3c9d0e1f2a'
const valid = { reservation_id: RESERVATION_ID, amount: 5, provider_ref: 'PSP-1' }

describe('validatePayment', () => {
  it('accepts a full body, or a partial one for PUT', () => {
    expect(validatePayment(valid)).toEqual({ valid: true, error: null })
    expect(validatePayment({ status: 'REFUNDED' }, { partial: true }).valid).toBe(true)
  })

  it('rejects invalid bodies', () => {
    expect(validatePayment(null).error).toBe('Request body must be a JSON object')
    expect(validatePayment({ ...valid, card: {} }).error).toBe('Card data must not be sent to this API')
    expect(validatePayment({ amount: 5 }).error).toBe('Missing required fields: reservation_id, amount and provider_ref are required')
    expect(validatePayment({ ...valid, reservation_id: 101 }).error).toBe('reservation_id must be a valid reservation ID')
    expect(validatePayment({ ...valid, amount: '5' }).error).toBe('amount must be a number greater than 0')
    expect(validatePayment({ ...valid, amount: Infinity }).valid).toBe(false)
    expect(validatePayment({ ...valid, provider_ref: '' }).error).toBe('provider_ref must be a non-empty string')
    expect(validatePayment({ ...valid, status: 'PAID' }).error).toMatch(/^status must be one of/)
  })
})

describe('validateWebhook', () => {
  it('accepts SUCCEEDED or FAILED for a reference', () => {
    expect(validateWebhook({ provider_ref: 'PSP-1', status: 'FAILED' }).valid).toBe(true)
  })

  it('rejects card data, a missing reference or another status', () => {
    expect(validateWebhook({ provider_ref: 'PSP-1', status: 'SUCCEEDED', expiry: '12/30' }).valid).toBe(false)
    expect(validateWebhook({ status: 'SUCCEEDED' }).error).toBe('provider_ref must be a non-empty string')
    expect(validateWebhook(undefined).valid).toBe(false)
    expect(validateWebhook({ provider_ref: 'PSP-1', status: 'PENDING' }).error).toBe('status must be one of: SUCCEEDED, FAILED')
  })
})

describe('checkPaymentStatusChange', () => {
  it('allows no change, the same status, and a refund after success', () => {
    expect(checkPaymentStatusChange('PENDING', undefined)).toBeNull()
    expect(checkPaymentStatusChange('FAILED', 'FAILED')).toBeNull()
    expect(checkPaymentStatusChange('SUCCEEDED', 'REFUNDED')).toBeNull()
  })

  it('refuses webhook statuses, going back to PENDING and early refunds', () => {
    expect(checkPaymentStatusChange('PENDING', 'SUCCEEDED').code).toBe(400)
    expect(checkPaymentStatusChange('SUCCEEDED', 'PENDING')).toEqual({ code: 400, error: 'A payment cannot go back to PENDING' })
    expect(checkPaymentStatusChange('FAILED', 'REFUNDED').code).toBe(409)
  })
})

describe('helpers and Payment model', () => {
  it('hasCardData and roundAmount', () => {
    expect(hasCardData({ cvv: '1' })).toBe(true)
    expect(hasCardData(undefined)).toBe(false)
    expect(roundAmount(4.999)).toBe(5)
    expect(roundAmount(2.345)).toBe(2.35)
  })

  it('validate middleware rounds the amount; query helpers build the filters', async () => {
    const payment = new Payment({ ...valid, amount: 3.333 })
    await payment.validate()
    expect(payment.amount).toBe(3.33)

    const id = new mongoose.Types.ObjectId()
    expect(Payment.find().forReservation(id).byStatus('FAILED').getFilter()).toEqual({ reservation_id: id, status: 'FAILED' })
    expect(Payment.find().forReservation().byStatus().getFilter()).toEqual({})
    expect(Payment.find().byProviderRef(' PSP-1 ').getFilter()).toEqual({ provider_ref: 'PSP-1' })
  })
})
