import { getPrismaClient } from '../../src/config/prisma';

/**
 * Clears all domain tables in dependency order for isolated integration tests.
 */
export async function resetDatabase(): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
