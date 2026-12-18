import PropTypes from 'prop-types'

function formatHoldRemaining (seconds) {
  if (typeof seconds !== 'number' || seconds <= 0) return null
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}m ${String(secs).padStart(2, '0')}s left to pay`
}

export default function ReservationRow ({
  reservation,
  userLabel,
  lockerLabel,
  onUpdateStatus,
  onDelete
}) {
  const startStr = new Date(reservation.start_time).toLocaleString()
  const endStr = new Date(reservation.end_time).toLocaleString()
  const holdText = formatHoldRemaining(reservation.hold_remaining_seconds)
  const statusClass = `res-status-${reservation.status.toLowerCase()}`

  return (
    <li className="entity-row">
      <div className="entity-info">
        <div className="entity-title">
          <strong>{lockerLabel}</strong>
          <span className="badge badge-role">{userLabel}</span>
          <span className={`badge ${statusClass}`}>{reservation.status}</span>
          {holdText && <span className="badge badge-hold">{holdText}</span>}
        </div>
        <div className="entity-meta">
          <span>From {startStr} → {endStr}</span>
        </div>
      </div>

      <div className="entity-actions">
        {reservation.status === 'PENDING_PAYMENT' && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onUpdateStatus(reservation._id, 'CONFIRMED')}
          >
            Confirm Payment
          </button>
        )}
        {reservation.status === 'CONFIRMED' && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onUpdateStatus(reservation._id, 'COMPLETED')}
          >
            Complete
          </button>
        )}
        {(reservation.status === 'PENDING_PAYMENT' || reservation.status === 'CONFIRMED') && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onUpdateStatus(reservation._id, 'CANCELLED')}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(reservation._id)}
        >
          Delete
        </button>
      </div>
    </li>
  )
}

ReservationRow.propTypes = {
  reservation: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    user_id: PropTypes.string.isRequired,
    locker_id: PropTypes.string.isRequired,
    start_time: PropTypes.string.isRequired,
    end_time: PropTypes.string.isRequired,
    status: PropTypes.string.isRequired,
    hold_remaining_seconds: PropTypes.number
  }).isRequired,
  userLabel: PropTypes.string.isRequired,
  lockerLabel: PropTypes.string.isRequired,
  onUpdateStatus: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired
}
