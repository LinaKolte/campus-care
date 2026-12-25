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

## Feedback on Code0 (VS Code Extension)

Code0 provided a useful experience during CampusCare development, particularly
for feature brainstorming, development planning, and identifying potential
improvements.

1. **Feature planning:** Code0 suggested status notifications, post-resolution
   feedback, admin analytics, and overdue escalation. These ideas helped
   identify opportunities to improve CampusCare. Notifications, feedback, and
   analytics are implemented; overdue escalation remains a future enhancement.
2. **Development assistance:** I explored Code0's start-and-verify
   functionality. Its initial command encountered a working-directory issue;
   I independently resolved it by running the commands from the correct
   `server/` and `client/` directories.
3. **Repository integration:** The repository graph was not connected to this
   local checkout, limiting direct source-code analysis. I continued validating
   the project independently with local tests and production builds.
4. **Reliability and verification:** I treated AI-generated suggestions as
   recommendations rather than verified changes. I independently checked
   application behavior, backend tests, and the production build. No
   AI-generated source changes were merged without verification.

**Overall experience:** Code0 was helpful as a development-planning and
brainstorming assistant. Its feature suggestions provided useful direction for
improving the project. Better repository integration and smoother startup
verification would make the extension even more effective. I see good
potential in Code0 as a supporting tool for developers.

## Limitations

- Uploads are stored on the server filesystem; cloud object storage and
  automated backups are not configured.
- The campus assistant's Gemini-backed responses require a valid API key.
  Complaint submission and tracking work without it.
- The project has no hosted production deployment or public demo environment.
