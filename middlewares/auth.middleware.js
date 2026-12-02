import jwt from 'jsonwebtoken';
import User from '../models/user.schema.js';
import TokenBlacklist from '../models/tokenBlacklist.schema.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';

export const protect = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authenticated');
  }

  const payload = jwt.verify(
    header.split(' ')[1],
    process.env.JWT_ACCESS_SECRET
  );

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
