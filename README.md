# Credosis Task Manager Backend

A modern **TypeScript**, **Node.js (ES Modules)**, **Express 5**, and **MongoDB / Mongoose** REST API backend with structured error handling, standardized responses, security middleware, and strict linting/formatting conventions.

---

## Tech Stack

- **Language & Runtime:** TypeScript `^5` + Node.js (ES Modules — `"type": "module"`)
- **Framework:** Express `^5.3.0`
- **Database & ODM:** MongoDB + Mongoose `^9.13.1`
- **Authentication & Security:** `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `dotenv`
- **Tooling:** `tsx` (dev watch), `tsup` (ESM bundler), `eslint` (`typescript-eslint` + flat config), `prettier`

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```env
NODE_ENV=development
PORT=5000
MONGODB_URL=mongodb+srv://<username>:<password>@<cluster>/<database>
CORS_ORIGIN=http://localhost:3000
JWT_ACCESS_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

| Variable                 | Required | Default       | Description                                            |
| ------------------------ | -------- | ------------- | ------------------------------------------------------ |
| `MONGODB_URL`            | **Yes**  | —             | MongoDB connection string (validated at startup)       |
| `JWT_ACCESS_SECRET`      | **Yes**  | —             | Secret used to sign and verify JWT access tokens       |
| `JWT_REFRESH_SECRET`     | **Yes**  | —             | Secret used to sign and verify JWT refresh tokens      |
| `JWT_ACCESS_EXPIRES_IN`  | No       | `15m`         | Access token expiration duration                       |
| `JWT_REFRESH_EXPIRES_IN` | No       | `7d`          | Refresh token expiration duration                      |
| `PORT`                   | No       | `5000`        | Port the HTTP server listens on                        |
| `NODE_ENV`               | No       | `development` | `development` includes error `stack` in JSON responses |
| `CORS_ORIGIN`            | No       | `*`           | Allowed origin(s) for CORS with `credentials: true`    |

> **Note:** `config/env.ts` loads `.env` and throws immediately on startup if `MONGODB_URL` is missing.

### 3. Run the Server

```bash
# Development (with hot-reload via tsx)
npm run dev

# Build for production (bundles server.ts -> dist/server.js via tsup)
npm run build

# Production (runs compiled dist/server.js)
npm start
```

Verify the server is running:

```http
GET /api/v1/health
```

---

## Codebase Navigation

```text
credisis-task-manager-backend/
├── config/
│   ├── db.ts                    # MongoDB connection & graceful disconnect helpers
│   └── env.ts                   # Environment variable loading & startup validation
├── controllers/
│   ├── auth.controller.ts       # Auth HTTP handlers (register, login, logout, me)
│   └── task.controller.ts       # Task CRUD HTTP handlers
├── middlewares/
│   ├── auth.middleware.ts       # JWT protect middleware & TokenBlacklist check
│   └── errorHandler.ts          # notFoundHandler & global errorHandler
├── models/
│   ├── task.schema.ts           # Task Mongoose schema, TS types & model
│   ├── tokenBlacklist.schema.ts # Revoked JWT jti TTL blacklist schema
│   └── user.schema.ts           # User Mongoose schema, TS types & model
├── routes/
│   ├── auth.routes.ts           # /api/v1/auth router (with authLimiter)
│   └── task.routes.ts           # /api/v1/tasks router (protected)
├── services/
│   ├── auth.service.ts          # Auth business logic & JWT token issuance
│   └── task.service.ts          # User-scoped Task CRUD queries
├── types/
│   └── express.d.ts             # Express Request augmentation (req.user, req.auth)
├── utils/
│   ├── ApiError.ts              # Custom operational error class
│   ├── catchAsync.ts            # Async wrapper that forwards errors to next()
│   └── sendResponse.ts          # Standardized JSON success response helper
├── app.ts                       # Express app, middleware pipeline, /api/v1 routes, error handlers
├── server.ts                    # Entry point: DB connection, HTTP server, graceful shutdown
├── tsconfig.json                # TypeScript compiler configuration (noEmit for typechecking)
├── tsup.config.ts               # tsup production ESM bundler configuration
├── eslint.config.js             # ESLint 10 flat config (TypeScript + Prettier)
├── .prettierrc                  # Prettier formatting rules
└── package.json
```

---

## File & Naming Conventions

Follow these conventions when adding new features or modules:

| Folder / Type   | Naming Pattern             | Example                        | Purpose                                          |
| --------------- | -------------------------- | ------------------------------ | ------------------------------------------------ |
| **Models**      | `<entity>.schema.ts`       | `task.schema.ts`               | Mongoose schema, TS interfaces, and model export |
| **Services**    | `<entity>.service.ts`      | `task.service.ts`              | Business logic, DB queries, throwing `ApiError`  |
| **Controllers** | `<entity>.controller.ts`   | `task.controller.ts`           | Parse `req`, call service, return `sendResponse` |
| **Routes**      | `<entity>.routes.ts`       | `task.routes.ts`               | Map HTTP endpoints & middlewares to controllers  |
| **Middlewares** | `<name>.ts` (camelCase)    | `errorHandler.ts`              | Express middleware functions                     |
| **Utils**       | `<name>.ts` / `<Class>.ts` | `catchAsync.ts`, `ApiError.ts` | Reusable helpers and classes                     |
| **Types**       | `<name>.d.ts`              | `express.d.ts`                 | Module augmentations and shared ambient types    |

