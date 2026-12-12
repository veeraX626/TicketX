import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { EventCategory, EventItem } from '../types/api.types';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

const CATEGORY_BADGES: Record<EventCategory, string> = {
  CONCERT: 'bg-purple-50 text-purple-700 border-purple-200',
  CONFERENCE: 'bg-sky-50 text-sky-700 border-sky-200',
  SPORTS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  THEATRE: 'bg-amber-50 text-amber-700 border-amber-200',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-200',
};

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = isEventPast(event.dateTime);
  const isDisabled = soldOut || started;

  const buttonLabel = started
    ? 'Event Started'
    : soldOut
      ? 'Sold Out'
      : 'Book Tickets';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              CATEGORY_BADGES[event.category] ?? CATEGORY_BADGES.OTHER
            }`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h2 className="text-lg font-bold tracking-tight text-slate-900">{event.name}</h2>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span
              className={
                soldOut
                  ? 'font-medium text-rose-600'
                  : event.seatsAvailable <= 10
                    ? 'font-medium text-amber-600'
                    : 'text-slate-600'
              }
            >
              {soldOut ? 'No seats left' : `${event.seatsAvailable} seats available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="block text-xs text-slate-400">Price per ticket</span>
          <span className="text-xl font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBookClick(event)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Ticket className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
