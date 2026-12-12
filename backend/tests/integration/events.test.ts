import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { hashPassword } from '../../src/utils/password';
import { resetDatabase } from '../helpers/db';

describe('Event Management Integration (PostgreSQL)', () => {
  const app = createApp();
  let adminToken = '';
  let userToken = '';

  const futureDate = (daysAhead = 5) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();
    const prisma = getPrismaClient();

    await prisma.user.create({
      data: {
        name: 'Admin User',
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

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@ticketx.test',
      password: 'UserPass123!',
    });
    userToken = userReg.body.token;
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  it('allows ADMIN to create an event, rejects normal USER (403) and unauthenticated (401)', async () => {
    const payload = {
      eventCode: 'CON-2026',
      name: 'Coldplay World Tour',
      venue: 'DY Patil Stadium',
      category: 'concert',
      dateTime: futureDate(10),
      ticketPrice: 120.5,
      seatsAvailable: 500,
    };

    const unauthRes = await request(app).post('/api/events').send(payload);
    expect(unauthRes.status).toBe(401);

    const userRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(userRes.status).toBe(403);

    const adminRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.event).toMatchObject({
      eventCode: 'CON-2026',
      name: 'Coldplay World Tour',
      venue: 'DY Patil Stadium',
      category: 'CONCERT',
      ticketPrice: 120.5,
      seatsAvailable: 500,
    });
  });

  it('rejects duplicate eventCode on create (409) and invalid event payloads (400)', async () => {
    const validPayload = {
      eventCode: 'UNIQ-01',
      name: 'JS Conf',
      venue: 'Tech Park',
      category: 'conference',
      dateTime: futureDate(7),
      ticketPrice: 50,
      seatsAvailable: 100,
    };

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);

    const dupRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validPayload);
    expect(dupRes.status).toBe(409);

    const pastDateRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validPayload,
        eventCode: 'PAST-01',
        dateTime: new Date(Date.now() - 86400000).toISOString(),
      });
    expect(pastDateRes.status).toBe(400);

    const negativeSeatsRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validPayload,
        eventCode: 'NEG-01',
        seatsAvailable: -5,
      });
    expect(negativeSeatsRes.status).toBe(400);
  });

  it('lists only upcoming events sorted chronologically on GET /api/events', async () => {
    const prisma = getPrismaClient();
    await prisma.event.create({
      data: {
        eventCode: 'PAST-EVT',
        name: 'Already Happened',
        venue: 'Old Hall',
        category: 'THEATRE',
        dateTime: new Date(Date.now() - 3600 * 1000),
        ticketPrice: 30,
        seatsAvailable: 20,
      },
    });
    await prisma.event.create({
      data: {
        eventCode: 'LATER-EVT',
        name: 'Later Event',
        venue: 'Main Arena',
        category: 'SPORTS',
        dateTime: new Date(Date.now() + 10 * 86400000),
        ticketPrice: 80,
        seatsAvailable: 40,
      },
    });
    await prisma.event.create({
      data: {
        eventCode: 'SOONER-EVT',
        name: 'Sooner Event',
        venue: 'City Stage',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 2 * 86400000),
        ticketPrice: 45,
        seatsAvailable: 60,
      },
    });

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'SOONER-EVT',
      'LATER-EVT',
    ]);
  });

  it('allows ADMIN to update and delete events, while rejecting duplicate code on update and blocking USER', async () => {
    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-A',
        name: 'Event Alpha',
        venue: 'Hall A',
        category: 'THEATRE',
        dateTime: futureDate(4),
        ticketPrice: 40,
        seatsAvailable: 80,
      });
    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-B',
        name: 'Event Beta',
        venue: 'Hall B',
        category: 'SPORTS',
        dateTime: futureDate(6),
        ticketPrice: 60,
        seatsAvailable: 90,
      });

    const idA = first.body.event.id;
    const idB = second.body.event.id;

    // Updating event A with event B's code must be rejected with 409
    const dupUpdate = await request(app)
      .put(`/api/events/${idA}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'EVT-B' });
    expect(dupUpdate.status).toBe(409);

    // Updating event A with valid data succeeds
    const okUpdate = await request(app)
      .put(`/api/events/${idA}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Event Alpha Updated', ticketPrice: 55 });
    expect(okUpdate.status).toBe(200);
    expect(okUpdate.body.event.name).toBe('Event Alpha Updated');
    expect(okUpdate.body.event.ticketPrice).toBe(55);

    // Non-admin cannot delete
    const userDel = await request(app)
      .delete(`/api/events/${idB}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDel.status).toBe(403);

    // Admin can delete
    const adminDel = await request(app)
      .delete(`/api/events/${idB}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDel.status).toBe(200);

    // Deleting again returns 404
    const delAgain = await request(app)
      .delete(`/api/events/${idB}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delAgain.status).toBe(404);
  });
});
