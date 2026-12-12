import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { resetDatabase } from '../helpers/db';

describe('Booking Cancellation Integration (PostgreSQL)', () => {
  const app = createApp();
  let ownerToken = '';
  let otherUserToken = '';
  let ownerId = '';
  let upcomingEventId = '';
  let startedEventId = '';

  beforeEach(async () => {
    await resetDatabase();
    const prisma = getPrismaClient();

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Owner User',
      email: 'owner@ticketx.test',
      password: 'Password123!',
    });
    ownerToken = u1.body.token;
    ownerId = u1.body.user.id;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@ticketx.test',
      password: 'Password123!',
    });
    otherUserToken = u2.body.token;

    const upcoming = await prisma.event.create({
      data: {
        eventCode: 'CANC-001',
        name: 'Future Concert',
        venue: 'Main Arena',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 75,
        seatsAvailable: 20,
      },
    });
    upcomingEventId = upcoming.id;

    const started = await prisma.event.create({
      data: {
        eventCode: 'STRT-001',
        name: 'Already Started Show',
        venue: 'Club Stage',
        category: 'THEATRE',
        dateTime: new Date(Date.now() - 60000),
        ticketPrice: 50,
        seatsAvailable: 10,
      },
    });
    startedEventId = started.id;
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  it('cancels an eligible booking, marks status CANCELLED, sets cancelledAt, and restores seats', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');
    expect(cancelRes.body.booking.cancelledAt).not.toBeNull();

    const prisma = getPrismaClient();
    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(20);
  });

  it('rejects cancellation by another user with 403 Forbidden and leaves seats unchanged', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id;

    const otherCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherCancel.status).toBe(403);

    const prisma = getPrismaClient();
    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(17);
  });

  it('rejects duplicate cancellation and prevents concurrent double-cancel from restoring seats twice', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 5 });
    const bookingId = bookRes.body.booking.id;

    // Concurrent double-cancel test
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const prisma = getPrismaClient();
    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(20);
  });

  it('rejects cancellation after the event has already started', async () => {
    const prisma = getPrismaClient();
    const pastBooking = await prisma.booking.create({
      data: {
        userId: ownerId,
        eventId: startedEventId,
        tickets: 2,
        totalPrice: 100,
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${pastBooking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(400);

    const event = await prisma.event.findUnique({ where: { id: startedEventId } });
    expect(event?.seatsAvailable).toBe(10);
  });

  it('returns 404 for unknown booking ID and 400 for malformed booking UUID', async () => {
    const badId = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(badId.status).toBe(400);

    const missing = await request(app)
      .post('/api/bookings/550e8400-e29b-41d4-a716-446655440099/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
  });
});
