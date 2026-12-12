import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { hashPassword } from '../../src/utils/password';
import { resetDatabase } from '../helpers/db';

describe('Booking System Integration (PostgreSQL)', () => {
  const app = createApp();
  let adminToken = '';
  let userToken = '';
  let otherUserToken = '';
  let upcomingEventId = '';
  let pastEventId = '';

  beforeEach(async () => {
    await resetDatabase();
    const prisma = getPrismaClient();

    await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@ticketx.test',
        passwordHash: await hashPassword('AdminPass123!'),
        role: 'ADMIN',
      },
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@ticketx.test',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@ticketx.test',
      password: 'Password123!',
    });
    userToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@ticketx.test',
      password: 'Password123!',
    });
    otherUserToken = u2.body.token;

    const upcoming = await prisma.event.create({
      data: {
        eventCode: 'BOOK-001',
        name: 'Live Symphony',
        venue: 'Grand Hall',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 7 * 86400000),
        ticketPrice: 45.5,
        seatsAvailable: 10,
      },
    });
    upcomingEventId = upcoming.id;

    const past = await prisma.event.create({
      data: {
        eventCode: 'PAST-001',
        name: 'Yesterday Show',
        venue: 'Old Hall',
        category: 'THEATRE',
        dateTime: new Date(Date.now() - 86400000),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    });
    pastEventId = past.id;
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  it('books tickets, deducts seats, snapshots totalPrice, and preserves price if event price later changes', async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      eventId: upcomingEventId,
      tickets: 3,
      totalPrice: 136.5,
      status: 'CONFIRMED',
    });

    const prisma = getPrismaClient();
    const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(updatedEvent?.seatsAvailable).toBe(7);

    // Admin updates price later; existing booking totalPrice must remain 136.5
    await request(app)
      .put(`/api/events/${upcomingEventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 100 });

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);
    expect(myBookings.body.bookings[0].totalPrice).toBe(136.5);
  });

  it('rejects invalid ticket counts, insufficient seats, past events, and unauthenticated bookings without mutating seats', async () => {
    const unauth = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .send({ tickets: 1 });
    expect(unauth.status).toBe(401);

    for (const invalidBody of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: 'two' }, {}]) {
      const badRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(invalidBody);
      expect(badRes.status).toBe(400);
    }

    const tooMany = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 11 });
    expect(tooMany.status).toBe(409);

    const pastRes = await request(app)
      .post(`/api/events/${pastEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(400);

    const prisma = getPrismaClient();
    const evt = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(evt?.seatsAvailable).toBe(10);
    const bookingsCount = await prisma.booking.count();
    expect(bookingsCount).toBe(0);
  });

  it('isolates GET /api/bookings/me to the authenticated user only', async () => {
    await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ tickets: 1 });

    const aliceBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(aliceBookings.status).toBe(200);
    expect(aliceBookings.body.bookings).toHaveLength(1);
    expect(aliceBookings.body.bookings[0].tickets).toBe(2);

    const bobBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(bobBookings.status).toBe(200);
    expect(bobBookings.body.bookings).toHaveLength(1);
    expect(bobBookings.body.bookings[0].tickets).toBe(1);
  });

  it('allows ADMIN to add seats via POST /api/events/:id/add-seats and blocks non-admin users', async () => {
    const userRes = await request(app)
      .post(`/api/events/${upcomingEventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 25 });
    expect(userRes.status).toBe(403);

    const badSeats = await request(app)
      .post(`/api/events/${upcomingEventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(badSeats.status).toBe(400);

    const adminRes = await request(app)
      .post(`/api/events/${upcomingEventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.event.seatsAvailable).toBe(60);
  });
});
