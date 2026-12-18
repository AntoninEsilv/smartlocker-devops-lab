import { useMemo, useState } from 'react'
import useUsers from '../hooks/useUsers'
import UserForm from '../components/UserForm'
import UserRow from '../components/UserRow'
import Toast from '../components/Toast'

export default function UsersPage () {
  const [roleFilter, setRoleFilter] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)
  const [search, setSearch] = useState('')

  const {
    users,
    loading,
    error,
    notice,
    clearNotice,
    reload,
    createUser,
    updateUser,
    deleteUser,
    toggleActive
  } = useUsers(roleFilter, activeOnly)

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter((u) =>
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone && u.phone.toLowerCase().includes(q))
    )
  }, [users, search])

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Users</h2>
          <p className="subtitle">Manage SmartLocker campus accounts stored in MongoDB Atlas (SMAR-42)</p>
        </div>
        <div className="toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone..."
            aria-label="Search users"
          />
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All roles</option>
            <option value="Student">Student</option>
            <option value="Teacher">Teacher</option>
            <option value="Management">Management</option>
          </select>
          <label className="checkbox-pill">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />
            <span>Active only</span>
          </label>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <Toast message={notice} type="success" onClose={clearNotice} />
      {error && <Toast message={error} type="error" />}

      <UserForm onCreate={createUser} />

      {loading && <p className="info-msg">Loading users...</p>}
      {!loading && !error && filteredUsers.length === 0 && (
        <p className="info-msg">No users match your search or filters.</p>
      )}

      <ul className="entity-list">
        {filteredUsers.map((u) => (
          <UserRow
            key={u._id}
            user={u}
            onUpdate={updateUser}
            onDelete={deleteUser}
            onToggleActive={toggleActive}
          />
        ))}
      </ul>
    </section>
  )
}
