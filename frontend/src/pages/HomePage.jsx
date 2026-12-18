import { Link } from 'react-router-dom'
import Header from '../components/Header'
import StatCard from '../components/StatCard'
import useDashboardStats from '../hooks/useDashboardStats'

export default function HomePage () {
  const { stats, loading, error, reload } = useDashboardStats()

  const statusText = error
    ? `Backend unreachable (${error})`
    : (stats.apiMessage || 'Connecting to Express /api...')

  return (
    <section className="page">
      <Header
        title="SmartLocker Campus Platform"
        subtitle="Full-stack MERN interface connected live to Express & MongoDB Atlas"
        statusText={statusText}
        statusOk={!error}
        actions={(
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh Live Stats
          </button>
        )}
      />

      <div className="stats-grid">
        <StatCard
          label="Available Lockers"
          value={loading ? '...' : `${stats.availableLockers} / ${stats.totalLockers}`}
          sublabel={`${stats.hubs.length} campus hubs active`}
          accent="green"
        />
        <StatCard
          label="Active Bookings"
          value={loading ? '...' : stats.activeReservations}
          sublabel="Confirmed or 15-min payment hold"
          accent="blue"
        />
        <StatCard
          label="Registered Users"
          value={loading ? '...' : stats.totalUsers}
          sublabel={`${stats.activeUsers} active accounts`}
          accent="indigo"
        />
        <StatCard
          label="Notifications"
          value={loading ? '...' : stats.totalNotifications}
          sublabel={`${stats.deliveredNotifications} delivered alerts`}
          accent="amber"
        />
      </div>

      {stats.hubs.length > 0 && (
        <div className="hubs-banner">
          <h2>Campus Locker Hubs</h2>
          <div className="hubs-grid">
            {stats.hubs.map((h) => (
              <div key={h._id} className="hub-item">
                <strong>{h.name}</strong>
                <span>{h.address}</span>
                <span className="badge badge-role">{h.opening_hours}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <h2 className="section-heading">SmartLocker Modules</h2>
      <div className="cards-grid">
        <Link to="/lockers" className="nav-card">
          <span className="card-kicker">SMAR-39 · Campus Infrastructure</span>
          <h3>Lockers &amp; Hubs</h3>
          <p>Browse campus lockers by hub and status, add lockers, or toggle maintenance mode.</p>
        </Link>
        <Link to="/reservations" className="nav-card">
          <span className="card-kicker">SMAR-24 · Booking Engine</span>
          <h3>Reservations</h3>
          <p>Hold an available locker for 15 minutes, confirm payment, or manage active bookings.</p>
        </Link>
        <Link to="/users" className="nav-card">
          <span className="card-kicker">SMAR-42 · Identity &amp; Roles</span>
          <h3>Users</h3>
          <p>Search, filter by role, inline-edit, activate/deactivate, and manage campus users.</p>
        </Link>
        <Link to="/notifications" className="nav-card">
          <span className="card-kicker">SMAR-37 · Messaging</span>
          <h3>Notifications</h3>
          <p>Inspect email &amp; SMS alerts, filter by channel or delivery status, and send alerts.</p>
        </Link>
      </div>
    </section>
  )
}
