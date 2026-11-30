import express from 'express'
import {
  listNotifications,
  getNotificationById,
  createNotification,
  updateNotification,
  deleteNotification
} from '../../controllers/notifications.controller.js'

const router = express.Router()

router.get('/', listNotifications)
router.get('/:id', getNotificationById)
router.post('/', createNotification)
router.put('/:id', updateNotification)
router.delete('/:id', deleteNotification)

export default router
