# FitTrack Pro Architecture & System Design

## Overview
FitTrack Pro follows a modular MERN architecture with an offline-first data layer (IndexedDB + Service Worker) and a Node.js Express REST API backend connected to MongoDB.

```
       +-------------------------------------------------------+
       |                  React Frontend (Vite)                |
       |  +-------------------------------------------------+  |
       |  |  UI Pages (Dashboard, Exercises, Meals, Admin)  |  |
       |  +------------------------+------------------------+  |
       |                           |                           |
       |             +-------------v-------------+             |
       |             |  Offline Outbox Queue     |             |
       |             |  (IndexedDB + SW Shell)   |             |
       |             +-------------+-------------+             |
       +---------------------------|---------------------------+
                                   | Sync / API REST
       +---------------------------v---------------------------+
       |                  Node.js / Express API                |
       |  +-------------------------------------------------+  |
       |  |   Auth / CSRF / Role / Ownership Middleware    |  |
       |  +------------------------+------------------------+  |
       |                           |                           |
       |             +-------------v-------------+             |
       |             |  MongoDB + Mongoose ORM   |             |
       |             +---------------------------+             |
       +-------------------------------------------------------+
```

## Security & Data Access Rules
1. **User Ownership Enforced at API Layer**:
   - Every user-specific route filters by `req.user.id`.
   - Modifying route params (`:id`) to another user's record returns `403 Forbidden` or `404 Not Found`.
2. **Admin Boundary**:
   - Admin routes require `role === 'admin'`.
   - Admins cannot modify private user logs without audit logging.
3. **Authentication**:
   - Short-lived JWT Access Token & HttpOnly Refresh Token.
   - Password hashing with bcrypt (min 10 salt rounds).
   - CSRF protection enabled on write endpoints.

## Offline & Sync Architecture
- **App Shell**: Service Worker (`/sw.js`) caches app shell HTML/JS/CSS and GLB 3D models.
- **Local Outbox**: Offline creations/updates store in IndexedDB (`fittrack_pro_db`) with `status: 'Pending'`.
- **Sync Engine**:
  - Automatically triggers when network reconnects.
  - Sends operation payload with `operationId`, `version`, and `entityId`.
  - Server verifies idempotency using `SyncOperation` collection to prevent double writes.
