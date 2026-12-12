import { Router } from 'express';
import { getPrismaClient } from '../config/prisma';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { PrismaEventRepository } from '../repositories/event.repository';
import { EventService } from '../services/event.service';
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
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  router.get('/search', validateQuery(searchEventsQuerySchema), eventController.search);
  router.post('/', requireRole('ADMIN'), validateBody(createEventSchema), eventController.create);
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
