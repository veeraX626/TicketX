import { Calendar, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import React from 'react';
import { EventSearchParams } from '../types/api.types';

interface SearchFiltersProps {
  filters: EventSearchParams;
  onChange: (next: EventSearchParams) => void;
  onSearch: () => void;
  onReset: () => void;
  isSearching?: boolean;
}

export function SearchFilters({
  filters,
  onChange,
  onSearch,
  onReset,
  isSearching = false,
}: SearchFiltersProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch();
  };

  const update = (key: keyof EventSearchParams, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <span>Search &amp; Filter Events</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Event name"
            placeholder="Search by event name..."
            value={filters.name ?? ''}
            onChange={(e) => update('name', e.target.value)}
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Venue"
            placeholder="Filter by venue..."
            value={filters.venue ?? ''}
            onChange={(e) => update('venue', e.target.value)}
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <select
          aria-label="Category"
          value={filters.category ?? ''}
          onChange={(e) => update('category', e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">All Categories</option>
          <option value="CONCERT">Concert</option>
          <option value="CONFERENCE">Conference</option>
          <option value="SPORTS">Sports</option>
          <option value="THEATRE">Theatre</option>
          <option value="OTHER">Other</option>
        </select>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label="Min price"
            placeholder="Min $"
            value={filters.minPrice ?? ''}
            onChange={(e) => update('minPrice', e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label="Max price"
            placeholder="Max $"
            value={filters.maxPrice ?? ''}
            onChange={(e) => update('maxPrice', e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <Calendar className="h-4 w-4 text-slate-400" />
          <span>From</span>
          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate ?? ''}
            onChange={(e) => update('startDate', e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
          />
          <span>To</span>
          <input
            type="date"
            aria-label="End date"
            value={filters.endDate ?? ''}
            onChange={(e) => update('endDate', e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={isSearching}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <Search className="h-4 w-4" />
          <span>{isSearching ? 'Searching...' : 'Search'}</span>
        </button>
      </div>
    </form>
  );
}
