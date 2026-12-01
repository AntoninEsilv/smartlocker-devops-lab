/**
 * Small helpers to raise and send HTTP errors with the API's usual shape: { error: '...' }.
 */

// Create an Error that carries an HTTP status (used by controllers and Mongoose middleware)
export function httpError (status, message) {
  const err = new Error(message)
  err.status = status
  return err
}

// Send a 4xx error as { error }, let the global error handler deal with anything else
export function sendError (err, res, next) {
  if (err?.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message })
  }
  return next(err)
}
