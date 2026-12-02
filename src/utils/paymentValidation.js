/**
 * Rules of a payment (Jira SMAR-28 - US3.1 Pay via the PSP).
 * Pure functions, no database: unit-tested on their own.
 *
 * Card data never reaches the API: the PSP takes the card and answers through
 * the webhook, the ONLY way a payment becomes SUCCEEDED or FAILED.
 */
import mongoose from 'mongoose'

export const PAYMENT_STATUSES = ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED']
export const WEBHOOK_STATUSES = ['SUCCEEDED', 'FAILED']
export const CARD_FIELDS = ['card_number', 'cvv', 'cvc', 'expiry', 'card']

const valid = () => ({ valid: true, error: null })
const invalid = (error) => ({ valid: false, error })

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

export const hasCardData = (body) => CARD_FIELDS.some((field) => body?.[field] !== undefined)

// Amounts are stored in euros with 2 decimals
export const roundAmount = (amount) => Math.round(amount * 100) / 100

/**
 * Validate a payment. With partial = true (PUT), only the fields sent are checked.
 */
export function validatePayment (data, { partial = false } = {}) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (hasCardData(data)) {
    return invalid('Card data must not be sent to this API')
  }
  if (!partial && ['reservation_id', 'amount', 'provider_ref'].some((f) => data[f] === undefined)) {
    return invalid('Missing required fields: reservation_id, amount and provider_ref are required')
  }
  if (data.reservation_id !== undefined && !isObjectId(data.reservation_id)) {
    return invalid('reservation_id must be a valid reservation ID')
  }
  if (data.amount !== undefined && (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount <= 0)) {
    return invalid('amount must be a number greater than 0')
  }
  if (data.provider_ref !== undefined && !isNonEmptyString(data.provider_ref)) {
    return invalid('provider_ref must be a non-empty string')
  }
  if (data.status !== undefined && !PAYMENT_STATUSES.includes(data.status)) {
    return invalid(`status must be one of: ${PAYMENT_STATUSES.join(', ')}`)
  }
  return valid()
}

/**
 * Validate the body of the PSP webhook: { provider_ref, status: SUCCEEDED | FAILED }.
 */
export function validateWebhook (data) {
  if (hasCardData(data)) {
    return invalid('Card data must not be sent to this API')
  }
  if (!isNonEmptyString(data?.provider_ref)) {
    return invalid('provider_ref must be a non-empty string')
  }
  if (!WEBHOOK_STATUSES.includes(data.status)) {
    return invalid(`status must be one of: ${WEBHOOK_STATUSES.join(', ')}`)
  }
  return valid()
}

/**
 * Status change requested with PUT. Returns null when allowed, otherwise { code, error }.
 */
export function checkPaymentStatusChange (from, to) {
  if (to === undefined || to === from) {
    return null
  }
  if (WEBHOOK_STATUSES.includes(to)) {
    return { code: 400, error: 'status SUCCEEDED or FAILED can only be set by the PSP webhook' }
  }
  if (to === 'PENDING') {
    return { code: 400, error: 'A payment cannot go back to PENDING' }
  }
  if (to === 'REFUNDED' && from !== 'SUCCEEDED') {
    return { code: 409, error: 'A payment can only be refunded after it has succeeded' }
  }
  return null
}
