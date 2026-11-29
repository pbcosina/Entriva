export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function privateResponse(_req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, fields: error.fields });
  }
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON request.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  console.error('Entriva API request failed.');
  res.status(500).json({ message: 'Entriva could not complete the request. Try again in a moment.' });
}
