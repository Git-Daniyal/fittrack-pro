# FitTrack Pro Testing & Backup Verification

## Unit & Integration Testing
FitTrack Pro uses Vitest for testing both server and client modules.

### Running Tests
```bash
# Run all server and client test suites
npm test
```

### Test Coverage Breakdown
- `server/tests/unit/calculations.test.ts`: Tests exact food nutrient multipliers, BMI categories, Navy & Deurenberg body-fat estimates, MET calories, and Goal Pace Analyzer limits.
- `server/tests/unit/validation.test.ts`: Verifies registration, custom food submission, and workout Zod schemas.
- `client/src/__tests__/offline.test.ts`: Validates client-side formula utilities and offline snapshot calculations.

---

## Encrypted Backup & Restore Testing

### Automated Backup Script
Runs an encrypted database backup using AES-256-GCM encryption:
```bash
npm run backup
```

### Restore Verification Test
Restores an encrypted backup into an isolated test database (`fittrack_pro_restore_test`) to verify data integrity without affecting the live database:
```bash
npm run backup:restore-test
```
Admin users can view backup health and last restore status directly inside the **Admin -> System Health & Backups** dashboard.
