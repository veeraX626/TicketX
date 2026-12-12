import { Category, Event as PrismaEvent, Prisma, PrismaClient } from '@prisma/client';
import { EventCategory, EventSearchFilters } from '../types/event.types';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventRecordInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventRecordInput = Partial<CreateEventRecordInput>;

export interface IEventRepository {
  findById(id: string): Promise<EventRecord | null>;
  findByCode(eventCode: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  search(filters: EventSearchFilters, now: Date): Promise<EventRecord[]>;
  create(data: CreateEventRecordInput): Promise<EventRecord>;
  update(id: string, data: UpdateEventRecordInput): Promise<EventRecord | null>;
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
  delete(id: string): Promise<boolean>;
}

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<EventRecord | null> {
    const event = await this.prisma.event.findUnique({ where: { id } });
    return event ? this.toRecord(event) : null;
  }

  async findByCode(eventCode: string): Promise<EventRecord | null> {
    const event = await this.prisma.event.findUnique({ where: { eventCode } });
    return event ? this.toRecord(event) : null;
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    const events = await this.prisma.event.findMany({
      where: {
        dateTime: { gt: now },
      },
      orderBy: { dateTime: 'asc' },
    });
    return events.map((event) => this.toRecord(event));
  }

  async search(filters: EventSearchFilters, now: Date): Promise<EventRecord[]> {
    const effectiveLowerDate =
      filters.startDate && filters.startDate > now ? filters.startDate : undefined;

    const where: Prisma.EventWhereInput = {
      dateTime: {
        ...(effectiveLowerDate ? { gte: effectiveLowerDate } : { gt: now }),
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      },
      ...(filters.name
        ? { name: { contains: filters.name, mode: 'insensitive' } }
        : {}),
      ...(filters.venue
        ? { venue: { contains: filters.venue, mode: 'insensitive' } }
        : {}),
      ...(filters.category ? { category: filters.category as Category } : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            ticketPrice: {
              ...(filters.minPrice !== undefined
                ? { gte: new Prisma.Decimal(filters.minPrice) }
                : {}),
              ...(filters.maxPrice !== undefined
                ? { lte: new Prisma.Decimal(filters.maxPrice) }
                : {}),
            },
          }
        : {}),
    };

    const events = await this.prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });
    return events.map((event) => this.toRecord(event));
  }

  async create(data: CreateEventRecordInput): Promise<EventRecord> {
    const event = await this.prisma.event.create({
      data: {
        eventCode: data.eventCode,
        name: data.name,
        venue: data.venue,
        category: data.category as Category,
        dateTime: data.dateTime,
        ticketPrice: new Prisma.Decimal(data.ticketPrice),
        seatsAvailable: data.seatsAvailable,
      },
    });
    return this.toRecord(event);
  }

  async update(id: string, data: UpdateEventRecordInput): Promise<EventRecord | null> {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.event.update({
      where: { id },
      data: {
        ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.venue !== undefined ? { venue: data.venue } : {}),
        ...(data.category !== undefined ? { category: data.category as Category } : {}),
        ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
        ...(data.ticketPrice !== undefined
          ? { ticketPrice: new Prisma.Decimal(data.ticketPrice) }
          : {}),
        ...(data.seatsAvailable !== undefined ? { seatsAvailable: data.seatsAvailable } : {}),
      },
    });
    return this.toRecord(updated);
  }

  async addSeats(id: string, seats: number): Promise<EventRecord | null> {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
    return this.toRecord(updated);
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return false;
    }
    await this.prisma.event.delete({ where: { id } });
    return true;
  }

  protected toRecord(event: PrismaEvent): EventRecord {
    return {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category as EventCategory,
      dateTime: event.dateTime,
      ticketPrice: Number(event.ticketPrice),
      seatsAvailable: event.seatsAvailable,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    };
  }
}
