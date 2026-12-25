# CampusCare AI

> An AI-assisted campus complaint and issue-management system for students,
> faculty, staff, and administrators.

Repository: [LinaKolte/campus-care](https://github.com/LinaKolte/campus-care)

## 1. Project name and description

**CampusCare AI** is a MERN-style campus service portal that helps users report
maintenance and facility problems, track complaint status, receive updates,
and communicate feedback after resolution.

The application supports role-based workflows:

- **Student / Faculty:** register, submit complaints, add attachments, track
  progress, view notifications, give feedback, reopen resolved complaints,
  and use the campus assistant.
- **Staff:** receive assigned work and update complaints assigned to them.
- **Administrator:** manage accounts and complaint assignments, update status,
  review analytics, and oversee the complete complaint lifecycle.

Complaint submission does not depend on the AI service. Gemini is optional and
is used for complaint analysis and conversational assistance; rule-based
fallback behavior keeps core workflows available when AI configuration or
network access is unavailable.

## 2. Features and functionality

- Role-based authentication for students, faculty, staff, and administrators
- Registration for students and faculty, with admin-created staff accounts
- Complaint submission with category, place, department, priority, description,
  and up to five attachments
- Ticket IDs in the `CC-<number>` format
- Complaint lifecycle:
  `Submitted -> Assigned -> In Progress -> Resolved -> Closed`
- Rejection and reopening of eligible resolved complaints
- Complaint assignment and department routing
- Optional AI classification of category, department, priority, and summary
- Duplicate-complaint similarity detection
- Authenticated campus assistant with saved conversation history
- In-app notifications for complaint activity
- User account activation/deactivation and role/department management
- Complaint filtering, status history, feedback, and analytics
- Authenticated real-time updates through Socket.IO
- Secure file uploads and attachment downloads

## 3. Technologies used

### Frontend

- React 18
- React Router
- Vite
- Recharts
- Lucide React
- Socket.IO Client

### Backend

- Node.js
- Express
- MongoDB and Mongoose
- JWT authentication
- bcrypt password hashing
- Zod validation
- Multer file uploads
- Socket.IO
- Helmet and CORS
- Express Rate Limit

### AI

- Google Gemini
- LangChain
- LangGraph

## 4. Application architecture

```text
Browser
  |
  | React UI
  v
Vite / React client
  |
  | REST API (/api) and authenticated Socket.IO
  v
Express / Node.js server
  |
  +--> Mongoose --> MongoDB
  |
  +--> Multer --> server/uploads
  |
  +--> LangGraph / LangChain --> Gemini (optional)
```

### Directory structure

```text
campus-care/
|-- client/
|   |-- src/
|   |   |-- App.jsx
|   |   |-- api.js
|   |   |-- main.jsx
|   |   `-- style.css
|   `-- package.json
`-- server/
    |-- src/
    |   |-- controllers/
    |   |-- routes/
    |   |-- middleware/
    |   |-- services/
    |   |-- validators/
    |   |-- config/
    |   |-- models.js
    |   `-- app.js
    |-- uploads/
    `-- package.json
```

## 5. Setup and installation instructions

### Requirements

- Node.js 20.19 or newer
- npm
- MongoDB Community Server or MongoDB Atlas
- A Gemini API key only if AI features are required

### 1. Clone the repository

```powershell
git clone https://github.com/LinaKolte/campus-care.git
cd campus-care
```

### 2. Configure the backend

```powershell
cd server
copy .env.example .env
npm install
```

Edit `server/.env`:

| Variable | Purpose | Local example |
|---|---|---|
| `PORT` | Backend port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/campuscare` |
| `JWT_SECRET` | Secret used to sign login tokens | A strong, randomly generated value |
| `GEMINI_API_KEY` | Optional Gemini API key | Your Gemini API key |
| `GEMINI_MODEL` | Gemini model name | `gemini-flash-latest` |
| `ADMIN_EMAIL` | Initial administrator login | `admin@campus.local` |
| `ADMIN_PASSWORD` | Initial/seed administrator password | A strong password |
| `CLIENT_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |

Keep real secrets in `.env`. Never commit `.env`, API keys, or passwords.

### 3. Configure the frontend

```powershell
cd ..\client
copy .env.example .env
npm install
```

For local development, `VITE_API_URL` can be left empty in `.env` so Vite uses
its `/api` proxy. For a separate deployment, set:

```text
VITE_API_URL=https://your-backend.example.com
```

Set `CLIENT_ORIGIN` on the backend to the exact frontend origin, or use a
comma-separated origin allowlist.

## 6. Instructions to run the application

Open two terminals.

### Terminal 1: backend

```powershell
cd server
npm run seed
npm run dev
```

The backend is available at `http://localhost:5000`. Its health endpoint is:
`http://localhost:5000/api/health`.

`npm run seed` creates the configured administrator and demo accounts. It
updates demo passwords to `ADMIN_PASSWORD` and inserts sample complaints only
when they do not already exist.

### Terminal 2: frontend

```powershell
cd client
npm run dev
```

Open `http://localhost:5173`.

### Demo workflow

1. Register as a Student or Faculty member.
2. Submit a complaint and optionally attach files.
3. Open its ticket to view status and timeline updates.
4. Sign in through the separate Administrator entry.
5. Assign the complaint and move it through the status workflow.
6. Return as the submitter to view notifications and submit feedback.

### Production-style checks

```powershell
cd server
npm test

cd ..\client
npm run build
```

The server also supports a normal production start:

```powershell
cd server
npm start
```

## 7. Screenshots or a short demonstration

The application can be demonstrated with the following screenshots or GIF:

<!--
Add project screenshots after running the application:
![Landing page](./docs/screenshots/landing.png)
![Student dashboard](./docs/screenshots/student-dashboard.png)
![Complaint submission](./docs/screenshots/complaint-form.png)
![Administrator analytics](./docs/screenshots/admin-analytics.png)
-->

> Screenshots have not been added to this repository yet. A short demo can be
> recorded by following the demo workflow in section 6.

## 8. AI development experience

I used **Code0** as an AI-assisted development companion in VS Code. It was most
valuable during feature brainstorming, implementation planning, debugging,
test-oriented reasoning, and documentation. AI suggestions were treated as
drafts, not as verified changes. I checked the implementation, ran the backend
tests, and built the frontend before accepting work.

Code0 helped accelerate development, but the final project decisions and
repository verification remained under direct developer control. Where a
Code0-generated command or suggestion was not aligned with the local project
structure, I corrected the issue and verified the result locally.

## 9. Specific Code0-assisted development tasks

1. **Feature planning:** Used Code0 to brainstorm the complaint lifecycle,
   role-specific permissions, notifications, feedback, analytics, and
   administrator workflows.
2. **Architecture and implementation guidance:** Used Code0 to organize the
   React/Vite frontend, Express API, MongoDB models, authentication middleware,
   and role-based routes.
3. **Gemini integration:** Used Code0 to plan complaint classification,
   duplicate detection, timeout handling, prompt isolation, and rule-based
   fallback behavior when Gemini is unavailable.
4. **Bug investigation and verification:** Used Code0 to reason about
   validation, status transitions, file upload cleanup, CORS configuration,
   real-time updates, and test failures.
5. **README and setup documentation:** Used Code0 to structure setup,
   environment configuration, run commands, architecture, and demonstration
   instructions for this repository.

## Tests

The backend test suite covers role validation, complaint status transitions,
upload validation and cleanup, origin policy, error handling, and AI fallback
behavior.

```powershell
cd server
npm test
```

For final manual verification, test:

- Student/faculty registration and login
- Administrator login
- Complaint creation and attachment upload
- Assignment and status changes
- Notifications and real-time updates
- Feedback, reopening, and rejection flows
- Staff account management
- Gemini and non-Gemini modes

## Limitations

- Uploaded files are stored in `server/uploads`; cloud object storage is not
  configured.
- Gemini features require a valid API key and network access.
- The repository does not include a hosted production deployment.
- MongoDB and application services must be running for the full application to
  work.
