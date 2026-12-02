/**
 * Payments controller (Jira SMAR-28 - US3.1 Pay via the PSP).
 *
 * Flow: POST /api/payments creates the payment in PENDING for a reservation.
 * The PSP answers on POST /api/payments/webhook with SUCCEEDED or FAILED.
 * After a SUCCEEDED payment, the client confirms the booking with
 * PUT /api/reservations/:id { status: "CONFIRMED" }. A FAILED or abandoned
 * payment leaves the booking in PENDING_PAYMENT, so its 15-minute hold expires.
 */
import mongoose from 'mongoose'
import Payment from '../models/payment.model.js'
import Reservation from '../models/reservation.model.js'
import {
  PAYMENT_STATUSES,
  checkPaymentStatusChange,
  validatePayment,
  validateWebhook
} from '../utils/paymentValidation.js'

const NOT_FOUND = 'Payment not found'
const REF_TAKEN = 'provider_ref already in use'

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)
const fail = (res, code, error) => res.status(code).json({ error })

async function reservationExists (reservationId) {
  return Boolean(await Reservation.exists({ _id: reservationId }))
}

async function refIsTaken (providerRef, paymentId = null) {
  const existing = await Payment.findOne().byProviderRef(providerRef).lean()
  return Boolean(existing && !existing._id.equals(paymentId))
}

/**
 * GET /api/payments - List payments (optional ?reservation_id= and ?status=).
 */
export async function listPayments (req, res, next) {
  try {
    const { reservation_id: reservationId, status } = req.query
    if (reservationId !== undefined && !isObjectId(reservationId)) {
      return fail(res, 400, 'reservation_id must be a valid reservation ID')
    }
    if (status !== undefined && !PAYMENT_STATUSES.includes(status)) {
      return fail(res, 400, `status must be one of: ${PAYMENT_STATUSES.join(', ')}`)
    }
    const payments = await Payment.find().forReservation(reservationId).byStatus(status).sort({ createdAt: 1 }).lean()
    res.status(200).json(payments)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/payments/:id
 */
export async function getPaymentById (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, 'Invalid payment ID')
    }
    const payment = await Payment.findById(req.params.id).lean()
    if (!payment) {
      return fail(res, 404, NOT_FOUND)
    }
    res.status(200).json(payment)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/payments - Create a payment, always PENDING until the PSP answers.
 */
export async function createPayment (req, res, next) {
  try {
    const body = req.body || {}
    if (body.status !== undefined && body.status !== 'PENDING') {
      return fail(res, 400, 'status is set by the PSP webhook, a new payment is PENDING')
    }
    const validation = validatePayment(body)
    if (!validation.valid) {
      return fail(res, 400, validation.error)
    }
    const { reservation_id: reservationId, amount, provider_ref: providerRef } = body
    if (!(await reservationExists(reservationId))) {
      return fail(res, 400, 'reservation_id does not match any reservation')
    }
    if (await refIsTaken(providerRef)) {
      return fail(res, 409, REF_TAKEN)
    }
    const created = await Payment.create({ reservation_id: reservationId, amount, provider_ref: providerRef, status: 'PENDING' })
    res.status(201).json(created)
  } catch (err) {
    if (err?.code === 11000) {
      return fail(res, 409, REF_TAKEN)
    }
    next(err)
  }
}

/**
 * POST /api/payments/webhook - Answer of the PSP: { provider_ref, status }.
 */
export async function paymentWebhook (req, res, next) {
  try {
    const validation = validateWebhook(req.body)
    if (!validation.valid) {
      return fail(res, 400, validation.error)
    }
    const { provider_ref: providerRef, status } = req.body
    const payment = await Payment.findOne().byProviderRef(providerRef)
    if (!payment) {
      return fail(res, 404, NOT_FOUND)
    }
    if (payment.status === status) {
      return res.status(200).json(payment) // the PSP retried: nothing changes
    }
    if (payment.status !== 'PENDING') {
      return fail(res, 409, `Payment is already ${payment.status}`)
    }
    if (status === 'SUCCEEDED') {
      const alreadyPaid = await Payment.findOne()
        .forReservation(payment.reservation_id)
        .byStatus('SUCCEEDED')
        .where('_id').ne(payment._id)
        .lean()
      if (alreadyPaid) {
        return fail(res, 409, 'This reservation already has a successful payment')
      }
    }
    payment.status = status
    await payment.save()
    res.status(200).json(payment)
  } catch (err) {
    next(err)
  }
}

/**
 * PUT /api/payments/:id - Partial update. SUCCEEDED and FAILED only come from
 * the webhook; REFUNDED only after SUCCEEDED.
 */
export async function updatePayment (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, 'Invalid payment ID')
    }
    const body = req.body || {}
    const validation = validatePayment(body, { partial: true })
    if (!validation.valid) {
      return fail(res, 400, validation.error)
    }
    const payment = await Payment.findById(req.params.id)
    if (!payment) {
      return fail(res, 404, NOT_FOUND)
    }
    const refused = checkPaymentStatusChange(payment.status, body.status)
    if (refused) {
      return fail(res, refused.code, refused.error)
    }
    if (body.reservation_id !== undefined && !(await reservationExists(body.reservation_id))) {
      return fail(res, 400, 'reservation_id does not match any reservation')
    }
    if (body.provider_ref !== undefined && await refIsTaken(body.provider_ref, payment._id)) {
      return fail(res, 409, REF_TAKEN)
    }
    for (const field of ['reservation_id', 'amount', 'provider_ref', 'status']) {
      if (body[field] !== undefined) {
        payment[field] = body[field]
      }
    }
    await payment.save()
    res.status(200).json(payment)
  } catch (err) {
    if (err?.code === 11000) {
      return fail(res, 409, REF_TAKEN)
    }
    next(err)
  }
}

/**
 * DELETE /api/payments/:id
 */
export async function deletePayment (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return fail(res, 400, 'Invalid payment ID')
    }
    const deleted = await Payment.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return fail(res, 404, NOT_FOUND)
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
