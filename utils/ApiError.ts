export interface ErrorDetail {
  field?: string;
  message: string;
}

class ApiError extends Error {
  statusCode: number;
  data: null;
  success: boolean;
  errors: ErrorDetail[];
  isOperational: boolean;

  constructor(
    statusCode: number,
    message = 'Something went wrong',
    errors: ErrorDetail[] = [],
    stack = ''
  ) {
    super(message);
    this.statusCode = statusCode;
    this.data = null;
    this.message = message;
    this.success = false;
    this.errors = errors;
    this.isOperational = true;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export default ApiError;
