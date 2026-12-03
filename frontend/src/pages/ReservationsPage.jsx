import { useMemo, useState } from 'react'
import useReservations from '../hooks/useReservations'
import ReservationForm from '../components/ReservationForm'
import ReservationRow from '../components/ReservationRow'
import Toast from '../components/Toast'

export default function ReservationsPage () {
  const [statusFilter, setStatusFilter] = useState('')
  const {
    reservations,
    users,
    lockers,
    hubs,
    loading,
    error,
    notice,
    clearNotice,
    reload,
    createReservation,
    updateReservationStatus,
    deleteReservation
  } = useReservations(statusFilter)

  const usersById = useMemo(
    () => Object.fromEntries(users.map((u) => [u._id, u])),
    [users]
  )
  const hubsById = useMemo(
    () => Object.fromEntries(hubs.map((h) => [h._id, h])),
    [hubs]
  )
  const lockersById = useMemo(
    () => Object.fromEntries(lockers.map((l) => [l._id, l])),
    [lockers]
  )

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Reservations</h2>
          <p className="subtitle">Hold lockers for 15 minutes, confirm payments, and prevent overlaps (SMAR-24)</p>
        </div>
        <div className="toolbar">
          <select
            aria-label="Filter by reservation status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="PENDING_PAYMENT">PENDING_PAYMENT</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <Toast message={notice} type="success" onClose={clearNotice} />
      {error && <Toast message={error} type="error" />}

      <ReservationForm
        users={users}
        lockers={lockers}
        hubsById={hubsById}
        onCreate={createReservation}
      />

      {loading && <p className="info-msg">Loading reservations...</p>}
      {!loading && reservations.length === 0 && (
        <p className="info-msg">No reservations yet — book an available locker above.</p>
      )}

      <ul className="entity-list">
        {reservations.map((r) => {
          const u = usersById[r.user_id]
          const l = lockersById[r.locker_id]
          const hub = l ? hubsById[l.hub_id] : null
          const userLabel = u ? `${u.name} (${u.role})` : `User ${r.user_id.slice(-6)}`
          const lockerLabel = l
            ? `Locker #${l.number} (${l.size})${hub ? ` · ${hub.name}` : ''}`
            : `Locker ${r.locker_id.slice(-6)}`
          return (
            <ReservationRow
              key={r._id}
              reservation={r}
              userLabel={userLabel}
              lockerLabel={lockerLabel}
              onUpdateStatus={updateReservationStatus}
              onDelete={deleteReservation}
            />
          )
        })}
      </ul>
    </section>
  )
}
