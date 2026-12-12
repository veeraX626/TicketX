import { BookingStatus, Prisma, PrismaClient } from '@prisma/client';
import { EventCategory } from '../types/event.types';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { EventRecord } from './event.repository';

export type BookingStatusType = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatusType;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: Omit<EventRecord, 'createdAt' | 'updatedAt'>;
}

export interface IBookingRepository {
  createAtomicBooking(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<BookingRecord>;
  findByUserId(userId: string): Promise<BookingRecord[]>;
}

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createAtomicBooking(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<BookingRecord> {
    return this.prisma.$transaction(async (tx) => {
      // Atomic conditional update prevents concurrent overselling at the PostgreSQL row lock level
      const updatedRows = await tx.$queryRaw<
        Array<{ id: string; ticketPrice: Prisma.Decimal }>
      >`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${tickets}, "updatedAt" = NOW()
        WHERE "id" = ${eventId}
          AND "seatsAvailable" >= ${tickets}
          AND "dateTime" > ${now}
        RETURNING "id", "ticketPrice"
      `;

      if (updatedRows.length === 0) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) {
          throw new NotFoundError('Event not found');
        }
        if (event.dateTime.getTime() <= now.getTime()) {
          throw new BadRequestError(
            'Cannot book tickets for an event that has already started or passed',
          );
        }
        throw new ConflictError(
          `Insufficient seats available. Requested ${tickets}, available ${event.seatsAvailable}`,
        );
      }

      const unitPrice = new Prisma.Decimal(updatedRows[0].ticketPrice);
      const totalPrice = unitPrice.mul(tickets);

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
        include: {
          event: true,
        },
      });

      return this.toRecord(booking);
    });
  }

  async findByUserId(userId: string): Promise<BookingRecord[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
    return bookings.map((booking) => this.toRecord(booking));
  }

  protected toRecord(booking: {
    id: string;
    userId: string;
    eventId: string;
    tickets: number;
    totalPrice: Prisma.Decimal;
    status: BookingStatus;
    bookedAt: Date;
    cancelledAt: Date | null;
    event?: {
      id: string;
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      dateTime: Date;
      ticketPrice: Prisma.Decimal;
      seatsAvailable: number;
    };
  }): BookingRecord {
    return {
      id: booking.id,
      userId: booking.userId,
      eventId: booking.eventId,
      tickets: booking.tickets,
      totalPrice: Number(booking.totalPrice),
      status: booking.status as BookingStatusType,
      bookedAt: booking.bookedAt,
      cancelledAt: booking.cancelledAt,
      ...(booking.event
        ? {
            event: {
              id: booking.event.id,
              eventCode: booking.event.eventCode,
              name: booking.event.name,
              venue: booking.event.venue,
              category: booking.event.category as EventCategory,
              dateTime: booking.event.dateTime,
              ticketPrice: Number(booking.event.ticketPrice),
              seatsAvailable: booking.event.seatsAvailable,
            },
          }
        : {}),
    };
  }
}
