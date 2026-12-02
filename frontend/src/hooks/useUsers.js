import { useCallback, useEffect, useState } from 'react'

export default function useUsers (roleFilter = '') {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadUsers = useCallback(async () => {
    try {
      setError('')
      setLoading(true)
      const query = roleFilter ? `?role=${encodeURIComponent(roleFilter)}` : ''
      const res = await fetch(`/api/users${query}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setUsers(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [roleFilter])

  async function createUser (payload) {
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
    setUsers((prev) => prev.map((u) => (u._id === id ? updated : u)))
  }

  useEffect(() => {
    let ignore = false
    async function init () {
      try {
        const query = roleFilter ? `?role=${encodeURIComponent(roleFilter)}` : ''
        const res = await fetch(`/api/users${query}`)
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
  }, [roleFilter])

  return { users, loading, error, reload: loadUsers, createUser, deleteUser, toggleActive }
}
