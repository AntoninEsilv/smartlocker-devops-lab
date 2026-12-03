import { useMemo, useState } from 'react'
import useLockers from '../hooks/useLockers'
import LockerForm from '../components/LockerForm'
import LockerCard from '../components/LockerCard'
import Toast from '../components/Toast'

export default function LockersPage () {
  const [hubFilter, setHubFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')

  const {
    hubs,
    lockers,
    loading,
    error,
    notice,
    clearNotice,
    reload,
    createLocker,
    toggleLockerStatus,
    deleteLocker
  } = useLockers(hubFilter, statusFilter)

  const hubsById = useMemo(
    () => Object.fromEntries(hubs.map((h) => [h._id, h])),
    [hubs]
  )

  const filteredLockers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return lockers
    return lockers.filter((l) => {
      const hubName = hubsById[l.hub_id]?.name || ''
      return (
        l.number.toLowerCase().includes(q) ||
        l.size.toLowerCase().includes(q) ||
        hubName.toLowerCase().includes(q)
      )
    })
  }, [lockers, hubsById, search])

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h2>Lockers &amp; Campus Hubs</h2>
          <p className="subtitle">Live locker inventory across campus buildings (SMAR-39)</p>
        </div>
        <div className="toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #number or hub..."
            aria-label="Search lockers"
          />
          <select
            aria-label="Filter by hub"
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
          >
            <option value="">All hubs</option>
            {hubs.map((h) => (
              <option key={h._id} value={h._id}>{h.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="OUT_OF_SERVICE">OUT_OF_SERVICE</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Refresh
          </button>
        </div>
      </div>

      <Toast message={notice} type="success" onClose={clearNotice} />
      {error && <Toast message={error} type="error" />}

      <LockerForm hubs={hubs} onCreate={createLocker} />

      {loading && <p className="info-msg">Loading campus lockers...</p>}
      {!loading && filteredLockers.length === 0 && (
        <p className="info-msg">No lockers match your filters.</p>
      )}

      <div className="lockers-grid">
        {filteredLockers.map((locker) => {
          const hub = hubsById[locker.hub_id]
          return (
            <LockerCard
              key={locker._id}
              locker={locker}
              hubName={hub?.name}
              hubHours={hub?.opening_hours}
              onToggleStatus={toggleLockerStatus}
              onDelete={deleteLocker}
            />
          )
        })}
      </div>
    </section>
  )
}
