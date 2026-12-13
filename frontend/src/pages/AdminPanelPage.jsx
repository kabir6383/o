import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Plus,
  PlusCircle,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  CATEGORY_BADGE_CLASSES,
  EVENT_CATEGORIES,
  formatCurrency,
  formatEventDate,
  toDateTimeLocalInput,
} from '../utils/formatters';
import Spinner from '../components/Spinner';

const EMPTY_EVENT_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

export default function AdminPanelPage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit Event Modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [formError, setFormError] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Add Seats Modal state
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState('10');
  const [seatsError, setSeatsError] = useState('');
  const [addingSeats, setAddingSeats] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    const response = await api.get('/events');
    return response.data?.events || [];
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await loadEvents();
      setEvents(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, [loadEvents]);

  useEffect(() => {
    let cancelled = false;
    loadEvents()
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

  const openCreateModal = () => {
    setEditingEvent(null);
    setEventForm(EMPTY_EVENT_FORM);
    setFormError('');
    setEventModalOpen(true);
  };

  const openEditModal = (event) => {
    setEditingEvent(event);
    setEventForm({
      eventCode: event.eventCode || '',
      name: event.name || '',
      venue: event.venue || '',
      category: event.category || 'concert',
      dateTime: toDateTimeLocalInput(event.dateTime),
      ticketPrice: String(event.ticketPrice ?? ''),
      seatsAvailable: String(event.seatsAvailable ?? ''),
    });
    setFormError('');
    setEventModalOpen(true);
  };

  const handleEventSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const price = Number(eventForm.ticketPrice);
    const seats = Number(eventForm.seatsAvailable);

    if (
      !eventForm.eventCode.trim() ||
      !eventForm.name.trim() ||
      !eventForm.venue.trim() ||
      !eventForm.dateTime
    ) {
      setFormError('All fields are required.');
      return;
    }

    if (Number.isNaN(price) || price < 0) {
      setFormError('Ticket price must be 0 or greater.');
      return;
    }

    if (!Number.isInteger(seats) || seats < 0) {
      setFormError('Seats available must be a whole number >= 0.');
      return;
    }

    const payload = {
      eventCode: eventForm.eventCode.trim(),
      name: eventForm.name.trim(),
      venue: eventForm.venue.trim(),
      category: eventForm.category,
      dateTime: new Date(eventForm.dateTime).toISOString(),
      ticketPrice: price,
      seatsAvailable: seats,
    };

    setSavingEvent(true);
    try {
      if (editingEvent) {
        await api.put(`/events/${editingEvent._id}`, payload);
        showToast(`Updated event "${payload.name}".`, 'success');
      } else {
        await api.post('/events', payload);
        showToast(`Created event "${payload.name}".`, 'success');
      }
      setEventModalOpen(false);
      await fetchEvents();
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save event.'));
    } finally {
      setSavingEvent(false);
    }
  };

  const handleAddSeatsSubmit = async (e) => {
    e.preventDefault();
    setSeatsError('');

    const parsed = Number(seatsToAdd);
    if (!/^\d+$/.test(seatsToAdd.trim()) || !Number.isInteger(parsed) || parsed < 1) {
      setSeatsError('Enter a whole number of at least 1 seat.');
      return;
    }

    setAddingSeats(true);
    try {
      await api.post(`/events/${seatsTarget._id}/add-seats`, { seats: parsed });
      showToast(`Added ${parsed} seats to "${seatsTarget.name}".`, 'success');
      setSeatsTarget(null);
      await fetchEvents();
    } catch (err) {
      setSeatsError(getErrorMessage(err, 'Failed to add seats.'));
    } finally {
      setAddingSeats(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/events/${deleteTarget._id}`);
      showToast(`Deleted event "${deleteTarget.name}".`, 'info');
      setDeleteTarget(null);
      await fetchEvents();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to delete event.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Workspace
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create new events, update schedules, adjust seat capacity, or remove listings.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Spinner size="lg" label="Loading events..." />
        </div>
      ) : events.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No upcoming events</h2>
          <p className="mt-1 text-sm text-slate-500">
            Click &ldquo;Create Event&rdquo; above to publish your first event.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Venue &amp; Date</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => {
                  const badgeClass =
                    CATEGORY_BADGE_CLASSES[event.category] ||
                    'bg-slate-100 text-slate-700 border-slate-200';
                  return (
                    <tr key={event._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {event.eventCode}
                        </span>
                        <div className="mt-1 font-semibold text-slate-900">{event.name}</div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClass}`}
                        >
                          {event.category}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        <div>{event.venue}</div>
                        <div className="text-xs text-slate-400">
                          {formatEventDate(event.dateTime)}
                        </div>
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {formatCurrency(event.ticketPrice)}
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-semibold text-slate-900">
                          {event.seatsAvailable}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSeatsTarget(event);
                              setSeatsToAdd('10');
                              setSeatsError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-xl font-bold text-slate-900">
                {editingEvent ? 'Edit Event' : 'Create New Event'}
              </h2>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleEventSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Event Code
                  </label>
                  <input
                    type="text"
                    value={eventForm.eventCode}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, eventCode: e.target.value }))
                    }
                    placeholder="CONC-2026"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <select
                    value={eventForm.category}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className={`${inputClass} capitalize`}
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="capitalize">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Event Name
                </label>
                <input
                  type="text"
                  value={eventForm.name}
                  onChange={(e) =>
                    setEventForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Symphony Under the Stars"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Venue
                </label>
                <input
                  type="text"
                  value={eventForm.venue}
                  onChange={(e) =>
                    setEventForm((prev) => ({ ...prev, venue: e.target.value }))
                  }
                  placeholder="Grand Opera Hall"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={eventForm.dateTime}
                  onChange={(e) =>
                    setEventForm((prev) => ({ ...prev, dateTime: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ticket Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={eventForm.ticketPrice}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, ticketPrice: e.target.value }))
                    }
                    placeholder="75"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Seats Available
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={eventForm.seatsAvailable}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, seatsAvailable: e.target.value }))
                    }
                    placeholder="200"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  disabled={savingEvent}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-indigo-400"
                >
                  {savingEvent ? (
                    <>
                      <Spinner size="sm" className="text-white" />
                      <span>Saving...</span>
                    </>
                  ) : editingEvent ? (
                    'Save Changes'
                  ) : (
                    'Create Event'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Seats Modal */}
      {seatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Add Seats</h2>
              <button
                type="button"
                onClick={() => setSeatsTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Increase capacity for <strong>{seatsTarget.name}</strong> (currently{' '}
              {seatsTarget.seatsAvailable} seats).
            </p>

            {seatsError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{seatsError}</span>
              </div>
            )}

            <form onSubmit={handleAddSeatsSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Seats to Add
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatsTarget(null)}
                  disabled={addingSeats}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-emerald-400"
                >
                  {addingSeats ? (
                    <>
                      <Spinner size="sm" className="text-white" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    'Add Seats'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Delete Event?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete <strong>{deleteTarget.name}</strong> (
              {deleteTarget.eventCode})? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-rose-400"
              >
                {deleting ? (
                  <>
                    <Spinner size="sm" className="text-white" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  'Delete Event'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
