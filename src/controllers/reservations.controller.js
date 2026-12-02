/**
 * Reservations controller (Jira SMAR-24 - US2.3 Hold & book a locker).
 *
 * Life cycle: POST creates the booking in PENDING_PAYMENT and holds the locker
 * for 15 minutes. After the payment, PUT { status: "CONFIRMED" }. A hold not
 * paid in time becomes EXPIRED by itself and can no longer be changed.
 * Two active bookings (PENDING_PAYMENT or CONFIRMED) cannot overlap on a locker.
 */
import Reservation from '../models/reservation.model.js'
import User from '../models/user.model.js'
import Locker from '../models/locker.model.js'
import {
  ACTIVE_STATUSES,
  checkStatusChange,
  isObjectId,
  validateReservation,
  validateReservationFilters
} from '../utils/reservationValidation.js'

const CREATE_FIELDS = ['user_id', 'locker_id', 'start_time', 'end_time']
const UPDATE_FIELDS = [...CREATE_FIELDS, 'status']

const OVERLAP_ERROR = 'This locker is already booked on an overlapping period'
const UNKNOWN_USER_ERROR = 'user_id does not match any user'

// The locker must exist (400) and be in service (409) to be booked
async function checkLocker (lockerId) {
  const locker = await Locker.findById(lockerId).lean()
  if (!locker) {
    return { code: 400, error: 'locker_id does not match any locker' }
  }
  if (locker.status === 'OUT_OF_SERVICE') {
    return { code: 409, error: 'This locker is out of service' }
  }
  return null
}

// Keep only the fields a client may send (status, hold_expires_at, _id... are ignored)
function pick (body, fields) {
  const data = {}
  for (const field of fields) {
    if (body?.[field] !== undefined) {
      data[field] = body[field]
    }
  }
  return data
}

/**
 * GET /api/reservations - List reservations (optional ?status=, ?locker_id=, ?user_id=).
 */
export async function listReservations (req, res, next) {
  try {
    const validation = validateReservationFilters(req.query)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const { status, locker_id: lockerId, user_id: userId } = req.query
    const reservations = await Reservation.find()
      .byStatus(status)
      .forLocker(lockerId)
      .forUser(userId)
      .sort({ start_time: 1 })
    res.status(200).json(reservations)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/reservations/:id - One reservation, with its countdown if it is a hold.
 */
export async function getReservationById (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid reservation ID' })
    }
    const reservation = await Reservation.findById(req.params.id)
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' })
    }
    res.status(200).json(reservation)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/reservations - Hold a locker: always created in PENDING_PAYMENT.
 */
export async function createReservation (req, res, next) {
  try {
    const data = pick(req.body, CREATE_FIELDS)
    const validation = validateReservation(data)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    if (!(await User.exists({ _id: data.user_id }))) {
      return res.status(400).json({ error: UNKNOWN_USER_ERROR })
    }
    const lockerProblem = await checkLocker(data.locker_id)
    if (lockerProblem) {
      return res.status(lockerProblem.code).json({ error: lockerProblem.error })
    }

    if (await Reservation.findOverlap(data)) {
      return res.status(409).json({ error: OVERLAP_ERROR })
    }
    const created = await Reservation.create({ ...data, status: 'PENDING_PAYMENT' })
    res.status(201).json(created)
  } catch (err) {
    next(err)
  }
}

/**
 * PUT /api/reservations/:id - Partial update (fields not sent are kept).
 */
export async function updateReservation (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid reservation ID' })
    }
    // findById runs the query middleware first: an unpaid hold may become EXPIRED here
    const reservation = await Reservation.findById(req.params.id)
    if (!reservation) {
      return res.status(404).json({ error: 'Reservation not found' })
    }

    const changes = pick(req.body, UPDATE_FIELDS)
    const refused = checkStatusChange(reservation.status, changes.status ?? reservation.status)
    if (refused) {
      return res.status(refused.code).json({ error: refused.error })
    }

    const candidate = {
      user_id: String(reservation.user_id),
      locker_id: String(reservation.locker_id),
      start_time: reservation.start_time.toISOString(),
      end_time: reservation.end_time.toISOString(),
      status: reservation.status,
      ...changes
    }
    const validation = validateReservation(candidate)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    if (changes.user_id !== undefined && !(await User.exists({ _id: changes.user_id }))) {
      return res.status(400).json({ error: UNKNOWN_USER_ERROR })
    }
    if (changes.locker_id !== undefined) {
      const lockerProblem = await checkLocker(changes.locker_id)
      if (lockerProblem) {
        return res.status(lockerProblem.code).json({ error: lockerProblem.error })
      }
    }

    if (ACTIVE_STATUSES.includes(candidate.status) &&
        await Reservation.findOverlap({ ...candidate, excludeId: reservation._id })) {
      return res.status(409).json({ error: OVERLAP_ERROR })
    }

    reservation.set(candidate)
    await reservation.save()
    res.status(200).json(reservation)
  } catch (err) {
    next(err)
  }
}

/**
 * DELETE /api/reservations/:id
 */
export async function deleteReservation (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid reservation ID' })
    }
    const deleted = await Reservation.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({ error: 'Reservation not found' })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
