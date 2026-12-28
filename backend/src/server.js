import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { startAnnouncementNotifier } from './jobs/announcementNotifier.js';
import { logger } from './utils/logger.js';

async function start() {
  try {
    await connectDB(env.MONGODB_URI);
  } catch (err) {
    logger.error(`Could not connect to MongoDB: ${err.message}`);
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.PORT, (err) => {
    // Express also calls this when the start failed, for example because the port is taken.
    if (err) {
      logger.error(err.code === 'EADDRINUSE' ? `Port ${env.PORT} is already used by another program. Close it or set another PORT.` : `Could not start the server: ${err.message}`);
      process.exit(1);
    }
    logger.info(`Smart Campus API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const notifier = startAnnouncementNotifier();

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down gracefully`);
    const notifierStopped = notifier.stop();
    server.close(async () => {
      await notifierStopped;
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => logger.error(`Unhandled rejection: ${reason?.stack || reason}`));
}

start();
