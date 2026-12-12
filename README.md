# FitTrack Pro 🏋️‍♂️🥗⚡

> **Complete Software Requirements & Development Blueprint Implementation**  
> *Aptech Semester Project — MERN Fitness Tracking Platform (Version 1.0 • December 2026)*

FitTrack Pro is a responsive, **offline-first MERN fitness tracking platform** designed for individuals. Users can log workouts, foods, body progress, goals, hydration, and sleep; analyze metrics with interactive charts; receive AI fitness coaching; inspect 3D animated exercises; and continue key logging tasks without an internet connection.

---

## 🌟 Key Features

1. **User & Admin Roles**: Strict role boundaries with server-side per-record ownership enforcement. No Trainer, Gym Owner, or Social feed.
2. **Offline-First & Outbox Synchronization**: Full IndexedDB storage with Service Worker caching. Pending changes log to an outbox with idempotency keys and sync automatically on reconnect with conflict detection.
3. **3D Interactive Exercise Library**: Realistic 3D rigged human models rendered via Three.js / React Three Fiber with custom rotation, zoom, camera reset, and slow-motion playback.
4. **Pakistani & International Food Catalog**: Database-driven nutrition with exact serving formulas. Snapshots nutrients into meal logs to protect historical entries. Custom dishes submitted by users undergo Admin review.
5. **AI Fitness Coach (Free & Offline Strategy)**: Answers from real logged user records and deterministic formulas (BMI, MET workout calories, target macro analysis) offline, and supports free-tier online adapters.
6. **Automatic Calculations & Analysis**:
   - Screening BMI & Body Fat estimates (US Navy circumference & Deurenberg formulas).
   - MET-based workout calorie expenditure.
   - Goal Pace Analyzer (flags unrealistic weight loss targets >1.2 kg/week).
   - Progress Trend Analyzer (slope calculation and missing log detection).
7. **Automated Backup & Recovery System**: AES-256 encrypted MongoDB backups with automated restore testing script (`npm run backup` and `npm run backup:restore-test`).
8. **Exportable PDF & CSV Reports**: Instant offline generation of progress and nutrition reports.

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 20.0.0
- MongoDB server running on `mongodb://127.0.0.1:27017`

### Installation & Setup

1. **Clone & Install Dependencies**:
   ```bash
   # Install root concurrently dependency
   npm install

   # Install server & client dependencies
   cd server && npm install
   cd ../client && npm install
   cd ..
   ```

2. **Seed Database**:
   Seeds sample Pakistani/international foods, 3D exercise metadata, workout templates, and default accounts:
   - **User Login**: `user@fittrack.local` / `User123!`
   - **Admin Login**: `admin@fittrack.local` / `Admin123!`
   ```bash
   npm run seed
   ```

3. **Start Local Development Server**:
   ```bash
   npm run dev
   ```
   - Client: `http://localhost:5173`
   - Server API: `http://localhost:5000`

---

## 🧪 Testing & Verification

Run the test suite across both server and client:
```bash
npm test
```

To run backup and restore testing:
```bash
# Generate encrypted backup
npm run backup

# Test restoration into an isolated test database
npm run backup:restore-test
```

---

## 📁 Project Structure

```
fittrack-pro/
├── client/                     # React + Vite + TypeScript Frontend
│   ├── public/                 # Static assets, PWA manifest, service worker & 3D models (.glb)
│   └── src/
│       ├── components/         # UI dialogs, 3D viewers, layout & AI Coach widget
│       ├── features/           # Dashboard pages (User & Admin modules)
│       ├── offline/            # IndexedDB queue & multi-device sync
│       ├── services/           # Axios-like API wrapper with CSRF support
│       └── stores/             # AuthContext & I18nContext (EN/UR)
├── server/                     # Node.js + Express + TypeScript Backend
│   └── src/
│       ├── config/             # DB connection & env parsing
│       ├── middleware/         # Auth, CSRF, rate-limiters & schema validator
│       ├── models/             # Mongoose schemas (Users, Workouts, Meals, BackupMetadata, etc.)
│       └── modules/            # Domain REST routes (Auth, Admin, AI, Workouts, Foods, Sync, etc.)
├── shared/                     # Shared TypeScript interfaces, validation & formulas
├── database/seeds/             # MongoDB seed dataset (Pakistani dishes, 3D exercises)
├── scripts/backup/             # Backup execution and restore verification scripts
└── docs/                       # Comprehensive documentation & API specs
```

---

## 📄 Documentation

Detailed architecture docs are available in the `docs/` folder:
- [Architecture & Design](docs/architecture.md)
- [API Reference](docs/api.md)
- [User Guide & Calculations](docs/user-guide.md)
- [Testing & Backup Verification](docs/testing.md)

---

## 📜 License & Academic Note
FitTrack Pro is created as an Aptech Semester Project (MERN Stack). Designed to support complete software engineering implementation and demonstration.
