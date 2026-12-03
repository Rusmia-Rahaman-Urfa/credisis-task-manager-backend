import type { Response } from 'express';

export interface SendResponseOptions<T = unknown, M = unknown> {
  statusCode?: number;
  success?: boolean;
  message?: string;
  data?: T | null;
  meta?: M | null;
}

const sendResponse = <T = unknown, M = unknown>(
  res: Response,
  {
    statusCode = 200,
    success = true,
    message = 'Success',
    data = null,
    meta = null,
  }: SendResponseOptions<T, M>
) => {
  const response = {
    statusCode,
    success,
    message,
    ...(data !== null && { data }),
    ...(meta !== null && { meta }),
  };

  return res.status(statusCode).json(response);
};

export default sendResponse;