### Module Syntax Rules

- **Always use ES Modules (`import` / `export`)** — CommonJS (`require` / `module.exports`) is not used.
- With `moduleResolution: "Bundler"` (`tsconfig.json` + `tsup`), use clean extensionless relative imports in `.ts` files:

  ```ts
  import Task from '../models/task.schema';
  import ApiError from '../utils/ApiError';
  ```

---

## Architecture & Request Flow

Every API endpoint follows a clean, layered pipeline:

```text
Request
  │
  ▼
app.ts (helmet → cors → rateLimiter on /api → body/cookie parsers)
  │
  ▼
routes/<entity>.routes.ts (/api/v1/<resource>)
  │
  ▼
controllers/<entity>.controller.ts  ── wrapped with catchAsync()
  │
  ▼
services/<entity>.service.ts        ── business logic & Mongoose queries; throws ApiError on failure
  │
  ├── Success ──▶ sendResponse(res, { statusCode, message, data, meta })
  │
  └── Error   ──▶ catchAsync forwards to next(err) ──▶ middlewares/errorHandler.ts
```

### 1. Service Layer (`services/`)

Keep database queries and business rules inside `services/`. Throw `ApiError` when an operation cannot proceed (e.g., missing record, unauthorized action, invalid state):

```ts
// services/task.service.ts
import type { Types } from 'mongoose';
import Task, { type TaskDocument } from '../models/task.schema';
import ApiError from '../utils/ApiError';

export const getTaskById = async (
  taskId: string,
  userId: Types.ObjectId
): Promise<TaskDocument> => {
  const task = await Task.findOne({ _id: taskId, created_by: userId });

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  return task;
};
```

### 2. Controller Layer (`controllers/`) with `catchAsync`

Wrap every async controller with `catchAsync` from `utils/catchAsync.ts` so you never need repetitive `try/catch` blocks. Any thrown error (including `ApiError` from a service) is automatically passed to Express `next(err)` and handled by the global `errorHandler`:

```ts
// controllers/task.controller.ts
import * as taskService from '../services/task.service';
import catchAsync from '../utils/catchAsync';
import sendResponse from '../utils/sendResponse';

export const getTaskById = catchAsync(async (req, res) => {
  const task = await taskService.getTaskById(
    String(req.params.id),
    req.user!._id
  );

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task fetched successfully',
    data: task,
  });
});
```

### 3. Route Layer (`routes/`) & Mounting in `app.ts`

Define routes in `routes/<entity>.routes.ts` and mount them in `app.ts` under `/api/v1`:

```ts
// routes/task.routes.ts
import { Router } from 'express';
import { getTaskById } from '../controllers/task.controller';
import { protect } from '../middlewares/auth.middleware';

const router = Router();
router.use(protect);
router.get('/:id', getTaskById);

export default router;
```

```ts
// app.ts
import taskRoutes from './routes/task.routes';

app.use('/api/v1/tasks', taskRoutes);
```

---

## API Endpoints

### Health

| Method | Path             | Auth | Description            |
| ------ | ---------------- | ---- | ---------------------- |
| `GET`  | `/api/v1/health` | No   | Check API availability |

### Auth (`/api/v1/auth`)

| Method | Path                    | Auth | Description                                       |
| ------ | ----------------------- | ---- | ------------------------------------------------- |
| `POST` | `/api/v1/auth/register` | No   | Register a new user (rate-limited: 10 req / 15m)  |
| `POST` | `/api/v1/auth/login`    | No   | Login and receive tokens (rate-limited: 10 / 15m) |
| `POST` | `/api/v1/auth/logout`   | Yes  | Revoke current access token `jti` via blacklist   |
| `GET`  | `/api/v1/auth/me`       | Yes  | Get the currently authenticated user              |

### Tasks (`/api/v1/tasks`)

| Method   | Path                | Auth | Description                                                             |
| -------- | ------------------- | ---- | ----------------------------------------------------------------------- |
| `POST`   | `/api/v1/tasks`     | Yes  | Create a task (`title`, `description`, `state`, `priority`, `due_date`) |
| `GET`    | `/api/v1/tasks`     | Yes  | List current user's tasks (optional `?state=` & `?priority=` filters)   |
| `GET`    | `/api/v1/tasks/:id` | Yes  | Get a single task owned by the current user                             |
| `PATCH`  | `/api/v1/tasks/:id` | Yes  | Update allowed fields on a task owned by the current user               |
| `DELETE` | `/api/v1/tasks/:id` | Yes  | Delete a task owned by the current user                                 |

---

## Authentication (Access & Refresh Tokens)

