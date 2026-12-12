import { describe, expect, it, vi } from 'vitest';
import { EventService } from '../../src/services/event.service';
import { EventRecord, IEventRepository } from '../../src/repositories/event.repository';
import { ConflictError, NotFoundError } from '../../src/utils/errors';

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: '550e8400-e29b-41d4-a716-446655440001',
    eventCode: 'CONF-2026',
    name: 'Tech Summit',
    venue: 'Convention Center',
    category: 'CONFERENCE',
    dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ticketPrice: 99.5,
    seatsAvailable: 100,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createMocks(initialEvents: EventRecord[] = []) {
  const store = [...initialEvents];

  const eventRepository: IEventRepository = {
    findById: vi.fn(async (id: string) => store.find((e) => e.id === id) ?? null),
    findByCode: vi.fn(async (code: string) => store.find((e) => e.eventCode === code) ?? null),
    findUpcoming: vi.fn(async (now: Date) =>
      store.filter((e) => e.dateTime > now).sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime()),
    ),
    search: vi.fn(async () => []),
    create: vi.fn(async (data) => {
      const record = makeEvent({
        id: `evt-${store.length + 1}`,
        ...data,
      });
      store.push(record);
      return record;
    }),
    update: vi.fn(async (id, data) => {
      const idx = store.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      store[idx] = { ...store[idx], ...data, updatedAt: new Date() };
      return store[idx];
    }),
    delete: vi.fn(async (id: string) => {
      const idx = store.findIndex((e) => e.id === id);
      if (idx === -1) return false;
      store.splice(idx, 1);
      return true;
    }),
  };

  return { eventRepository, store };
}

describe('EventService Unit Tests', () => {
  it('creates an event with normalized eventCode when code is unique', async () => {
    const { eventRepository } = createMocks();
    const service = new EventService(eventRepository);
    const futureDate = new Date(Date.now() + 86400000);

    const created = await service.createEvent({
      eventCode: ' rock-2026 ',
      name: 'Rock Night',
      venue: 'Arena',
      category: 'CONCERT',
      dateTime: futureDate,
      ticketPrice: 75,
      seatsAvailable: 200,
    });

    expect(created.eventCode).toBe('ROCK-2026');
    expect(created.ticketPrice).toBe(75);
  });

  it('rejects duplicate eventCode on create with ConflictError', async () => {
    const existing = makeEvent({ eventCode: 'ROCK-2026' });
    const { eventRepository } = createMocks([existing]);
    const service = new EventService(eventRepository);

    await expect(
      service.createEvent({
        eventCode: 'rock-2026',
        name: 'Duplicate',
        venue: 'Arena',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 50,
        seatsAvailable: 50,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('allows updating an event with its own unchanged eventCode, but rejects colliding with another event', async () => {
    const e1 = makeEvent({ id: 'id-1', eventCode: 'EVT-1' });
    const e2 = makeEvent({ id: 'id-2', eventCode: 'EVT-2' });
    const { eventRepository } = createMocks([e1, e2]);
    const service = new EventService(eventRepository);

    const updatedSameCode = await service.updateEvent('id-1', {
      eventCode: 'evt-1',
      name: 'Updated Name',
    });
    expect(updatedSameCode.name).toBe('Updated Name');

    await expect(
      service.updateEvent('id-1', { eventCode: 'EVT-2' }),
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      service.updateEvent('missing-id', { name: 'Nope' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when deleting a non-existent event', async () => {
    const { eventRepository } = createMocks();
    const service = new EventService(eventRepository);

    await expect(service.deleteEvent('missing-id')).rejects.toBeInstanceOf(NotFoundError);
  });
});
