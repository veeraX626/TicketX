import { Router } from 'express';
import { getPrismaClient } from '../config/prisma';
import { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { PrismaBookingRepository } from '../repositories/booking.repository';
import { PrismaEventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';

export function createBookingRouter(): Router {
  const router = Router();
  const prisma = getPrismaClient();
  const bookingRepository = new PrismaBookingRepository(prisma);
  const eventRepository = new PrismaEventRepository(prisma);
  const bookingService = new BookingService(bookingRepository, eventRepository);
  const bookingController = new BookingController(bookingService);

  router.use(authenticate);

  router.get('/me', bookingController.myBookings);

  return router;
}
