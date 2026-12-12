import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Number of tickets is required',
      invalid_type_error: 'Number of tickets must be a whole number',
    })
    .int('Number of tickets must be a whole number')
    .min(1, 'Number of tickets must be at least 1'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Number of seats is required',
      invalid_type_error: 'Number of seats must be a whole number',
    })
    .int('Number of seats must be a whole number')
    .min(1, 'Number of seats must be at least 1'),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID format'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
