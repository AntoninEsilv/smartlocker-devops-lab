import { useState } from 'react'
import PropTypes from 'prop-types'

function toLocalDateTimeInput (date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function getDefaultWindow () {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  start.setHours(start.getHours() + 1)
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
  return {
    start: toLocalDateTimeInput(start),
    end: toLocalDateTimeInput(end)
  }
}

export default function ReservationForm ({ users, lockers, hubsById, onCreate }) {
  const defaults = getDefaultWindow()
  const availableLockers = lockers.filter((l) => l.status === 'AVAILABLE')

  const [userId, setUserId] = useState('')
  const [lockerId, setLockerId] = useState('')
  const [startTime, setStartTime] = useState(defaults.start)
  const [endTime, setEndTime] = useState(defaults.end)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const selectedUserId = userId || (users[0]?._id ?? '')
  const selectedLockerId = lockerId || (availableLockers[0]?._id ?? '')

  async function handleSubmit (e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)
    try {
      await onCreate({
        user_id: selectedUserId,
        locker_id: selectedLockerId,
        start_time: new Date(startTime).toISOString(),
        end_time: new Date(endTime).toISOString()
      })
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="entity-form" onSubmit={handleSubmit}>
      <h3>Hold &amp; Book a Locker (15-min Payment Hold)</h3>
      {formError && <p className="error-msg">{formError}</p>}
      <div className="form-grid">
        <label className="field-label">
          <span>User</span>
          <select
            value={selectedUserId}
            onChange={(e) => setUserId(e.target.value)}
            required
          >
            {users.length === 0 && <option value="">No users found</option>}
            {users.map((u) => (
              <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
            ))}
          </select>
        </label>

        <label className="field-label">
          <span>Available Locker</span>
          <select
            value={selectedLockerId}
            onChange={(e) => setLockerId(e.target.value)}
            required
          >
            {availableLockers.length === 0 && <option value="">No available lockers</option>}
            {availableLockers.map((l) => {
              const hub = hubsById[l.hub_id]
              return (
                <option key={l._id} value={l._id}>
                  #{l.number} ({l.size}) — {hub ? hub.name : 'Campus Hub'}
                </option>
              )
            })}
          </select>
        </label>

        <label className="field-label">
          <span>Start Time</span>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            required
          />
        </label>

        <label className="field-label">
          <span>End Time</span>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            required
          />
        </label>
      </div>
      <button
        type="submit"
        className="btn btn-primary"
        disabled={submitting || users.length === 0 || availableLockers.length === 0}
      >
        {submitting ? 'Holding Locker...' : 'Hold Locker'}
      </button>
    </form>
  )
}

ReservationForm.propTypes = {
  users: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      role: PropTypes.string.isRequired
    })
  ).isRequired,
  lockers: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      number: PropTypes.string.isRequired,
      size: PropTypes.string.isRequired,
      hub_id: PropTypes.string.isRequired,
      status: PropTypes.string.isRequired
    })
  ).isRequired,
  hubsById: PropTypes.objectOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired
    })
  ).isRequired,
  onCreate: PropTypes.func.isRequired
}
