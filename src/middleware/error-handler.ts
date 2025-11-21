import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/http-error';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message, details: err.details });
    return;
  }

  // Log error without exposing sensitive data
  const errorMessage = err instanceof Error ? err.message : String(err);
  console.error('Unexpected error:', errorMessage);
  res.status(500).json({ message: 'Internal server error' });
};
