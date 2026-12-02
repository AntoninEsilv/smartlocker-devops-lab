import { useState } from 'react'
import useUsers from '../hooks/useUsers'
import UserForm from '../components/UserForm'
import UserRow from '../components/UserRow'

export default function UsersPage () {
  const [roleFilter, setRoleFilter] = useState('')
  const { users, loading, error, reload, createUser, deleteUser, toggleActive } = useUsers(roleFilter)

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Users</h2>
          <p className="subtitle">Manage SmartLocker users stored in MongoDB Atlas</p>
        </div>
        <div className="toolbar">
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
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <UserForm onCreate={createUser} />

      {loading && <p className="info-msg">Loading users...</p>}
      {error && <p className="error-msg">Error: {error}</p>}
      {!loading && !error && users.length === 0 && (
        <p className="info-msg">No users found.</p>
      )}

      <ul className="entity-list">
        {users.map((u) => (
          <UserRow
            key={u._id}
            user={u}
            onDelete={deleteUser}
            onToggleActive={toggleActive}
          />
        ))}
      </ul>
    </section>
  )
}
