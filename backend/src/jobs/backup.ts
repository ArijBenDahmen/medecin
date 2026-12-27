import { runBackup } from "../modules/backup/backup.routes.js";

export async function runBackupJob(): Promise<void> {
  await runBackup();
}
