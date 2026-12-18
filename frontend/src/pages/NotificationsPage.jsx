import { useMemo, useState } from 'react'
import useNotifications from '../hooks/useNotifications'
import NotificationForm from '../components/NotificationForm'
import NotificationRow from '../components/NotificationRow'
import Toast from '../components/Toast'

export default function NotificationsPage () {
  const [channelFilter, setChannelFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')

  const {
    notifications,
    loading,
    error,
    notice,
    clearNotice,
    reload,
    createNotification,
    deleteNotification,
    updateStatus
  } = useNotifications(channelFilter, statusFilter)

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return notifications
    return notifications.filter((n) =>
      String(n.reservation_id).includes(q) ||
      n.channel.toLowerCase().includes(q) ||
      n.delivery_status.toLowerCase().includes(q)
    )
  }, [notifications, search])

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Notifications</h2>
          <p className="subtitle">Track booking confirmations &amp; email/SMS alerts in MongoDB Atlas (SMAR-37)</p>
        </div>
        <div className="toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reservation #..."
            aria-label="Search notifications"
          />
          <select
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="">All channels</option>
            <option value="email">email</option>
            <option value="SMS">SMS</option>
          </select>
          <select
            aria-label="Filter by delivery status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="SENT">SENT</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="PENDING">PENDING</option>
            <option value="FAILED">FAILED</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <Toast message={notice} type="success" onClose={clearNotice} />
      {error && <Toast message={error} type="error" />}

      <NotificationForm onCreate={createNotification} />

      {loading && <p className="info-msg">Loading notifications...</p>}
      {!loading && !error && filteredNotifications.length === 0 && (
        <p className="info-msg">No notifications match your search or filters.</p>
      )}

      <ul className="entity-list">
        {filteredNotifications.map((n) => (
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
