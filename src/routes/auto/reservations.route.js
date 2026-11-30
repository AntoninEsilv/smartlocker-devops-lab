/**
 * Reservations API (SmartLocker) - Jira SMAR-24 - US2.3 Hold & book a locker
 * Endpoints only: the logic is in src/controllers/reservations.controller.js
 * and the data in MongoDB (src/models/reservation.model.js).
 */
import express from 'express'
import {
  listReservations,
  getReservationById,
  createReservation,
  updateReservation,
  deleteReservation
} from '../../controllers/reservations.controller.js'

const router = express.Router()

router.get('/', listReservations)
router.get('/:id', getReservationById)
router.post('/', createReservation)
router.put('/:id', updateReservation)
router.delete('/:id', deleteReservation)

export default router
