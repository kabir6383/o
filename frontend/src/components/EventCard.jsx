import { useState } from 'react';
import { Calendar, MapPin, Tag, Ticket, Users } from 'lucide-react';
import {
  CATEGORY_BADGE_CLASSES,
  formatCurrency,
  formatEventDate,
} from '../utils/formatters';

export default function EventCard({ event, onBook }) {
  const [renderedAt] = useState(() => Date.now());
  const isPast = new Date(event.dateTime).getTime() <= renderedAt;
  const isSoldOut = event.seatsAvailable === 0;
  const isDisabled = isPast || isSoldOut;

  const badgeClass =
    CATEGORY_BADGE_CLASSES[event.category] ||
    'bg-slate-100 text-slate-700 border-slate-200';

  const buttonLabel = isPast
    ? 'Event Passed'
    : isSoldOut
    ? 'Sold Out'
    : 'Book Tickets';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
            <Tag className="h-3 w-3 text-slate-500" />
            {event.eventCode}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClass}`}
          >
            {event.category}
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-slate-900">{event.name}</h3>

        <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatEventDate(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {isSoldOut ? (
                <span className="font-semibold text-rose-600">0 seats left (Sold Out)</span>
              ) : (
                <span>
                  <strong className="font-semibold text-slate-900">{event.seatsAvailable}</strong>{' '}
                  {event.seatsAvailable === 1 ? 'seat' : 'seats'} available
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Price</p>
          <p className="text-xl font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBook(event)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            isDisabled
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
          }`}
        >
          <Ticket className="h-4 w-4" />
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
