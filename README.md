# CourseMgmt — Course Management Portal

A full-stack web application for managing course records with user authentication.

## Features
- Responsive multi-page UI (Home, About, Courses, Dashboard, Contact)
- User registration & login (session-based with bcrypt)
- Full CRUD for courses — list, add, edit, delete
- Client-side and server-side validation
- MongoDB primary database with automatic local JSON fallback

## Folder Structure
```
frontend/
  index.html
  about.html
  login.html
  register.html
  dashboard.html
  courses.html
  contact.html
  css/
    style.css
  js/
    app.js
    auth.js
    courses.js
backend/
  server.js
  db.json         ← local fallback database
  .env
  package.json
```

## Setup & Running
1. Install **Node.js** (v18+).
2. In the project root, install dependencies:
   ```bash
   cd backend && npm install
   ```
3. (Optional) Set up MongoDB and update `backend/.env`:
   ```
   MONGODB_URI=mongodb://localhost:27017/course_portal
   SESSION_SECRET=your_secret_key
   PORT=3000
   ```
4. Start the server from the project root:
   ```bash
   node backend/server.js
   ```
5. Open **http://localhost:3000** in your browser.

> If MongoDB is not running, the app automatically uses `backend/db.json` as a local database.

## API Endpoints
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | — | Register a new user |
| POST | `/api/auth/login` | — | Login & create session |
| POST | `/api/auth/logout` | — | Logout |
| GET | `/api/auth/me` | ✓ | Get current session user |
| GET | `/api/courses` | ✓ | List all courses |
| GET | `/api/courses/:id` | ✓ | Get a single course |
| POST | `/api/courses` | ✓ | Create a course |
| PUT | `/api/courses/:id` | ✓ | Update a course (owner only) |
| DELETE | `/api/courses/:id` | ✓ | Delete a course (owner only) |
