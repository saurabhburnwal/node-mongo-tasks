const { createApp } = require('./app');
const { mongoStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/taskboard';
const MAX_RETRIES = 10;
const RETRY_DELAY_MS = 2000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connectWithRetry(store, shouldStop) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await store.connect();
      return;
    } catch (err) {
      if (shouldStop() || attempt === MAX_RETRIES) throw err;
      console.warn(`Mongo connection attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}. Retrying...`);
      await delay(RETRY_DELAY_MS);
    }
  }
}

async function main() {
  const store = mongoStore(MONGO_URL);
  const app = createApp(store);
  let server;
  let stopping = false;

  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`Received ${signal}, shutting down...`);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await store.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  await connectWithRetry(store, () => stopping);
  if (stopping) return;

  server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Task Board listening on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
