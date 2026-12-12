import { connectDB, disconnectDB } from '../../server/src/config/db.js';
import { createEncryptedBackup } from '../../server/src/modules/backups/backup.service.js';

async function main() {
  await connectDB();
  const backup = await createEncryptedBackup('cli');
  console.log('Encrypted backup created:', backup.backupId, backup.location);
  await disconnectDB();
}

main().catch((err) => {
  console.error('CLI backup failed:', err);
  process.exit(1);
});
