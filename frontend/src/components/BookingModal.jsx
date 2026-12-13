import { useState } from 'react';
import { AlertCircle, Calendar, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatEventDate } from '../utils/formatters';
import Spinner from './Spinner';

export default function BookingModal({ event, onClose, onBooked }) {
  const { showToast } = useToast();
  const [ticketInput, setTicketInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!event) return null;

  const isWholeNumber = /^\d+$/.test(ticketInput.trim());
  const parsedCount = isWholeNumber ? Number(ticketInput.trim()) : NaN;
  const isValidCount =
    Number.isInteger(parsedCount) &&
    parsedCount >= 1 &&
    parsedCount <= event.seatsAvailable;

  let validationMessage = '';
  if (!ticketInput.trim()) {
    validationMessage = 'Please enter the number of tickets.';
  } else if (!isWholeNumber) {
    validationMessage = 'Ticket count must be a whole number.';
  } else if (parsedCount < 1) {
    validationMessage = 'You must book at least 1 ticket.';
  } else if (parsedCount > event.seatsAvailable) {
    validationMessage = `Only ${event.seatsAvailable} seats are available.`;
  }

  const totalPrice = isValidCount ? parsedCount * event.ticketPrice : 0;

  const adjustCount = (delta) => {
    const current = isWholeNumber ? parsedCount : 1;
    const next = Math.min(Math.max(1, current + delta), event.seatsAvailable);
    setTicketInput(String(next));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidCount) return;

    setSubmitting(true);
    setError('');
    try {
      await api.post('/bookings', {
        eventId: event._id,
        ticketCount: parsedCount,
      });
      showToast(
        `Booked ${parsedCount} ${parsedCount === 1 ? 'ticket' : 'tickets'} for ${event.name}!`,
        'success'
      );
      onBooked?.();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to complete booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
              {event.eventCode}
            </span>
            <h2 id="booking-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center justify-between pt-1 text-xs font-medium text-slate-500">
            <span>Price per ticket: {formatCurrency(event.ticketPrice)}</span>
            <span>Available: {event.seatsAvailable}</span>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="ticketCount"
              className="block text-sm font-medium text-slate-700"
            >
              Number of Tickets
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustCount(-1)}
                disabled={submitting || parsedCount <= 1}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease ticket count"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="ticketCount"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={ticketInput}
                onChange={(e) => {
                  setTicketInput(e.target.value);
                  setError('');
                }}
                className="h-10 w-full rounded-xl border border-slate-300 px-3 text-center text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => adjustCount(1)}
                disabled={submitting || parsedCount >= event.seatsAvailable}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase ticket count"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {validationMessage && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{validationMessage}</p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Total Price</span>
            <span className="text-xl font-bold text-indigo-700">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidCount || submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300"
            >
              {submitting ? (
                <>
                  <Spinner size="sm" />
                  <span>Booking...</span>
                </>
              ) : (
                <>
                  <Ticket className="h-4 w-4" />
                  <span>Confirm Booking</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
