import PropTypes from 'prop-types'

export default function Header ({ title, subtitle }) {
  return (
    <header className="app-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
    </header>
  )
}

Header.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string
}
