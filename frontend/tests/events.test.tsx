import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { EventsPage } from '../src/pages/EventsPage';
import * as bookingService from '../src/services/booking.service';
import * as eventService from '../src/services/event.service';
import { EventItem } from '../src/types/api.types';

vi.mock('../src/services/event.service');
vi.mock('../src/services/booking.service');

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'TX-CON-01',
    name: 'Indie Rock Night',
    venue: 'Mumbai Arena',
    category: 'CONCERT',
    dateTime: futureDate(5),
    ticketPrice: 50,
    seatsAvailable: 12,
  },
  {
    id: 'evt-2',
    eventCode: 'TX-SPT-02',
    name: 'Sold Out Derby',
    venue: 'National Stadium',
    category: 'SPORTS',
    dateTime: futureDate(8),
    ticketPrice: 90,
    seatsAvailable: 0,
  },
  {
    id: 'evt-3',
    eventCode: 'TX-OLD-03',
    name: 'Started Play',
    venue: 'City Theatre',
    category: 'THEATRE',
    dateTime: new Date(Date.now() - 3600 * 1000).toISOString(),
    ticketPrice: 35,
    seatsAvailable: 20,
  },
];

describe('Frontend Events Dashboard, Search & Booking', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ticketx_token', 'valid-token');
    localStorage.setItem(
      'ticketx_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.clearAllMocks();
  });

  it('displays upcoming events and disables Book button for sold-out and started events', async () => {
    vi.mocked(eventService.getUpcomingEvents).mockResolvedValueOnce(sampleEvents);

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Derby')).toBeInTheDocument();
    expect(screen.getByText('Started Play')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out|event started/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();
  });

  it('filters events via searchEvents and allows booking tickets with live total price', async () => {
    vi.mocked(eventService.getUpcomingEvents).mockResolvedValueOnce(sampleEvents);
    vi.mocked(eventService.searchEvents).mockResolvedValueOnce([sampleEvents[0]]);
    vi.mocked(bookingService.bookTickets).mockResolvedValueOnce({
      id: 'bk-1',
      userId: 'u1',
      eventId: 'evt-1',
      tickets: 2,
      totalPrice: 100,
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'Indie');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(eventService.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Indie' }),
      );
    });

    const bookBtn = screen.getByRole('button', { name: /book tickets/i });
    await user.click(bookBtn);

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');

    expect(screen.getByText(/\$100\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingService.bookTickets).toHaveBeenCalledWith('evt-1', 2);
    });
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
  });

  it('displays an error alert if loading events fails', async () => {
    vi.mocked(eventService.getUpcomingEvents).mockRejectedValueOnce(
      new Error('Failed to load events'),
    );

    render(
      <MemoryRouter>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load events');
  });
});
