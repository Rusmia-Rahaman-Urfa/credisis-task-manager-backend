import mongoose from 'mongoose';

export interface ITokenBlacklist {
  jti: string;
  expiresAt: Date;
}

const tokenBlacklistSchema = new mongoose.Schema<ITokenBlacklist>({
  jti: { type: String, required: true, unique: true },
  // TTL index: Mongo deletes the document once the token would have expired anyway
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export default mongoose.model<ITokenBlacklist>(
  'TokenBlacklist',
  tokenBlacklistSchema
);
