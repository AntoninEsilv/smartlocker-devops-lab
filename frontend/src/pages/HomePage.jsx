import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import Header from '../components/Header'

export default function HomePage ({ apiMessage, apiError }) {
  return (
    <section className="page">
      <Header
        title="SmartLocker MERN Prototype"
        subtitle="React + Vite frontend connected to Express & MongoDB Atlas"
      />

      <div className="status-card">
        <h2>Backend API Status</h2>
        {apiError
          ? <p className="error-msg">API unreachable: {apiError}</p>
          : <p className="ok-msg">{apiMessage || 'Connecting to /api...'}</p>}
      </div>

      <div className="cards-grid">
        <Link to="/users" className="nav-card">
          <h3>Users (SMAR-42)</h3>
          <p>View, filter, create, toggle active state, and delete campus users.</p>
        </Link>
        <Link to="/notifications" className="nav-card">
          <h3>Notifications (SMAR-37)</h3>
          <p>Inspect, create, update delivery status, and delete reservation alerts.</p>
        </Link>
      </div>
    </section>
  )
}

HomePage.propTypes = {
  apiMessage: PropTypes.string.isRequired,
  apiError: PropTypes.string
}
