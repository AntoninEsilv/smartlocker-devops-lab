import { useCallback, useEffect, useState } from 'react'

function buildLockerQuery (hubFilter, statusFilter) {
  const params = new URLSearchParams()
  if (hubFilter) params.set('hub_id', hubFilter)
  if (statusFilter) params.set('status', statusFilter)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export default function useLockers (hubFilter = '', statusFilter = '') {
  const [hubs, setHubs] = useState([])
  const [lockers, setLockers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const [hubsRes, lockersRes] = await Promise.all([
        fetch('/api/hubs'),
        fetch(`/api/lockers${buildLockerQuery(hubFilter, statusFilter)}`)
      ])
      if (!hubsRes.ok) throw new Error(`Hubs HTTP ${hubsRes.status}`)
      if (!lockersRes.ok) throw new Error(`Lockers HTTP ${lockersRes.status}`)
      const [hubsData, lockersData] = await Promise.all([hubsRes.json(), lockersRes.json()])
      setHubs(hubsData)
      setLockers(lockersData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [hubFilter, statusFilter])

  async function createLocker (payload) {
    setError('')
    const res = await fetch('/api/lockers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    setLockers((prev) => [...prev, body])
    setNotice(`Locker ${body.number} created.`)
    return body
  }

  async function toggleLockerStatus (locker) {
    setError('')
    const nextStatus = locker.status === 'AVAILABLE' ? 'OUT_OF_SERVICE' : 'AVAILABLE'
    const res = await fetch(`/api/lockers/${locker._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus })
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setLockers((prev) =>
      statusFilter && body.status !== statusFilter
        ? prev.filter((l) => l._id !== locker._id)
        : prev.map((l) => (l._id === locker._id ? body : l))
    )
    setNotice(`Locker ${body.number} is now ${body.status}.`)
  }

  async function deleteLocker (id) {
    setError('')
    const res = await fetch(`/api/lockers/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setLockers((prev) => prev.filter((l) => l._id !== id))
    setNotice('Locker deleted.')
  }

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        setError('')
        setLoading(true)
        const [hubsRes, lockersRes] = await Promise.all([
          fetch('/api/hubs'),
          fetch(`/api/lockers${buildLockerQuery(hubFilter, statusFilter)}`)
        ])
        if (!hubsRes.ok) throw new Error(`Hubs HTTP ${hubsRes.status}`)
        if (!lockersRes.ok) throw new Error(`Lockers HTTP ${lockersRes.status}`)
        const [hubsData, lockersData] = await Promise.all([hubsRes.json(), lockersRes.json()])
        if (!ignore) {
          setHubs(hubsData)
          setLockers(lockersData)
        }
      } catch (err) {
        if (!ignore) setError(err.message)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => { ignore = true }
  }, [hubFilter, statusFilter])

  return {
    hubs,
    lockers,
    loading,
    error,
    notice,
    clearNotice: () => setNotice(''),
    reload: loadData,
    createLocker,
    toggleLockerStatus,
    deleteLocker
  }
}
