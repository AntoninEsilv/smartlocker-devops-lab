/**
 * Payments API (SmartLocker) - Jira SMAR-28 - US3.1 Pay via the PSP
 * Endpoints only: the logic is in src/controllers/payments.controller.js
 * and the data in MongoDB (src/models/payment.model.js).
 */
import express from 'express'
import {
  listPayments,
  getPaymentById,
  createPayment,
  paymentWebhook,
  updatePayment,
  deletePayment
} from '../../controllers/payments.controller.js'

const router = express.Router()

router.get('/', listPayments)
router.post('/webhook', paymentWebhook) // declared before /:id
router.get('/:id', getPaymentById)
router.post('/', createPayment)
router.put('/:id', updatePayment)
router.delete('/:id', deletePayment)

export default router
