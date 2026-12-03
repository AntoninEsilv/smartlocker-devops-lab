import { useState } from 'react'
import PropTypes from 'prop-types'

export default function UserRow ({ user, onUpdate, onDelete, onToggleActive }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [phone, setPhone] = useState(user.phone || '')
  const [role, setRole] = useState(user.role)
  const [editError, setEditError] = useState('')
  const [saving, setSaving] = useState(false)

  function startEdit () {
    setName(user.name)
    setEmail(user.email)
    setPhone(user.phone || '')
    setRole(user.role)
    setEditError('')
    setEditing(true)
  }

  async function handleSave (e) {
    e.preventDefault()
    setEditError('')
    setSaving(true)
    try {
      await onUpdate(user._id, { name, email, phone, role })
      setEditing(false)
    } catch (err) {
      setEditError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <li className="entity-row entity-row-editing">
        <form className="inline-edit-form" onSubmit={handleSave}>
          {editError && <p className="error-msg">{editError}</p>}
          <div className="form-grid">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" required />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="Student">Student</option>
              <option value="Teacher">Teacher</option>
              <option value="Management">Management</option>
            </select>
          </div>
          <div className="entity-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="entity-row">
      <div className="entity-info">
        <div className="entity-title">
          <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
          <strong>{user.name}</strong>
          <span className="badge badge-role">{user.role}</span>
          <span className={`badge ${user.active ? 'badge-active' : 'badge-inactive'}`}>
            {user.active ? 'active' : 'inactive'}
          </span>
        </div>
        <div className="entity-meta">
          <span>{user.email}</span>
          {user.phone && <span> · {user.phone}</span>}
        </div>
      </div>
      <div className="entity-actions">
        <button type="button" className="btn btn-secondary" onClick={startEdit}>
          Edit
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onToggleActive(user._id, !user.active)}
        >
          {user.active ? 'Deactivate' : 'Activate'}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(user._id)}
        >
          Delete
        </button>
      </div>
    </li>
  )
}

UserRow.propTypes = {
  user: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    email: PropTypes.string.isRequired,
    phone: PropTypes.string,
    role: PropTypes.string.isRequired,
    active: PropTypes.bool
  }).isRequired,
  onUpdate: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onToggleActive: PropTypes.func.isRequired
}
