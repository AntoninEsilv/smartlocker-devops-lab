import { useState } from 'react'
import PropTypes from 'prop-types'

export default function LockerForm ({ hubs, onCreate }) {
  const [number, setNumber] = useState('')
  const [size, setSize] = useState('M')
  const [hubId, setHubId] = useState('')
  const [status, setStatus] = useState('AVAILABLE')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const selectedHubId = hubId || (hubs[0]?._id ?? '')

  async function handleSubmit (e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)
    try {
      await onCreate({
        number,
        size,
        hub_id: selectedHubId,
        status
      })
      setNumber('')
      setSize('M')
      setStatus('AVAILABLE')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="entity-form" onSubmit={handleSubmit}>
      <h3>Add Campus Locker</h3>
      {formError && <p className="error-msg">{formError}</p>}
      <div className="form-grid">
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="Locker number (e.g. A-04)"
          required
        />
        <select value={size} onChange={(e) => setSize(e.target.value)} aria-label="Locker size">
          <option value="S">Small (S)</option>
          <option value="M">Medium (M)</option>
          <option value="L">Large (L)</option>
        </select>
        <select
          value={selectedHubId}
          onChange={(e) => setHubId(e.target.value)}
          aria-label="Campus Hub"
          required
        >
          {hubs.length === 0 && <option value="">No hubs available</option>}
          {hubs.map((h) => (
            <option key={h._id} value={h._id}>{h.name}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Initial status">
          <option value="AVAILABLE">AVAILABLE</option>
          <option value="OUT_OF_SERVICE">OUT_OF_SERVICE</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary" disabled={submitting || hubs.length === 0}>
        {submitting ? 'Adding...' : 'Add Locker'}
      </button>
    </form>
  )
}

LockerForm.propTypes = {
  hubs: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired
    })
  ).isRequired,
  onCreate: PropTypes.func.isRequired
}
