import { useState } from 'react'
import PropTypes from 'prop-types'

export default function UserForm ({ onCreate }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState('Student')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit (e) {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)
    try {
      await onCreate({ name, email, phone, role })
      setName('')
      setEmail('')
      setPhone('')
      setRole('Student')
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="entity-form" onSubmit={handleSubmit}>
      <h3>Add User</h3>
      {formError && <p className="error-msg">{formError}</p>}
      <div className="form-grid">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          required
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          required
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (optional)"
        />
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="Student">Student</option>
          <option value="Teacher">Teacher</option>
          <option value="Management">Management</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Adding...' : 'Add User'}
      </button>
    </form>
  )
}

UserForm.propTypes = {
  onCreate: PropTypes.func.isRequired
}
