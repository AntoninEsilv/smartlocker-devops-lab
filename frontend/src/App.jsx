import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import LockersPage from './pages/LockersPage'
import ReservationsPage from './pages/ReservationsPage'
import UsersPage from './pages/UsersPage'
import NotificationsPage from './pages/NotificationsPage'

export default function App () {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <nav className="top-nav">
          <Link to="/" className="brand">
            <span className="brand-mark">SL</span>
            <span>SmartLocker</span>
          </Link>
          <div className="nav-links">
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/lockers">Lockers</NavLink>
            <NavLink to="/reservations">Reservations</NavLink>
            <NavLink to="/users">Users</NavLink>
            <NavLink to="/notifications">Notifications</NavLink>
          </div>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/lockers" element={<LockersPage />} />
            <Route path="/reservations" element={<ReservationsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route
              path="*"
              element={(
                <section className="page status-card">
                  <h2>404 — Page not found</h2>
                  <p><Link to="/">Return to Dashboard</Link></p>
                </section>
              )}
            />
          </Routes>
        </main>

        <footer className="app-footer">
          <span>SmartLocker MERN Stack · ESILV A4 DIA Software Engineering</span>
          <span>Express API + MongoDB Atlas</span>
        </footer>
      </div>
    </BrowserRouter>
  )
}
