import { EventCategory, EventItem, EventSearchParams } from '../types/api.types';
import { apiClient, extractApiErrorMessage } from './api';

export interface EventFormPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export async function getUpcomingEvents(): Promise<EventItem[]> {
  try {
    const { data } = await apiClient.get<{ events: EventItem[] }>('/events');
    return data.events;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to load events'));
  }
}

export async function searchEvents(params: EventSearchParams): Promise<EventItem[]> {
  try {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await apiClient.get<{ events: EventItem[] }>('/events/search', {
      params: cleanParams,
    });
    return data.events;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to search events'));
  }
}

export async function createEvent(payload: EventFormPayload): Promise<EventItem> {
  try {
    const { data } = await apiClient.post<{ event: EventItem }>('/events', payload);
    return data.event;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to create event'));
  }
}

export async function updateEvent(
  id: string,
  payload: Partial<EventFormPayload>,
): Promise<EventItem> {
  try {
    const { data } = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
    return data.event;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to update event'));
  }
}

export async function deleteEvent(id: string): Promise<void> {
  try {
    await apiClient.delete(`/events/${id}`);
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to delete event'));
  }
}

export async function addEventSeats(id: string, seats: number): Promise<EventItem> {
  try {
    const { data } = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
      seats,
    });
    return data.event;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Failed to add seats'));
  }
}
