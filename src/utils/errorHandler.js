/**
 * Centralized Express error handler.
 * Ensures consistent JSON error shape across the API.
 * Mongoose errors that come from bad client input are answered with 400, not 500.
 */
const CLIENT_ERRORS = ['CastError', 'ValidationError']

export function errorHandler (err, _req, res, _next) {
  const status = err?.status ?? (CLIENT_ERRORS.includes(err?.name) ? 400 : 500)
  const message = err?.message ?? 'Internal Server Error'
  res.status(status).json({ error: true, message })
}
