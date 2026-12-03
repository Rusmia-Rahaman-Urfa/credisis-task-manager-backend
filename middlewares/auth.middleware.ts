import jwt from 'jsonwebtoken';
import TokenBlacklist from '../models/tokenBlacklist.schema';
import User from '../models/user.schema';
import type { AuthTokenPayload } from '../types/express';
import ApiError from '../utils/ApiError';
import catchAsync from '../utils/catchAsync';

export const protect = catchAsync(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authenticated');
  }

  const payload = jwt.verify(
    header.split(' ')[1],
    process.env.JWT_ACCESS_SECRET as string
  ) as AuthTokenPayload;

  const isRevoked = await TokenBlacklist.exists({ jti: payload.jti });
  if (isRevoked) {
    throw new ApiError(401, 'Token has been logged out');
  }

  const user = await User.findById(payload.id);
  if (!user) {
    throw new ApiError(401, 'User no longer exists');
  }

  req.user = user;
  req.auth = payload;
  next();
});
