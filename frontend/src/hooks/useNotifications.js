import { useCallback, useEffect, useState } from 'react'

function buildNotificationQuery (channelFilter, statusFilter) {
  const params = new URLSearchParams()
  if (channelFilter) params.set('channel', channelFilter)
  if (statusFilter) params.set('delivery_status', statusFilter)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export default function useNotifications (channelFilter = '', statusFilter = '') {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadNotifications = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const res = await fetch(`/api/notifications${buildNotificationQuery(channelFilter, statusFilter)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setNotifications(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [channelFilter, statusFilter])

  async function createNotification (payload) {
    setError('')
    const res = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    const body = await res.json()
    if (!res.ok) {
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    setNotifications((prev) => [...prev, body])
    setNotice(`Notification for Reservation #${body.reservation_id} created.`)
    return body
  }

  async function deleteNotification (id) {
    setError('')
    const res = await fetch(`/api/notifications/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setNotifications((prev) => prev.filter((n) => n._id !== id))
    setNotice('Notification deleted.')
  }

  async function updateStatus (notification, nextStatus) {
    setError('')
    const res = await fetch(`/api/notifications/${notification._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reservation_id: notification.reservation_id,
        channel: notification.channel,
        delivery_status: nextStatus
      })
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    const updated = await res.json()
    setNotifications((prev) =>
      statusFilter && updated.delivery_status !== statusFilter
        ? prev.filter((n) => n._id !== notification._id)
        : prev.map((n) => (n._id === notification._id ? updated : n))
    )
    setNotice(`Reservation #${updated.reservation_id} marked ${updated.delivery_status}.`)
  }

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        setError('')
        setLoading(true)
        const res = await fetch(`/api/notifications${buildNotificationQuery(channelFilter, statusFilter)}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (!ignore) setNotifications(data)
      } catch (e) {
        if (!ignore) setError(e.message)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => { ignore = true }
  }, [channelFilter, statusFilter])

  return {
    notifications,
    loading,
    error,
    notice,
    clearNotice: () => setNotice(''),
    reload: loadNotifications,
    createNotification,
    deleteNotification,
    updateStatus
  }
}
