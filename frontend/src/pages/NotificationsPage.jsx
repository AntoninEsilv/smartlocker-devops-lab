import { useState } from 'react'
import useNotifications from '../hooks/useNotifications'
import NotificationForm from '../components/NotificationForm'
import NotificationRow from '../components/NotificationRow'

export default function NotificationsPage () {
  const [channelFilter, setChannelFilter] = useState('')
  const {
    notifications,
    loading,
    error,
    reload,
    createNotification,
    deleteNotification,
    updateStatus
  } = useNotifications(channelFilter)

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Notifications</h2>
          <p className="subtitle">Track booking confirmations &amp; alerts in MongoDB Atlas</p>
        </div>
        <div className="toolbar">
          <select
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="">All channels</option>
            <option value="email">email</option>
            <option value="SMS">SMS</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <NotificationForm onCreate={createNotification} />

      {loading && <p className="info-msg">Loading notifications...</p>}
      {error && <p className="error-msg">Error: {error}</p>}
      {!loading && !error && notifications.length === 0 && (
        <p className="info-msg">No notifications found.</p>
      )}

      <ul className="entity-list">
        {notifications.map((n) => (
          <NotificationRow
            key={n._id}
            notification={n}
            onDelete={deleteNotification}
            onUpdateStatus={updateStatus}
          />
        ))}
      </ul>
    </section>
  )
}
