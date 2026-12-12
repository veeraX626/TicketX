import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma';
import { resetDatabase } from '../helpers/db';

describe('Event Search Integration (PostgreSQL)', () => {
  const app = createApp();
  let userToken = '';

  const daysFromNow = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetDatabase();
    const prisma = getPrismaClient();

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Search User',
      email: 'search@ticketx.test',
      password: 'Password123!',
    });
    userToken = userReg.body.token;

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'PAST-CONCERT',
          name: 'Past Rock Show',
          venue: 'Mumbai Stadium',
          category: 'CONCERT',
          dateTime: daysFromNow(-2),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
        {
          eventCode: 'ROCK-MUM',
          name: 'Indie Rock Live',
          venue: 'Mumbai Arena',
          category: 'CONCERT',
          dateTime: daysFromNow(3),
          ticketPrice: 40,
          seatsAvailable: 120,
        },
        {
          eventCode: 'TECH-BLR',
          name: 'TypeScript Conf 2026',
          venue: 'Bengaluru Convention Center',
          category: 'CONFERENCE',
          dateTime: daysFromNow(10),
          ticketPrice: 150,
          seatsAvailable: 200,
        },
        {
          eventCode: 'IPL-MUM',
          name: 'Mumbai Cricket Finals',
          venue: 'Wankhede Stadium Mumbai',
          category: 'SPORTS',
          dateTime: daysFromNow(20),
          ticketPrice: 95,
          seatsAvailable: 300,
        },
        {
          eventCode: 'HAMLET-DEL',
          name: 'Hamlet Classic',
          venue: 'Delhi Theatre House',
          category: 'THEATRE',
          dateTime: daysFromNow(30),
          ticketPrice: 60,
          seatsAvailable: 80,
        },
      ],
    });
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectPrisma();
  });

  it('requires authentication on GET /api/events/search', async () => {
    const res = await request(app).get('/api/events/search?name=Rock');
    expect(res.status).toBe(401);
  });

  it('filters upcoming events by name, venue, and category (case-insensitive) and excludes past events', async () => {
    const byName = await request(app)
      .get('/api/events/search?name=rock')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK-MUM']);

    const byVenue = await request(app)
      .get('/api/events/search?venue=mumbai')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'ROCK-MUM',
      'IPL-MUM',
    ]);

    const byCategory = await request(app)
      .get('/api/events/search?category=conference')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR',
    ]);
  });

  it('filters events by date range and price range, and combines filters accurately', async () => {
    const start = daysFromNow(5).toISOString();
    const end = daysFromNow(25).toISOString();

    const byDate = await request(app)
      .get(`/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(byDate.status).toBe(200);
    expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR',
      'IPL-MUM',
    ]);

    const byPrice = await request(app)
      .get('/api/events/search?minPrice=50&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byPrice.status).toBe(200);
    expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'IPL-MUM',
      'HAMLET-DEL',
    ]);

    const combined = await request(app)
      .get('/api/events/search?venue=mumbai&minPrice=50&category=sports')
      .set('Authorization', `Bearer ${userToken}`);
    expect(combined.status).toBe(200);
    expect(combined.body.events).toHaveLength(1);
    expect(combined.body.events[0].eventCode).toBe('IPL-MUM');
  });

  it('rejects invalid price range or date range with 400 Validation Error', async () => {
    const badPrice = await request(app)
      .get('/api/events/search?minPrice=200&maxPrice=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badPrice.status).toBe(400);

    const badDate = await request(app)
      .get(
        `/api/events/search?startDate=${encodeURIComponent(daysFromNow(15).toISOString())}&endDate=${encodeURIComponent(daysFromNow(5).toISOString())}`,
      )
      .set('Authorization', `Bearer ${userToken}`);
    expect(badDate.status).toBe(400);
  });
});
