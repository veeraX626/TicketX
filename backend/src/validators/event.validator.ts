import { z } from 'zod';
import { EventCategory } from '../types/event.types';

const CATEGORY_ALIASES: Record<string, EventCategory> = {
  concert: 'CONCERT',
  concerts: 'CONCERT',
  conference: 'CONFERENCE',
  conferences: 'CONFERENCE',
  sports: 'SPORTS',
  sport: 'SPORTS',
  theatre: 'THEATRE',
  theater: 'THEATRE',
  other: 'OTHER',
};

export const categorySchema = z
  .string({ required_error: 'Category is required' })
  .trim()
  .transform((val, ctx) => {
    const normalized = CATEGORY_ALIASES[val.toLowerCase()];
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Category must be one of: concert, conference, sports, theatre, other',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

const baseEventFields = {
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(50, 'Event code must be at most 50 characters'),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(150, 'Event name must be at most 150 characters'),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(150, 'Venue must be at most 150 characters'),
  category: categorySchema,
  dateTime: z.coerce
    .date({ invalid_type_error: 'Please provide a valid event date and time' }),
  ticketPrice: z
    .number({ required_error: 'Ticket price is required', invalid_type_error: 'Ticket price must be a number' })
    .finite('Ticket price must be a valid number')
    .min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z
    .number({ required_error: 'Seats available is required', invalid_type_error: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
};

export const createEventSchema = z.object(baseEventFields).refine(
  (data) => data.dateTime.getTime() > Date.now(),
  {
    message: 'Event date and time must be in the future',
    path: ['dateTime'],
  },
);

export const updateEventSchema = z
  .object({
    eventCode: baseEventFields.eventCode.optional(),
    name: baseEventFields.name.optional(),
    venue: baseEventFields.venue.optional(),
    category: categorySchema.optional(),
    dateTime: baseEventFields.dateTime.optional(),
    ticketPrice: baseEventFields.ticketPrice.optional(),
    seatsAvailable: baseEventFields.seatsAvailable.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update an event',
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
