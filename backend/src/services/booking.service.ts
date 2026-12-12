import { BookingRecord, IBookingRepository } from '../repositories/booking.repository';
import { EventRecord, IEventRepository } from '../repositories/event.repository';
import { NotFoundError } from '../utils/errors';

export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventRepository: IEventRepository,
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingRecord> {
    return this.bookingRepository.createAtomicBooking(userId, eventId, tickets, new Date());
  }

  async getMyBookings(userId: string): Promise<BookingRecord[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingRecord> {
    return this.bookingRepository.cancelAtomicBooking(bookingId, userId, new Date());
  }

  async addSeats(eventId: string, seats: number): Promise<EventRecord> {
    const updated = await this.eventRepository.addSeats(eventId, seats);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }
}
