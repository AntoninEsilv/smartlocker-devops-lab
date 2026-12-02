import PropTypes from 'prop-types'

const NEXT_STATUS = {
  PENDING: 'SENT',
  SENT: 'DELIVERED',
  DELIVERED: 'PENDING',
  FAILED: 'SENT'
}

export default function NotificationRow ({ notification, onDelete, onUpdateStatus }) {
  const nextStatus = NEXT_STATUS[notification.delivery_status] || 'SENT'
  const sentDate = notification.sent_at
    ? new Date(notification.sent_at).toLocaleString()
    : 'N/A'

  return (
    <li className="entity-row">
      <div className="entity-info">
        <div className="entity-title">
          <strong>Reservation #{notification.reservation_id}</strong>
          <span className="badge badge-role">{notification.channel}</span>
          <span className={`badge status-${notification.delivery_status.toLowerCase()}`}>
            {notification.delivery_status}
          </span>
        </div>
        <div className="entity-meta">
          <span>Sent: {sentDate}</span>
        </div>
      </div>
      <div className="entity-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onUpdateStatus(notification, nextStatus)}
        >
          Mark {nextStatus}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(notification._id)}
        >
          Delete
        </button>
      </div>
    </li>
  )
}

NotificationRow.propTypes = {
  notification: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    reservation_id: PropTypes.number.isRequired,
    channel: PropTypes.string.isRequired,
    delivery_status: PropTypes.string.isRequired,
    sent_at: PropTypes.string
  }).isRequired,
  onDelete: PropTypes.func.isRequired,
  onUpdateStatus: PropTypes.func.isRequired
}
