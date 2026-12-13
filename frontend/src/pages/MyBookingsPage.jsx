import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatEventDate } from '../utils/formatters';
import Spinner from '../components/Spinner';

const STATUS_BADGE_CLASSES = {
  confirmed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  cancelled: 'border-slate-200 bg-slate-100 text-slate-600',
};

export default function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    const response = await api.get('/bookings/my');
    const data = response.data?.bookings ?? response.data ?? [];
    return Array.isArray(data) ? data : [];
  }, []);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await loadBookings();
      setBookings(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, [loadBookings]);

  useEffect(() => {
    let cancelled = false;
    loadBookings()
      .then((data) => {
        if (!cancelled) {
          setBookings(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load your bookings.'));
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
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    try {
      await api.patch(`/bookings/${bookingId}/cancel`);
      showToast('Booking cancelled and seats restored.', 'info');
      await fetchBookings();
    } catch (err) {
      const message = getErrorMessage(err, 'Failed to cancel booking.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review your confirmed and cancelled event tickets.
        </p>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Spinner size="lg" label="Loading your bookings..." />
        </div>
      ) : bookings.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Ticket className="h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No bookings yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming events on the dashboard to reserve your first tickets.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = booking.event || booking.eventId || {};
            const status = (booking.status || 'confirmed').toLowerCase();
            const isConfirmed = status === 'confirmed';
            const isFutureEvent = event.dateTime
              ? new Date(event.dateTime) > new Date()
              : false;
            const canCancel = isConfirmed && isFutureEvent;

            const ticketCount =
              booking.ticketCount ?? booking.ticketsBooked ?? booking.seats ?? 1;
            const totalPrice =
              booking.totalPrice ?? ticketCount * Number(event.ticketPrice || 0);

            const statusBadgeClass =
              STATUS_BADGE_CLASSES[status] || STATUS_BADGE_CLASSES.cancelled;

            return (
              <article
                key={booking._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${statusBadgeClass}`}
                    >
                      {status}
                    </span>
                    {event.eventCode && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {event.eventCode}
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {event.name || 'Event'}
                  </h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    {event.venue && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {event.venue}
                      </span>
                    )}
                    {event.dateTime && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {formatEventDate(event.dateTime)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium text-slate-500">
                      {ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(totalPrice)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => handleCancel(booking._id)}
                      disabled={cancellingId === booking._id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {cancellingId === booking._id ? (
                        <>
                          <Spinner size="sm" className="text-rose-700" />
                          <span>Cancelling...</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" />
                          <span>Cancel</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
