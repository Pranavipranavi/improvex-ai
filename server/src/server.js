import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { ensureDemoAccountAndData } from './data/sampleData.js';
import { configureLocalStore } from './services/dataStore.js';
import { ensureUploadDir } from './services/documentService.js';

async function start() {
  ensureUploadDir();
  const dbState = await connectDatabase();

  if (dbState.mode === 'local-demo') {
    configureLocalStore({ persist: true });
  }

  await ensureDemoAccountAndData();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`ImproveX AI server running on http://localhost:${env.port}`);
    console.log(`Database mode: ${dbState.mode} (${dbState.reason})`);
  });
}

start().catch((err) => {
  console.error('Failed to start ImproveX AI server:', err);
  process.exit(1);
});
