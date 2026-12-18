import { useCallback, useEffect, useState } from 'react'

export default function useReservations (statusFilter = '') {
  const [reservations, setReservations] = useState([])
  const [users, setUsers] = useState([])
  const [lockers, setLockers] = useState([])
  const [hubs, setHubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadAll = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''
      const [resList, usersRes, lockersRes, hubsRes] = await Promise.all([
        fetch(`/api/reservations${qs}`),
        fetch('/api/users'),
        fetch('/api/lockers'),
        fetch('/api/hubs')
      ])
      if (!resList.ok) throw new Error(`Reservations HTTP ${resList.status}`)
      const [resData, usersData, lockersData, hubsData] = await Promise.all([
        resList.json(),
        usersRes.ok ? usersRes.json() : [],
        lockersRes.ok ? lockersRes.json() : [],
        hubsRes.ok ? hubsRes.json() : []
      ])
      setReservations(resData)
      setUsers(usersData)
      setLockers(lockersData)
      setHubs(hubsData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  async function createReservation (payload) {
    setError('')
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    setReservations((prev) => [...prev, body])
    setNotice('Locker held for 15 minutes (PENDING_PAYMENT).')
    return body
  }

  async function updateReservationStatus (id, nextStatus) {
    setError('')
    const res = await fetch(`/api/reservations/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setReservations((prev) =>
      statusFilter && body.status !== statusFilter
        ? prev.filter((r) => r._id !== id)
        : prev.map((r) => (r._id === id ? body : r))
    )
    setNotice(`Reservation status updated to ${body.status}.`)
  }

  async function deleteReservation (id) {
    setError('')
    const res = await fetch(`/api/reservations/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setReservations((prev) => prev.filter((r) => r._id !== id))
    setNotice('Reservation deleted.')
  }

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        setError('')
        setLoading(true)
        const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''
        const [resList, usersRes, lockersRes, hubsRes] = await Promise.all([
          fetch(`/api/reservations${qs}`),
          fetch('/api/users'),
          fetch('/api/lockers'),
          fetch('/api/hubs')
        ])
        if (!resList.ok) throw new Error(`Reservations HTTP ${resList.status}`)
        const [resData, usersData, lockersData, hubsData] = await Promise.all([
          resList.json(),
          usersRes.ok ? usersRes.json() : [],
          lockersRes.ok ? lockersRes.json() : [],
          hubsRes.ok ? hubsRes.json() : []
        ])
        if (!ignore) {
          setReservations(resData)
          setUsers(usersData)
          setLockers(lockersData)
          setHubs(hubsData)
        }
      } catch (err) {
        if (!ignore) setError(err.message)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => { ignore = true }
  }, [statusFilter])

  return {
    reservations,
    users,
    lockers,
    hubs,
    loading,
    error,
    notice,
    clearNotice: () => setNotice(''),
    reload: loadAll,
    createReservation,
    updateReservationStatus,
    deleteReservation
  }
}
