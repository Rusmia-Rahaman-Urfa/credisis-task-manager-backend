import type { NextFunction, Request, Response } from 'express';
import env from '../config/env';
import ApiError, { type ErrorDetail } from '../utils/ApiError';

interface MongooseLikeError extends Error {
  statusCode?: number;
  errors?: ErrorDetail[] | Record<string, { path: string; message: string }>;
  path?: string;
  value?: unknown;
  code?: number;
  keyValue?: Record<string, unknown>;
}

export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  next(new ApiError(404, `Route not found: ${req.originalUrl}`));
};

export const errorHandler = (
  err: MongooseLikeError,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors: ErrorDetail[] = Array.isArray(err.errors) ? err.errors : [];

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${String(err.value)}`;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    message =
      fields.length > 0
        ? `Duplicate value for field(s): ${fields.join(', ')}`
        : 'Duplicate field value';
  }

  // Mongoose validation error
  if (
    err.name === 'ValidationError' &&
    err.errors &&
    !Array.isArray(err.errors)
  ) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  const response = {
    success: false,
    message,
    ...(errors.length > 0 && { errors }),
    ...(env.NODE_ENV === 'development' && { stack: err.stack }),
  };

  return res.status(statusCode).json(response);
};
