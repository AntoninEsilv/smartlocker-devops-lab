import PropTypes from 'prop-types'

export default function StatCard ({ label, value, sublabel, accent = 'blue' }) {
  return (
    <div className={`stat-card stat-${accent}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {sublabel && <span className="stat-sublabel">{sublabel}</span>}
    </div>
  )
}

StatCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  sublabel: PropTypes.string,
  accent: PropTypes.oneOf(['blue', 'green', 'amber', 'indigo'])
}
