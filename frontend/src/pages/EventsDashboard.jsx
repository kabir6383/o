import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarX2, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { EVENT_CATEGORIES } from '../utils/formatters';
import EventCard from '../components/EventCard';
import BookingModal from '../components/BookingModal';
import Spinner from '../components/Spinner';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export default function EventsDashboard() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadEvents = useCallback(async (activeFilters) => {
    const params = {};
    for (const [key, value] of Object.entries(activeFilters)) {
      if (String(value).trim() !== '') {
        params[key] = String(value).trim();
      }
    }

    const hasFilters = Object.keys(params).length > 0;
    const response = hasFilters
      ? await api.get('/events/search', { params })
      : await api.get('/events');

    return response.data?.events || [];
  }, []);

  const fetchEvents = useCallback(
    async (activeFilters) => {
      setLoading(true);
      setError('');
      try {
        const data = await loadEvents(activeFilters);
        setEvents(data);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load events.'));
      } finally {
        setLoading(false);
      }
    },
    [loadEvents]
  );

  useEffect(() => {
    let cancelled = false;
    loadEvents(INITIAL_FILTERS)
      .then((data) => {
        if (!cancelled) {
          setEvents(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load events.'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadEvents]);

  const handleFilterChange = (field) => (e) => {
    setFilters((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    fetchEvents(INITIAL_FILTERS);
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Discover concerts, conferences, sports matches, and theatre performances.
          </p>
        </div>
        <span className="text-sm font-medium text-slate-500">
          {loading ? 'Loading...' : `${events.length} ${events.length === 1 ? 'event' : 'events'} found`}
        </span>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <span>Search &amp; Filter Events</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-slate-600">
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              value={filters.name}
              onChange={handleFilterChange('name')}
              placeholder="Search by name..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={filters.venue}
              onChange={handleFilterChange('venue')}
              placeholder="Search by venue..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-slate-600">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={handleFilterChange('category')}
              className={`${inputClass} capitalize`}
            >
              <option value="">All Categories</option>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category} className="capitalize">
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-slate-600">
                Min Price (₹)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                value={filters.minPrice}
                onChange={handleFilterChange('minPrice')}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-slate-600">
                Max Price (₹)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                value={filters.maxPrice}
                onChange={handleFilterChange('maxPrice')}
                placeholder="500"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-start-date" className="mb-1 block text-xs font-medium text-slate-600">
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate}
              onChange={handleFilterChange('startDate')}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="mb-1 block text-xs font-medium text-slate-600">
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate}
              onChange={handleFilterChange('endDate')}
              className={inputClass}
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:bg-indigo-400"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Spinner size="lg" label="Loading upcoming events..." />
        </div>
      ) : events.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <CalendarX2 className="h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No upcoming events found</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Try adjusting or resetting your search filters to see all available upcoming events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event._id} event={event} onBook={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={() => fetchEvents(filters)}
        />
      )}
    </div>
  );
}
