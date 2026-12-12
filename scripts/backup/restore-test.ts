import { connectDB, disconnectDB } from '../../server/src/config/db.js';
import { runRestoreTest } from '../../server/src/modules/backups/backup.service.js';

async function main() {
  await connectDB();
  const result = await runRestoreTest();
  console.log('Restore verification:', result.restoreTestStatus, '|', result.restoreTestDetails);
  await disconnectDB();
}

main().catch((err) => {
  console.error('Restore test failed:', err);
  process.exit(1);
});
