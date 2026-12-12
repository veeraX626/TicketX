import { createApp } from './app';
import { getEnv } from './config/env';
import { disconnectPrisma, getPrismaClient } from './config/prisma';

async function startServer(): Promise<void> {
  const env = getEnv();
  const prisma = getPrismaClient();
  await prisma.$connect();

  const app = createApp({ corsOrigin: env.CORS_ORIGIN });
  const server = app.listen(env.PORT, () => {
    console.log(`TicketX API server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch(async (error) => {
  console.error('Failed to start server:', error);
  await disconnectPrisma();
  process.exit(1);
});
