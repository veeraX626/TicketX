import { PrismaClient } from '@prisma/client';

let prismaInstance: PrismaClient | null = null;

/**
 * Returns the shared PrismaClient instance connected to PostgreSQL.
 */
export function getPrismaClient(): PrismaClient {
  if (!prismaInstance) {
    const databaseUrl =
      process.env.NODE_ENV === 'test' && process.env.TEST_DATABASE_URL
        ? process.env.TEST_DATABASE_URL
        : process.env.DATABASE_URL;

    prismaInstance = new PrismaClient(
      databaseUrl
        ? {
            datasources: {
              db: { url: databaseUrl },
            },
          }
        : undefined,
    );
  }
  return prismaInstance;
}

/**
 * Disconnects the shared PrismaClient cleanly on shutdown or test teardown.
 */
export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
