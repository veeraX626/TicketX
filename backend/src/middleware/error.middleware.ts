import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, ErrorDetail } from '../utils/errors';

interface ErrorWithCode extends Error {
  code?: string;
  type?: string;
  status?: number;
}

function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details: ErrorDetail[] = [],
): void {
  res.status(statusCode).json({
    error: {
      code,
      message,
      details,
    },
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  sendErrorResponse(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
}

export function errorHandler(
  err: ErrorWithCode,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendErrorResponse(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));
    sendErrorResponse(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
    return;
  }

  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    sendErrorResponse(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
    return;
  }

  if (err.code === 'P2002') {
    sendErrorResponse(res, 409, 'CONFLICT', 'A record with this unique value already exists');
    return;
  }

  if (err.code === 'P2025') {
    sendErrorResponse(res, 404, 'NOT_FOUND', 'Requested record was not found');
    return;
  }

  if (err.code === 'P2003') {
    sendErrorResponse(res, 400, 'BAD_REQUEST', 'Invalid relational reference');
    return;
  }

  console.error('Unhandled error:', err.message);
  const message =
    process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error';
  sendErrorResponse(res, 500, 'INTERNAL_SERVER_ERROR', message);
}
