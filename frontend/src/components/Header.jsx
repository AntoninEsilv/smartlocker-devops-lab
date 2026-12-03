import PropTypes from 'prop-types'

export default function Header ({ title, subtitle, statusText, statusOk = true, actions }) {
  return (
    <header className="hero-header">
      <div className="hero-text">
        {statusText && (
          <span className={`status-pill ${statusOk ? 'pill-online' : 'pill-offline'}`}>
            <span className="status-dot" />
            {statusText}
          </span>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="hero-actions">{actions}</div>}
    </header>
  )
}

Header.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  statusText: PropTypes.string,
  statusOk: PropTypes.bool,
  actions: PropTypes.node
}
