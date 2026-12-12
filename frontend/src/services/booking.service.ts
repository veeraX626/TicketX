import { BookingItem } from '../types/api.types';
import { apiClient, extractApiErrorMessage } from './api';

export async function bookTickets(eventId: string, tickets: number): Promise<BookingItem> {
  try {
    const { data } = await apiClient.post<{ booking: BookingItem }>(`/events/${eventId}/book`, {
      tickets,
    });
    return data.booking;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to book tickets'));
  }
}

export async function getMyBookings(): Promise<BookingItem[]> {
  try {
    const { data } = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
    return data.bookings;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to load bookings'));
  }
}

export async function cancelBooking(bookingId: string): Promise<BookingItem> {
  try {
    const { data } = await apiClient.post<{ booking: BookingItem }>(
      `/bookings/${bookingId}/cancel`,
    );
    return data.booking;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to cancel booking'));
  }
}
