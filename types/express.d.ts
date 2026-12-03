import type { JwtPayload } from 'jsonwebtoken';
import type { UserDocument } from '../models/user.schema';

export interface AuthTokenPayload extends JwtPayload {
  id: string;
  jti: string;
  exp: number;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserDocument;
    auth?: AuthTokenPayload;
  }
}
