import PropTypes from 'prop-types'

export default function UserRow ({ user, onDelete, onToggleActive }) {
  return (
    <li className="entity-row">
      <div className="entity-info">
        <div className="entity-title">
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
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onToggleActive(user._id, !user.active)}
        >
          Toggle active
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
  onDelete: PropTypes.func.isRequired,
  onToggleActive: PropTypes.func.isRequired
}
