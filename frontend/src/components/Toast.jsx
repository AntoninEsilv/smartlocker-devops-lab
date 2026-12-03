import PropTypes from 'prop-types'

export default function Toast ({ message, type = 'success', onClose }) {
  if (!message) return null
  return (
    <div className={`toast toast-${type}`} role="status">
      <span>{message}</span>
      {onClose && (
        <button type="button" className="toast-close" onClick={onClose} aria-label="Dismiss notification">
          ×
        </button>
      )}
    </div>
  )
}

Toast.propTypes = {
  message: PropTypes.string,
  type: PropTypes.oneOf(['success', 'error']),
  onClose: PropTypes.func
}
