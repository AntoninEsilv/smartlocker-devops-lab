import PropTypes from 'prop-types'

const SIZE_LABELS = {
  S: 'Small (S)',
  M: 'Medium (M)',
  L: 'Large (L)'
}

export default function LockerCard ({ locker, hubName, hubHours, onToggleStatus, onDelete }) {
  const isAvailable = locker.status === 'AVAILABLE'

  return (
    <div className={`locker-card ${isAvailable ? 'locker-available' : 'locker-maintenance'}`}>
      <div className="locker-card-top">
        <div className="locker-title">
          <strong>#{locker.number}</strong>
          <span className="badge badge-size">{SIZE_LABELS[locker.size] || locker.size}</span>
        </div>
        <span className={`badge ${isAvailable ? 'badge-active' : 'badge-inactive'}`}>
          {isAvailable ? 'AVAILABLE' : 'OUT OF SERVICE'}
        </span>
      </div>

      <div className="locker-hub-meta">
        <p className="locker-hub-name">{hubName || 'Campus Hub'}</p>
        {hubHours && <p className="locker-hub-hours">{hubHours}</p>}
      </div>

      <div className="entity-actions locker-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onToggleStatus(locker)}
        >
          {isAvailable ? 'Set Maintenance' : 'Restore Service'}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(locker._id)}
        >
          Delete
        </button>
      </div>
    </div>
  )
}

LockerCard.propTypes = {
  locker: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    number: PropTypes.string.isRequired,
    size: PropTypes.string.isRequired,
    hub_id: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired
  }).isRequired,
  hubName: PropTypes.string,
  hubHours: PropTypes.string,
  onToggleStatus: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired
}
