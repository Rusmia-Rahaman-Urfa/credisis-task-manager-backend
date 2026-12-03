# Credosis Task Manager Backend

A modern **Node.js (ES Modules)**, **Express 5**, and **MongoDB / Mongoose** REST API backend with structured error handling, standardized responses, security middleware, and strict linting/formatting conventions.

---

## Tech Stack

- **Runtime:** Node.js (ES Modules — `"type": "module"`)
- **Framework:** Express `^5.3.0`
- **Database & ODM:** MongoDB + Mongoose `^9.13.1`
- **Authentication & Security:** `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `dotenv`
- **Tooling:** `nodemon`, `eslint` (flat config), `prettier`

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

> **Note:** `config/env.js` loads `.env` and throws immediately on startup if `MONGODB_URL` is missing.

### 3. Run the Server

```bash
# Development (with hot-reload via nodemon)
npm run dev

# Production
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
│   ├── db.js                    # MongoDB connection & graceful disconnect helpers
│   └── env.js                   # Environment variable loading & startup validation
├── controllers/
│   ├── auth.controller.js       # Auth HTTP handlers (register, login, logout, me)
│   └── task.controller.js       # Task CRUD HTTP handlers
├── middlewares/
│   ├── auth.middleware.js       # JWT protect middleware & TokenBlacklist check
│   └── errorHandler.js          # notFoundHandler & global errorHandler
├── models/
│   ├── task.schema.js           # Task Mongoose schema & model
│   ├── tokenBlacklist.schema.js # Revoked JWT jti TTL blacklist schema
│   └── user.schema.js           # User Mongoose schema & model
├── routes/
│   ├── auth.routes.js           # /api/v1/auth router (with authLimiter)
│   └── task.routes.js           # /api/v1/tasks router
├── services/
│   ├── auth.service.js          # Auth business logic & JWT token issuance
│   └── task.service.js          # User-scoped Task CRUD queries
├── utils/
│   ├── ApiError.js              # Custom operational error class
│   ├── catchAsync.js            # Async wrapper that forwards errors to next()
│   └── sendResponse.js          # Standardized JSON success response helper
├── app.js                       # Express app, middleware pipeline, /api/v1 routes, error handlers
├── server.js                    # Entry point: DB connection, HTTP server, graceful shutdown
├── eslint.config.js          # ESLint 10 flat config (ESM + Prettier)
├── .prettierrc               # Prettier formatting rules
└── package.json
```

---

## File & Naming Conventions

Follow these conventions when adding new features or modules:

| Folder / Type   | Naming Pattern             | Example                        | Purpose                                          |
| --------------- | -------------------------- | ------------------------------ | ------------------------------------------------ |
| **Models**      | `<entity>.schema.js`       | `task.schema.js`               | Mongoose schema, indexes, and model export       |
| **Services**    | `<entity>.service.js`      | `task.service.js`              | Business logic, DB queries, throwing `ApiError`  |
| **Controllers** | `<entity>.controller.js`   | `task.controller.js`           | Parse `req`, call service, return `sendResponse` |
| **Routes**      | `<entity>.routes.js`       | `task.routes.js`               | Map HTTP endpoints & middlewares to controllers  |
| **Middlewares** | `<name>.js` (camelCase)    | `errorHandler.js`              | Express middleware functions                     |
| **Utils**       | `<name>.js` / `<Class>.js` | `catchAsync.js`, `ApiError.js` | Reusable helpers and classes                     |

### Module Syntax Rules

- **Always use ES Modules (`import` / `export`)** — CommonJS (`require` / `module.exports`) is not used.
- **Include `.js` file extensions** on all relative imports:

  ```js
  import Task from '../models/task.schema.js';
  import ApiError from '../utils/ApiError.js';
  ```

---

## Architecture & Request Flow

Every API endpoint follows a clean, layered pipeline:

```text
Request
  │
  ▼
app.js (helmet → cors → rateLimiter on /api → body/cookie parsers)
  │
  ▼
routes/<entity>.routes.js (/api/v1/<resource>)
  │
  ▼
controllers/<entity>.controller.js  ── wrapped with catchAsync()
  │
  ▼
services/<entity>.service.js        ── business logic & Mongoose queries; throws ApiError on failure
  │
  ├── Success ──▶ sendResponse(res, { statusCode, message, data, meta })
  │
  └── Error   ──▶ catchAsync forwards to next(err) ──▶ middlewares/errorHandler.js
```

### 1. Service Layer (`services/`)

Keep database queries and business rules inside `services/`. Throw `ApiError` when an operation cannot proceed (e.g., missing record, unauthorized action, invalid state):

```js
// services/task.service.js
import Task from '../models/task.schema.js';
import ApiError from '../utils/ApiError.js';

export const getTaskById = async (taskId, userId) => {
  const task = await Task.findOne({ _id: taskId, created_by: userId });

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  return task;
};
```

### 2. Controller Layer (`controllers/`) with `catchAsync`

Wrap every async controller with `catchAsync` from `utils/catchAsync.js` so you never need repetitive `try/catch` blocks. Any thrown error (including `ApiError` from a service) is automatically passed to Express `next(err)` and handled by the global `errorHandler`:

```js
// controllers/task.controller.js
import * as taskService from '../services/task.service.js';
import catchAsync from '../utils/catchAsync.js';
import sendResponse from '../utils/sendResponse.js';

export const getTask = catchAsync(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user.id);

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task fetched successfully',
    data: task,
  });
});
```

### 3. Route Layer (`routes/`) & Mounting in `app.js`

Define routes in `routes/<entity>.routes.js` and mount them in `app.js` under `/api/v1`:

```js
// routes/task.routes.js
import { Router } from 'express';
import { getTask } from '../controllers/task.controller.js';

const router = Router();

router.get('/:id', getTask);

export default router;
```

```js
// app.js
import taskRoutes from './routes/task.routes.js';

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

> **Error Handling:** `middlewares/errorHandler.js` already normalizes `JsonWebTokenError` and `TokenExpiredError` into `401` JSON responses.

---

## Standardized Responses

### Success Response (`utils/sendResponse.js`)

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

### Error Response (`middlewares/errorHandler.js`)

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

### `User` (`models/user.schema.js`)

| Field             | Type     | Notes                                  |
| ----------------- | -------- | -------------------------------------- |
| `_id`             | ObjectId | Auto-generated by MongoDB              |
| `name`            | String   | Required, trimmed, max 100 chars       |
| `email`           | String   | Required, unique, lowercase, trimmed   |
| `hashed_password` | String   | Required, `select: false`              |
| `phone_number`    | String   | Optional, trimmed                      |
| `createdAt`       | Date     | Managed by Mongoose `timestamps: true` |
| `updatedAt`       | Date     | Managed by Mongoose `timestamps: true` |

### `Task` (`models/task.schema.js`)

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

### `TokenBlacklist` (`models/tokenBlacklist.schema.js`)

| Field       | Type   | Notes                                               |
| ----------- | ------ | --------------------------------------------------- |
| `jti`       | String | Required, unique JWT ID of a logged-out token       |
| `expiresAt` | Date   | Required, TTL index (`expires: 0`) for auto-cleanup |

---

## Available Scripts

| Command                | Description                               |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Start server with `nodemon` (auto-reload) |
| `npm start`            | Start server with `node server.js`        |
| `npm run lint`         | Run ESLint across the project             |
| `npm run lint:fix`     | Auto-fix ESLint issues                    |
| `npm run format`       | Format all files with Prettier            |
| `npm run format:check` | Check formatting without modifying files  |
