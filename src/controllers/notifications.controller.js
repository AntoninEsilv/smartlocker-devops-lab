import mongoose from 'mongoose'
import Notification from '../models/notification.model.js'
import Reservation from '../models/reservation.model.js'
import { isValidNotification, normalizeChannel } from '../utils/notificationValidation.js'

const UNKNOWN_RESERVATION = 'reservation_id does not match any reservation'

/**
 * GET /api/notifications - List notifications (supports optional ?channel= and ?delivery_status=).
 */
export async function listNotifications (req, res, next) {
  try {
    const notifications = await Notification.find()
      .byChannel(req.query.channel)
      .byStatus(req.query.delivery_status)
      .lean()
    res.status(200).json(notifications)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/notifications/:id - Retrieve a single notification by MongoDB ObjectId.
 */
export async function getNotificationById (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid notification ID' })
    }
    const notification = await Notification.findById(id).lean()
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' })
    }
    res.status(200).json(notification)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/notifications - Create a new notification in MongoDB.
 */
export async function createNotification (req, res, next) {
  try {
    if (!isValidNotification(req.body)) {
      return res.status(400).json({ error: 'Missing or invalid required fields: reservation_id and channel are required' })
    }

    const {
      reservation_id: reservationId,
      channel,
      sent_at: sentAt,
      delivery_status: deliveryStatus
    } = req.body

    if (!(await Reservation.exists({ _id: reservationId }))) {
      return res.status(400).json({ error: UNKNOWN_RESERVATION })
    }

    const created = await Notification.create({
      reservation_id: reservationId,
      channel: normalizeChannel(channel),
      sent_at: sentAt ? new Date(sentAt) : undefined,
      delivery_status: deliveryStatus || 'SENT'
    })
    res.status(201).json(created)
  } catch (err) {
    next(err)
  }
}

/**
 * PUT /api/notifications/:id - Update an existing notification by MongoDB ObjectId.
 */
export async function updateNotification (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid notification ID' })
    }
    if (!isValidNotification(req.body)) {
      return res.status(400).json({ error: 'Missing or invalid required fields: reservation_id and channel are required' })
    }

    const {
      reservation_id: reservationId,
      channel,
      sent_at: sentAt,
      delivery_status: deliveryStatus
    } = req.body

    if (!(await Reservation.exists({ _id: reservationId }))) {
      return res.status(400).json({ error: UNKNOWN_RESERVATION })
    }

    const updates = {
      reservation_id: reservationId,
      channel: normalizeChannel(channel)
    }
    if (sentAt !== undefined) {
      updates.sent_at = new Date(sentAt)
    }
    if (deliveryStatus !== undefined) {
      updates.delivery_status = deliveryStatus
    }

    const updated = await Notification.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true
    }).lean()

    if (!updated) {
      return res.status(404).json({ error: 'Notification not found' })
    }
    res.status(200).json(updated)
  } catch (err) {
    next(err)
  }
}

/**
 * DELETE /api/notifications/:id - Delete a notification by MongoDB ObjectId.
 */
export async function deleteNotification (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid notification ID' })
    }
    const deleted = await Notification.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({ error: 'Notification not found' })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
