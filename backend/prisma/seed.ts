import dotenv from 'dotenv';
import { Category, PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

dotenv.config();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@ticketx.local';
  const adminName = process.env.ADMIN_NAME ?? 'System Admin';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'AdminPassword123!';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: Role.ADMIN },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const demoUserPasswordHash = await bcrypt.hash('UserPassword123!', 10);
  await prisma.user.upsert({
    where: { email: 'demo@ticketx.local' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'demo@ticketx.local',
      passwordHash: demoUserPasswordHash,
      role: Role.USER,
    },
  });

  const now = Date.now();
  const days = (d: number) => new Date(now + d * 24 * 60 * 60 * 1000);

  const sampleEvents = [
    {
      eventCode: 'TX-CON-001',
      name: 'Midnight Resonance Symphony',
      venue: 'NCPA Tata Theatre, Mumbai',
      category: Category.CONCERT,
      dateTime: days(5),
      ticketPrice: 79.99,
      seatsAvailable: 120,
    },
    {
      eventCode: 'TX-TECH-002',
      name: 'Cloud Native & TypeScript Summit',
      venue: 'Bengaluru International Exhibition Centre',
      category: Category.CONFERENCE,
      dateTime: days(12),
      ticketPrice: 149.0,
      seatsAvailable: 250,
    },
    {
      eventCode: 'TX-SPT-003',
      name: 'Premier Cricket Night Clash',
      venue: 'Wankhede Stadium, Mumbai',
      category: Category.SPORTS,
      dateTime: days(18),
      ticketPrice: 110.0,
      seatsAvailable: 45,
    },
    {
      eventCode: 'TX-THT-004',
      name: 'The Tempest — Modern Stage Revival',
      venue: 'Prithvi Theatre, Juhu',
      category: Category.THEATRE,
      dateTime: days(25),
      ticketPrice: 45.0,
      seatsAvailable: 60,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }

  console.log('TicketX database seeded successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
