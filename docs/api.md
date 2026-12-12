# FitTrack Pro API Documentation

## Auth Endpoints
- `POST /api/auth/register` — Register a new account.
- `POST /api/auth/login` — Authenticate and receive session cookies.
- `GET /api/auth/me` — Fetch currently authenticated user session.
- `POST /api/auth/logout` — Revoke session cookies.

## User Fitness Data Endpoints
- `GET/POST /api/workouts` — Workouts CRUD.
- `GET/POST /api/meal-logs` — Meal logs CRUD.
- `GET/POST /api/progress` — Body weight & measurement entries.
- `GET/POST /api/goals` — Target goals and pace analyzer.
- `GET/POST /api/water-logs` — Daily hydration entries.
- `GET/POST /api/sleep-logs` — Daily sleep quality entries.
- `GET/POST /api/calendar-events` — Calendar events and reminders.

## Catalog & AI Endpoints
- `GET /api/foods` — Search food catalog (Pakistani & International dishes).
- `POST /api/food-submissions` — Submit custom recipe for Admin review.
- `GET /api/exercises` — Browse exercise library with 3D model URLs.
- `POST /api/ai/chat` — Contextual AI Fitness Coach prompt.
- `POST /api/sync/push` — Sync offline outbox queue to server.

## Admin Endpoints (`role === 'admin'`)
- `GET /api/admin/overview` — Platform total stats and system metrics.
- `GET/PATCH /api/admin/users` — Account status and user management.
- `GET/POST/PATCH /api/admin/foods` — Manage master food database.
- `GET/POST /api/admin/food-review` — Approve/reject submitted custom dishes.
- `GET/POST /api/admin/exercises` — Manage exercise metadata and 3D model links.
- `GET/POST /api/admin/templates` — Create workout & diet templates.
- `GET /api/admin/system/health` — API, database, and backup health monitor.
