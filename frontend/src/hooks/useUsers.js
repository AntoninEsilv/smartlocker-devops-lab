import { useCallback, useEffect, useState } from 'react'

function buildUserQuery (roleFilter, activeOnly) {
  const params = new URLSearchParams()
  if (roleFilter) params.set('role', roleFilter)
  if (activeOnly) params.set('active', 'true')
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export default function useUsers (roleFilter = '', activeOnly = false) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadUsers = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const res = await fetch(`/api/users${buildUserQuery(roleFilter, activeOnly)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setUsers(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [roleFilter, activeOnly])

  async function createUser (payload) {
    setError('')
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    const body = await res.json()
    if (!res.ok) {
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    setUsers((prev) => [...prev, body])
    setNotice(`User "${body.name}" added successfully.`)
    return body
  }

  async function updateUser (id, changes) {
    setError('')
    const res = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes)
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    setUsers((prev) => prev.map((u) => (u._id === id ? body : u)))
    setNotice(`User "${body.name}" updated.`)
    return body
  }

  async function deleteUser (id) {
    setError('')
    const res = await fetch(`/api/users/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    setUsers((prev) => prev.filter((u) => u._id !== id))
    setNotice('User deleted.')
  }

  async function toggleActive (id, nextActive) {
    setError('')
    const res = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: nextActive })
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.error || `HTTP ${res.status}`)
      return
    }
    const updated = await res.json()
    setUsers((prev) =>
      activeOnly && !updated.active
        ? prev.filter((u) => u._id !== id)
        : prev.map((u) => (u._id === id ? updated : u))
    )
    setNotice(`User "${updated.name}" marked ${updated.active ? 'active' : 'inactive'}.`)
  }

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        setError('')
        setLoading(true)
        const res = await fetch(`/api/users${buildUserQuery(roleFilter, activeOnly)}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (!ignore) setUsers(data)
      } catch (e) {
        if (!ignore) setError(e.message)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => { ignore = true }
  }, [roleFilter, activeOnly])

  return {
    users,
    loading,
    error,
    notice,
    clearNotice: () => setNotice(''),
    reload: loadUsers,
    createUser,
    updateUser,
    deleteUser,
    toggleActive
  }
}