Authentication uses a **dual-token JWT strategy** with short-lived **Access Tokens** and long-lived **Refresh Tokens**:

| Token             | Lifetime (Typical) | Transport / Storage                                                  | Purpose                                                |
| ----------------- | ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------ |
| **Access Token**  | Short (e.g. `15m`) | `Authorization: Bearer <token>` header or `httpOnly` cookie          | Authorizes requests to protected `/api/v1/*` routes    |
| **Refresh Token** | Long (e.g. `7d`)   | `httpOnly`, `Secure`, `SameSite` cookie (parsed via `cookie-parser`) | Issues a new Access Token when the current one expires |

### Auth Flow

1. **Login / Register:** Server verifies credentials, signs both an **Access Token** and a **Refresh Token** (using separate secrets), and sets the Refresh Token in an `httpOnly` cookie.
2. **Protected Requests:** Client sends the Access Token (via `Authorization: Bearer <token>` or cookie). An auth middleware verifies it and attaches `req.user`.
3. **Token Refresh:** When the Access Token expires (`TokenExpiredError` → `401`), the client calls the refresh endpoint; the server validates the Refresh Token from `req.cookies` and issues a fresh Access Token (and rotates the Refresh Token if configured).
4. **Logout:** Server clears the token cookies and/or invalidates the stored refresh token.

> **Error Handling:** `middlewares/errorHandler.ts` already normalizes `JsonWebTokenError` and `TokenExpiredError` into `401` JSON responses.

---

## Standardized Responses

### Success Response (`utils/sendResponse.ts`)

All successful endpoints should use `sendResponse(res, options)`:

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Task fetched successfully",
  "data": { ... },
  "meta": { ... }
}
```

- `data` and `meta` are omitted automatically when `null`.

### Error Response (`middlewares/errorHandler.ts`)

All unhandled routes (`notFoundHandler`) and thrown/rejected errors (`errorHandler`) return a consistent JSON shape:

```json
{
  "success": false,
  "message": "Task not found",
  "errors": [],
  "stack": "Error: Task not found\n    at ..."
}
```

- `errors` is included only when non-empty (e.g., Mongoose `ValidationError` field details).
- `stack` is included **only** when `NODE_ENV === 'development'`.
- `errorHandler` automatically normalizes:
  - Mongoose `CastError` → `400`
  - Mongoose duplicate key (`11000`) → `409`
  - Mongoose `ValidationError` → `400` with field-level `errors`
  - JWT `JsonWebTokenError` / `TokenExpiredError` → `401`

---

## Database Schemas

### `User` (`models/user.schema.ts`)

| Field             | Type     | Notes                                  |
| ----------------- | -------- | -------------------------------------- |
| `_id`             | ObjectId | Auto-generated by MongoDB              |
| `name`            | String   | Required, trimmed, max 100 chars       |
| `email`           | String   | Required, unique, lowercase, trimmed   |
| `hashed_password` | String   | Required, `select: false`              |
| `phone_number`    | String   | Optional, trimmed                      |
| `createdAt`       | Date     | Managed by Mongoose `timestamps: true` |
| `updatedAt`       | Date     | Managed by Mongoose `timestamps: true` |

### `Task` (`models/task.schema.ts`)

| Field         | Type     | Notes                                                            |
| ------------- | -------- | ---------------------------------------------------------------- |
| `_id`         | ObjectId | Auto-generated by MongoDB                                        |
| `title`       | String   | Required, trimmed, max 200 chars                                 |
| `description` | String   | Optional, trimmed, defaults to `""`                              |
| `state`       | String   | Enum: `pending`, `in_progress`, `completed` (default: `pending`) |
| `priority`    | String   | Enum: `low`, `medium`, `high` (default: `medium`)                |
| `created_by`  | ObjectId | Required, ref `'User'`, indexed                                  |
| `due_date`    | Date     | Optional, defaults to `null`                                     |
| `createdAt`   | Date     | Managed by Mongoose `timestamps: true`                           |
| `updatedAt`   | Date     | Managed by Mongoose `timestamps: true`                           |

### `TokenBlacklist` (`models/tokenBlacklist.schema.ts`)

| Field       | Type   | Notes                                               |
| ----------- | ------ | --------------------------------------------------- |
| `jti`       | String | Required, unique JWT ID of a logged-out token       |
| `expiresAt` | Date   | Required, TTL index (`expires: 0`) for auto-cleanup |

---

## Available Scripts

| Command                | Description                                         |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Start dev server with `tsx watch server.ts`         |
| `npm run build`        | Bundle `server.ts` into `dist/server.js` via `tsup` |
| `npm start`            | Run production bundle (`node dist/server.js`)       |
| `npm run typecheck`    | Run TypeScript typechecking (`tsc --noEmit`)        |
| `npm run lint`         | Run ESLint across the project                       |
| `npm run lint:fix`     | Auto-fix ESLint issues                              |
| `npm run format`       | Format all files with Prettier                      |
| `npm run format:check` | Check formatting without modifying files            |
