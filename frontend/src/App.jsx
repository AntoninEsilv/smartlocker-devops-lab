import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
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
          <span className="brand">SmartLocker</span>
          <div className="nav-links">
            <Link to="/">Home</Link>
            <Link to="/users">Users</Link>
            <Link to="/notifications">Notifications</Link>
          </div>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<HomePage apiMessage={apiMessage} apiError={apiError} />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
