import { createApp } from "./app.js";
import { assertReplicaSet, connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { runBackup } from "./modules/backup/backup.routes.js";
import { seedIfNeeded } from "./seed.js";

async function start(): Promise<void> {
  await connectDatabase();
  const mongo = await assertReplicaSet();
  console.log(
    `MongoDB connecté (replica set ${mongo.replicaSet}, primary=${mongo.primary})`,
  );
  await seedIfNeeded();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`API démarrée sur http://localhost:${env.PORT}`);
  });

  const fourHours = 4 * 60 * 60 * 1000;
  setInterval(() => {
    void runBackup().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Erreur de sauvegarde";
      console.error(message);
    });
  }, fourHours);
}

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Erreur inconnue";
  console.error("Impossible de démarrer le serveur :", message);
  process.exit(1);
});
