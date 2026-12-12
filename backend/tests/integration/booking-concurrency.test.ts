import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { resetDatabase } from '../helpers/db';

describe('Booking Concurrency & Oversell Prevention (PostgreSQL)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  it('prevents overselling when 20 concurrent users book 1 ticket each for an event with 5 seats', async () => {
    const prisma = getPrismaClient();
    const event = await prisma.event.create({
      data: {
        eventCode: 'RACE-001',
        name: 'Sold Out Championship',
        venue: 'National Stadium',
        category: 'SPORTS',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 100,
        seatsAvailable: 5,
      },
    });

    const userTokens: string[] = [];
    for (let i = 0; i < 20; i++) {
      const reg = await request(app).post('/api/auth/register').send({
        name: `Racer ${i}`,
        email: `racer${i}@ticketx.test`,
        password: 'Password123!',
      });
      userTokens.push(reg.body.token);
    }

    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const failed = responses.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(5);
    expect(failed).toHaveLength(15);

    const refreshedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(refreshedEvent?.seatsAvailable).toBe(0);

    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(5);
    expect(bookings.every((b) => b.status === 'CONFIRMED' && b.tickets === 1)).toBe(true);
  });

  it('handles simultaneous multi-ticket requests without exceeding inventory or leaving negative seats', async () => {
    const prisma = getPrismaClient();
    const event = await prisma.event.create({
      data: {
        eventCode: 'RACE-002',
        name: 'Limited VIP Gala',
        venue: 'Opera House',
        category: 'THEATRE',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 200,
        seatsAvailable: 7,
      },
    });

    const userTokens: string[] = [];
    for (let i = 0; i < 10; i++) {
      const reg = await request(app).post('/api/auth/register').send({
        name: `Vip ${i}`,
        email: `vip${i}@ticketx.test`,
        password: 'Password123!',
      });
      userTokens.push(reg.body.token);
    }

    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 }),
      ),
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const failed = responses.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(3);
    expect(failed).toHaveLength(7);

    const refreshedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(refreshedEvent?.seatsAvailable).toBe(1);

    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(3);
    const totalBookedTickets = bookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalBookedTickets).toBe(6);
  });
});
