import { useEffect, useState } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import UsersPage from './pages/UsersPage'
import NotificationsPage from './pages/NotificationsPage'

export default function App () {
  const [apiMessage, setApiMessage] = useState('')
  const [apiError, setApiError] = useState('')

  useEffect(() => {
    fetch('/api')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => setApiMessage(data.message))
      .catch((err) => setApiError(err.message))
  }, [])

  return (
    <BrowserRouter>
      <div className="app-shell">
        <nav className="top-nav">
          <Link to="/" className="brand">SmartLocker</Link>
          <div className="nav-links">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/users">Users</NavLink>
            <NavLink to="/notifications">Notifications</NavLink>
          </div>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<HomePage apiMessage={apiMessage} apiError={apiError} />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route
              path="*"
              element={(
                <section className="page status-card">
                  <h2>404 — Page not found</h2>
                  <p><Link to="/">Return to Home</Link></p>
                </section>
              )}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
