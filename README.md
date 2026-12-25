# CampusCare

CampusCare is a college complaint and issue-tracking portal. Students and
faculty can report campus problems, follow their progress, and receive updates.
College administrators manage assignments, status changes, accounts, and
service-level analytics.

## Features

- Student and Faculty registration and sign-in; Admin has a separate sign-in.
  Staff accounts are managed by Admin and are not publicly registered.
- Complaint submission with validation, optional attachments, ticket IDs, and
  a saved status timeline.
- Admin assignment and status workflow: Submitted, Assigned, In Progress,
  Resolved, and Closed. Submitters can cancel a new complaint or reopen a
  resolved one.
- In-app notifications for status updates and post-resolution feedback.
- Admin user management and complaint analytics.
- Authenticated campus assistant with per-user saved conversation history.

Complaint submissions are stored directly; they do not depend on an AI
analysis step. The optional assistant can use Gemini when configured.

## Technology

- MongoDB with Mongoose
- Node.js and Express
- React 18, React Router, and Vite
- Socket.IO for authenticated live updates
- JWT authentication, bcrypt password hashing, Zod validation, Multer uploads,
  Helmet, CORS, and Express rate limiting
- Optional Gemini integration for the campus assistant

## Architecture

```text
React/Vite client
    | REST API (/api) + authenticated Socket.IO
    v
Express/Node server
    | Mongoose
    v
MongoDB
```

The client is in `client/`. The Express application, API routes, controllers,
validation, and services are in `server/src/`. Mongoose schemas are in
`server/src/models.js`. Uploaded files are stored under `server/uploads` on
the server filesystem; MongoDB stores their paths. In development, Vite proxies
API and upload requests to the server.

## Requirements

- Node.js 20.19 or newer
- MongoDB running locally or a MongoDB Atlas connection string

## Setup and run

In `server/`, copy `.env.example` to `.env`. Configure `MONGO_URI`, a strong
`JWT_SECRET`, and the administrator email/password (`ADMIN_EMAIL` and
`ADMIN_PASSWORD`). `GEMINI_API_KEY` is optional. Set `CLIENT_ORIGIN` to the
frontend origin; the default is `http://localhost:5173`.

Environment files contain local credentials and are excluded by `.gitignore`.
The checked-in `.env.example` files contain placeholders; never put real
credentials in source files or commit a `.env` file.

Start the backend in one terminal:

```powershell
cd server
npm install
npm run seed
npm run dev
```

Start the frontend in another terminal:

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. The seed command sets demo account passwords to
the configured `ADMIN_PASSWORD`; running it again resets those demo passwords.
Sample complaints are inserted only if they do not already exist.

For separate frontend/backend deployments, set `VITE_API_URL` in the client
environment to the backend origin and set `CLIENT_ORIGIN` in the server
environment to the frontend origin. In production, configure `CLIENT_ORIGIN`
with the exact frontend origin (or a comma-separated allowlist).

## Short demo walkthrough

1. Register or sign in as a Student or Faculty member.
2. Submit a campus complaint and, optionally, attach a file; confirm its ticket
   appears in the submitter's complaint list and history.
3. Sign in through the separate Administrator entry, assign the complaint, and
   advance its status.
4. Return to the submitter view to see the timeline and notification; after
   resolution, submit feedback or reopen the issue if it persists.

The app runs locally using the setup above; no public hosted demo is configured.

## Tests and build

Run the backend test suite:

```powershell
cd server
npm test
```

Build the frontend:

```powershell
cd client
npm run build
```

The backend tests cover role validation, complaint transitions, upload
validation/cleanup, origin policy, error handling, and AI-workflow fallback
behavior. Manually verify the main role, complaint, status, notification,
feedback, and admin workflows against a non-production database.

## Code0 development experience

The Code0 (CodeZero VS Code extension) activity was used for feature planning
and local validation planning. Its repository graph was not connected to this
checkout, so it did not index or edit project source. Code0 output was treated
as suggestions and independently checked against the local code and tests.

1. **Feature planning:** Code0 proposed status notifications, post-resolution
   feedback, admin analytics, and overdue escalation as candidate improvements.
   The portal includes notifications, feedback, and analytics; overdue
   escalation is not implemented.
2. **Local startup/debugging:** Code0's start-and-verify task attempted an npm
   command from its scratch directory and failed to find `package.json`.
   Independently running commands from `server/` and `client/` resolved the
   working-directory issue; the backend tests and production build passed.
3. **Repository context check:** Code0 reported that no repository was
   connected to its graph. The local checkout and tests were verified directly
   instead; source files and credentials were not uploaded to its index.

No Code0-generated source changes were merged. The application behavior and
test results listed here were checked locally.

## Limitations

- Uploads are stored on the server filesystem; cloud object storage and
  automated backups are not configured.
- The campus assistant's Gemini-backed responses require a valid API key.
  Complaint submission and tracking work without it.
- The project has no hosted production deployment or public demo environment.
