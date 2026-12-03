import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import TokenBlacklist from '../models/tokenBlacklist.schema';
import User, { type UserDocument } from '../models/user.schema';
import type { AuthTokenPayload } from '../types/express';
import ApiError from '../utils/ApiError';

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  phone_number?: string | null;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface PublicUser {
  id: Types.ObjectId;
  name: string;
  email: string;
  phone_number: string | null;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

const signToken = (
  userId: Types.ObjectId,
  secret: string,
  expiresIn: jwt.SignOptions['expiresIn']
): string =>
  jwt.sign({ id: userId }, secret, {
    expiresIn,
    jwtid: crypto.randomUUID(),
  });

const toPublicUser = (u: UserDocument): PublicUser => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone_number: u.phone_number,
});

const issueTokens = (user: UserDocument): AuthTokensResponse => ({
  accessToken: signToken(
    user._id,
    process.env.JWT_ACCESS_SECRET as string,
    (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as jwt.SignOptions['expiresIn']
  ),
  refreshToken: signToken(
    user._id,
    process.env.JWT_REFRESH_SECRET as string,
    (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn']
  ),
  user: toPublicUser(user),
});

export const register = async ({
  name,
  email,
  password,
  phone_number,
}: RegisterInput): Promise<AuthTokensResponse> => {
  // typeof check blocks NoSQL injection like {"email": {"$ne": ""}}
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !email.trim() ||
    typeof password !== 'string' ||
    !password.trim()
  ) {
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
    phone_number: phone_number ?? null,
  });
  return issueTokens(user);
};

export const login = async ({
  email,
  password,
}: LoginInput): Promise<AuthTokensResponse> => {
  if (
    typeof email !== 'string' ||
    !email ||
    typeof password !== 'string' ||
    !password
  ) {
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

export const logout = async (
  accessPayload: AuthTokenPayload,
  refreshToken?: unknown
): Promise<void> => {
  const entries = [
    { jti: accessPayload.jti, expiresAt: new Date(accessPayload.exp * 1000) },
  ];

  if (typeof refreshToken === 'string') {
    try {
      const r = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET as string
      ) as AuthTokenPayload;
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
