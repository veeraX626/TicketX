import {
  CreateEventRecordInput,
  EventRecord,
  IEventRepository,
  UpdateEventRecordInput,
} from '../repositories/event.repository';
import { EventSearchFilters } from '../types/event.types';
import { ConflictError, NotFoundError } from '../utils/errors';

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventRecordInput): Promise<EventRecord> {
    const normalizedCode = this.normalizeEventCode(input.eventCode);
    const existing = await this.eventRepository.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictError(`Event with code '${normalizedCode}' already exists`);
    }

    return this.eventRepository.create({
      ...input,
      eventCode: normalizedCode,
    });
  }

  async listUpcomingEvents(): Promise<EventRecord[]> {
    return this.eventRepository.findUpcoming(new Date());
  }

  async searchEvents(filters: EventSearchFilters): Promise<EventRecord[]> {
    return this.eventRepository.search(filters, new Date());
  }

  async updateEvent(id: string, input: UpdateEventRecordInput): Promise<EventRecord> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError('Event not found');
    }

    const updatePayload: UpdateEventRecordInput = { ...input };

    if (input.eventCode !== undefined) {
      const normalizedCode = this.normalizeEventCode(input.eventCode);
      const codeOwner = await this.eventRepository.findByCode(normalizedCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`Event with code '${normalizedCode}' already exists`);
      }
      updatePayload.eventCode = normalizedCode;
    }

    const updated = await this.eventRepository.update(id, updatePayload);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const deleted = await this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }

  private normalizeEventCode(eventCode: string): string {
    return eventCode.trim().toUpperCase();
  }
}
