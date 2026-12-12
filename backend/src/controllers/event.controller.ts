import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/event.service';
import { EventSearchFilters } from '../types/event.types';
import { CreateEventInput, UpdateEventInput } from '../validators/event.validator';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body as CreateEventInput);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = (res.locals.validatedQuery ?? {}) as EventSearchFilters;
      const events = await this.eventService.searchEvents(filters);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(
        String(req.params.id),
        req.body as UpdateEventInput,
      );
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  };
}
