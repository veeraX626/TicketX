import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { getPrismaClient } from './config/prisma';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';

export interface AppDependencies {
  corsOrigin?: string;
}

/**
 * Creates and configures the Express application instance without binding a port.
 */
export function createApp(deps: AppDependencies = {}): Express {
  const app = express();
  const corsOrigin = deps.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      const prisma = getPrismaClient();
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/events', createEventRouter());
  app.use('/api/bookings', createBookingRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
