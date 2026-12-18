import { useCallback, useEffect, useState } from 'react'

export default function useDashboardStats () {
  const [stats, setStats] = useState({
    apiMessage: '',
    hubs: [],
    totalUsers: 0,
    activeUsers: 0,
    totalLockers: 0,
    availableLockers: 0,
    activeReservations: 0,
    totalNotifications: 0,
    deliveredNotifications: 0
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const [apiRes, usersRes, hubsRes, lockersRes, reservationsRes, notificationsRes] = await Promise.all([
        fetch('/api'),
        fetch('/api/users'),
        fetch('/api/hubs'),
        fetch('/api/lockers'),
        fetch('/api/reservations'),
        fetch('/api/notifications')
      ])
      if (!apiRes.ok) throw new Error(`API HTTP ${apiRes.status}`)

      const [apiData, users, hubs, lockers, reservations, notifications] = await Promise.all([
        apiRes.json(),
        usersRes.ok ? usersRes.json() : [],
        hubsRes.ok ? hubsRes.json() : [],
        lockersRes.ok ? lockersRes.json() : [],
        reservationsRes.ok ? reservationsRes.json() : [],
        notificationsRes.ok ? notificationsRes.json() : []
      ])

      setStats({
        apiMessage: apiData.message || 'SmartLocker API Online',
        hubs,
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.active).length,
        totalLockers: lockers.length,
        availableLockers: lockers.filter((l) => l.status === 'AVAILABLE').length,
        activeReservations: reservations.filter((r) =>
          r.status === 'PENDING_PAYMENT' || r.status === 'CONFIRMED'
        ).length,
        totalNotifications: notifications.length,
        deliveredNotifications: notifications.filter((n) => n.delivery_status === 'DELIVERED').length
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        const [apiRes, usersRes, hubsRes, lockersRes, reservationsRes, notificationsRes] = await Promise.all([
          fetch('/api'),
          fetch('/api/users'),
          fetch('/api/hubs'),
          fetch('/api/lockers'),
          fetch('/api/reservations'),
          fetch('/api/notifications')
        ])
        if (!apiRes.ok) throw new Error(`API HTTP ${apiRes.status}`)

        const [apiData, users, hubs, lockers, reservations, notifications] = await Promise.all([
          apiRes.json(),
          usersRes.ok ? usersRes.json() : [],
          hubsRes.ok ? hubsRes.json() : [],
          lockersRes.ok ? lockersRes.json() : [],
          reservationsRes.ok ? reservationsRes.json() : [],
          notificationsRes.ok ? notificationsRes.json() : []
        ])

        if (!ignore) {
          setStats({
            apiMessage: apiData.message || 'SmartLocker API Online',
            hubs,
            totalUsers: users.length,
            activeUsers: users.filter((u) => u.active).length,
            totalLockers: lockers.length,
            availableLockers: lockers.filter((l) => l.status === 'AVAILABLE').length,
            activeReservations: reservations.filter((r) =>
              r.status === 'PENDING_PAYMENT' || r.status === 'CONFIRMED'
            ).length,
            totalNotifications: notifications.length,
            deliveredNotifications: notifications.filter((n) => n.delivery_status === 'DELIVERED').length
          })
        }
      } catch (err) {
        if (!ignore) setError(err.message)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => { ignore = true }
  }, [])

  return { stats, loading, error, reload }
}
