import { Router } from 'express';
import { getPrismaClient } from '../config/prisma';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { PrismaBookingRepository } from '../repositories/booking.repository';
import { PrismaEventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';
import { EventService } from '../services/event.service';
import { addSeatsSchema, bookTicketsSchema } from '../validators/booking.validator';
import {
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(): Router {
  const router = Router();
  const prisma = getPrismaClient();
  const eventRepository = new PrismaEventRepository(prisma);
  const bookingRepository = new PrismaBookingRepository(prisma);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(bookingRepository, eventRepository);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  router.get('/search', validateQuery(searchEventsQuerySchema), eventController.search);
  router.post('/', requireRole('ADMIN'), validateBody(createEventSchema), eventController.create);
  router.post(
    '/:id/book',
    validateParams(eventIdParamSchema),
    validateBody(bookTicketsSchema),
    bookingController.book,
  );
  router.post(
    '/:id/add-seats',
    requireRole('ADMIN'),
    validateParams(eventIdParamSchema),
    validateBody(addSeatsSchema),
    bookingController.addSeats,
  );
  router.put(
    '/:id',
    requireRole('ADMIN'),
    validateParams(eventIdParamSchema),
    validateBody(updateEventSchema),
    eventController.update,
  );
  router.delete(
    '/:id',
    requireRole('ADMIN'),
    validateParams(eventIdParamSchema),
    eventController.delete,
  );

  return router;
}
