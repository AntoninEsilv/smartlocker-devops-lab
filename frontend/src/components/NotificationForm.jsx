import { useState } from 'react'
import PropTypes from 'prop-types'

export default function NotificationForm ({ onCreate }) {
  const [reservationId, setReservationId] = useState('')
  const [channel, setChannel] = useState('email')
  const [deliveryStatus, setDeliveryStatus] = useState('SENT')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit (e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)
    try {
      await onCreate({
        reservation_id: Number(reservationId),
        channel,
        delivery_status: deliveryStatus
      })
      setReservationId('')
      setChannel('email')
      setDeliveryStatus('SENT')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="entity-form" onSubmit={handleSubmit}>
      <h3>Add Notification</h3>
      {formError && <p className="error-msg">{formError}</p>}
      <div className="form-grid">
        <input
          type="number"
          min="1"
          value={reservationId}
          onChange={(e) => setReservationId(e.target.value)}
          placeholder="Reservation ID (e.g. 104)"
          required
        />
        <select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="email">email</option>
          <option value="SMS">SMS</option>
        </select>
        <select value={deliveryStatus} onChange={(e) => setDeliveryStatus(e.target.value)}>
          <option value="SENT">SENT</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="PENDING">PENDING</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Sending...' : 'Add Notification'}
      </button>
    </form>
  )
}

NotificationForm.propTypes = {
  onCreate: PropTypes.func.isRequired
}
