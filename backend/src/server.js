import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB();
    console.log(`[OpsPulse] Connected to MongoDB (${env.nodeEnv})`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[OpsPulse] API listening on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[OpsPulse] Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[OpsPulse] Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
