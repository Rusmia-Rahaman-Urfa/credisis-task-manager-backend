import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/user.schema.js';
import TokenBlacklist from '../models/tokenBlacklist.schema.js';
import ApiError from '../utils/ApiError.js';

const signToken = (userId, secret, expiresIn) =>
  jwt.sign({ id: userId }, secret, { expiresIn, jwtid: crypto.randomUUID() });

const toPublicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone_number: u.phone_number,
});

const issueTokens = (user) => ({
  accessToken: signToken(
    user._id,
    process.env.JWT_ACCESS_SECRET,
    process.env.JWT_ACCESS_EXPIRES_IN || '15m'
  ),
  refreshToken: signToken(
    user._id,
    process.env.JWT_REFRESH_SECRET,
    process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  ),
  user: toPublicUser(user),
});

export const register = async ({ name, email, password, phone_number }) => {
  // typeof check blocks NoSQL injection like {"email": {"$ne": ""}}
  if ([name, email, password].some((v) => typeof v !== 'string' || !v.trim())) {
    throw new ApiError(400, 'name, email and password are required');
  }
  if (password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const emailExists = await User.exists({ email: normalizedEmail });
  if (emailExists) {
    throw new ApiError(409, 'Email already registered');
  }

  const hashed_password = await bcrypt.hash(password, 12);
  // fields are picked explicitly, so a client can never set hashed_password or _id
  const user = await User.create({
    name,
    email: normalizedEmail,
    hashed_password,
    phone_number,
  });
  return issueTokens(user);
};

export const login = async ({ email, password }) => {
  if ([email, password].some((v) => typeof v !== 'string' || !v)) {
    throw new ApiError(400, 'email and password are required');
  }

  // hashed_password is select:false in the schema, so we opt in here
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
    '+hashed_password'
  );
  const ok = user && (await bcrypt.compare(password, user.hashed_password));
  if (!ok) {
    throw new ApiError(401, 'Invalid email or password');
  }
  return issueTokens(user);
};

export const logout = async (accessPayload, refreshToken) => {
  const entries = [
    { jti: accessPayload.jti, expiresAt: new Date(accessPayload.exp * 1000) },
  ];

  if (typeof refreshToken === 'string') {
    try {
      const r = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      entries.push({ jti: r.jti, expiresAt: new Date(r.exp * 1000) });
    } catch {
      // expired or invalid refresh token: nothing left to revoke, logout still succeeds
    }
  }

  // upsert makes logout idempotent (no duplicate-key error on repeat)
  await TokenBlacklist.bulkWrite(
    entries.map((e) => ({
      updateOne: {
        filter: { jti: e.jti },
        update: { $setOnInsert: { expiresAt: e.expiresAt } },
        upsert: true,
      },
    }))
  );
};
