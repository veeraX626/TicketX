import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import * as bookingService from '../src/services/booking.service';
import { BookingItem } from '../src/types/api.types';

vi.mock('../src/services/booking.service');

const futureIso = new Date(Date.now() + 5 * 86400000).toISOString();
const pastIso = new Date(Date.now() - 86400000).toISOString();

const sampleBookings: BookingItem[] = [
  {
    id: 'bk-upcoming',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 120,
    status: 'CONFIRMED',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'TX-01',
      name: 'Future Rock Concert',
      venue: 'Mumbai Arena',
      category: 'CONCERT',
      dateTime: futureIso,
      ticketPrice: 60,
      seatsAvailable: 10,
    },
  },
  {
    id: 'bk-cancelled',
    userId: 'u1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 50,
    status: 'CANCELLED',
    bookedAt: new Date().toISOString(),
    cancelledAt: new Date().toISOString(),
    event: {
      id: 'evt-2',
      eventCode: 'TX-02',
      name: 'Cancelled Comedy Show',
      venue: 'Club Hall',
      category: 'THEATRE',
      dateTime: futureIso,
      ticketPrice: 50,
      seatsAvailable: 20,
    },
  },
  {
    id: 'bk-past',
    userId: 'u1',
    eventId: 'evt-3',
    tickets: 3,
    totalPrice: 90,
    status: 'CONFIRMED',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      id: 'evt-3',
      eventCode: 'TX-03',
      name: 'Past Tech Talk',
      venue: 'Old Auditorium',
      category: 'CONFERENCE',
      dateTime: pastIso,
      ticketPrice: 30,
      seatsAvailable: 5,
    },
  },
];

describe('Frontend My Bookings & Cancellation', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('ticketx_token', 'tok');
    localStorage.setItem(
      'ticketx_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
    );
    vi.clearAllMocks();
  });

  it('lists bookings and renders Cancel button ONLY for confirmed upcoming bookings', async () => {
    vi.mocked(bookingService.getMyBookings).mockResolvedValueOnce(sampleBookings);

    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Future Rock Concert')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Comedy Show')).toBeInTheDocument();
    expect(screen.getByText('Past Tech Talk')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('confirms cancellation via dialog, calls cancelBooking, and updates status to CANCELLED', async () => {
    vi.mocked(bookingService.getMyBookings).mockResolvedValueOnce([sampleBookings[0]]);
    vi.mocked(bookingService.cancelBooking).mockResolvedValueOnce({
      ...sampleBookings[0],
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const cancelBtn = await screen.findByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    expect(await screen.findByText(/are you sure you want to cancel/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith('bk-upcoming');
    });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
  });
});
