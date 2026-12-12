import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/booking.service';
import { UnauthorizedError } from '../utils/errors';
import { AddSeatsInput, BookTicketsInput } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { tickets } = req.body as BookTicketsInput;
      const booking = await this.bookingService.bookTickets(
        req.user.userId,
        String(req.params.id),
        tickets,
      );
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = req.body as AddSeatsInput;
      const event = await this.bookingService.addSeats(String(req.params.id), seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = await this.bookingService.getMyBookings(req.user.userId);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = await this.bookingService.cancelBooking(
        req.user.userId,
        String(req.params.id),
      );
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
