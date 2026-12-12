export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'OTHER';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}
