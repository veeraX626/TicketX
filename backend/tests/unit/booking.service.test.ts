import { describe, expect, it, vi } from 'vitest';
import { BookingService } from '../../src/services/booking.service';
import { IBookingRepository } from '../../src/repositories/booking.repository';
import { IEventRepository } from '../../src/repositories/event.repository';
import { NotFoundError } from '../../src/utils/errors';

describe('BookingService Unit Tests', () => {
  it('throws NotFoundError when adding seats to a non-existent event', async () => {
    const bookingRepo = {
      createAtomicBooking: vi.fn(),
      findByUserId: vi.fn(),
      cancelAtomicBooking: vi.fn(),
    } as unknown as IBookingRepository;

    const eventRepo = {
      addSeats: vi.fn(async () => null),
    } as unknown as IEventRepository;

    const service = new BookingService(bookingRepo, eventRepo);
    await expect(service.addSeats('missing-id', 10)).rejects.toBeInstanceOf(NotFoundError);
  });
});
