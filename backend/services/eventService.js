const mongoose = require('mongoose');
const Event = require('../models/Event');
const { HttpError } = require('./authService');

const ALLOWED_EVENT_FIELDS = [
  'eventCode',
  'name',
  'venue',
  'category',
  'dateTime',
  'ticketPrice',
  'seatsAvailable',
];

/**
 * Escape special regex characters in user-provided search text.
 * @param {string} value
 * @returns {string}
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extract only allowlisted event fields from a request payload.
 * @param {Record<string, unknown>} payload
 * @returns {Record<string, unknown>}
 */
function pickEventFields(payload = {}) {
  const picked = {};
  for (const field of ALLOWED_EVENT_FIELDS) {
    if (payload[field] !== undefined) {
      picked[field] = payload[field];
    }
  }
  return picked;
}

/**
 * Parse and validate an optional date query parameter.
 * @param {string} raw
 * @param {string} label
 * @returns {Date}
 */
function parseDateParam(raw, label) {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `Invalid ${label} date`);
  }
  return parsed;
}

/**
 * Parse and validate an optional numeric query parameter.
 * @param {string|number} raw
 * @param {string} label
 * @returns {number}
 */
function parseNumberParam(raw, label) {
  const parsed = Number(raw);
  if (Number.isNaN(parsed)) {
    throw new HttpError(400, `Invalid ${label} value`);
  }
  return parsed;
}

/**
 * Create a new event, rejecting duplicate eventCode values.
 * @param {Record<string, unknown>} payload
 */
async function createEvent(payload) {
  const data = pickEventFields(payload);

  if (data.eventCode !== undefined) {
    const trimmedCode = String(data.eventCode).trim();
    data.eventCode = trimmedCode;

    const existing = await Event.findOne({ eventCode: trimmedCode });
    if (existing) {
      throw new HttpError(409, `Event with eventCode "${trimmedCode}" already exists`);
    }
  }

  return Event.create(data);
}

/**
 * Return all upcoming events sorted by dateTime ascending.
 */
async function getUpcomingEvents() {
  const now = new Date();
  return Event.find({ dateTime: { $gt: now } }).sort({ dateTime: 1 });
}

/**
 * Search upcoming events using optional name, venue, category, date range, and price range filters.
 * @param {Record<string, string>} query
 */
async function searchEvents(query = {}) {
  const now = new Date();
  const dateFilter = { $gt: now };

  if (query.startDate) {
    dateFilter.$gte = parseDateParam(query.startDate, 'startDate');
  }
  if (query.endDate) {
    dateFilter.$lte = parseDateParam(query.endDate, 'endDate');
  }

  const filter = { dateTime: dateFilter };

  if (query.name) {
    filter.name = { $regex: escapeRegex(String(query.name).trim()), $options: 'i' };
  }
  if (query.venue) {
    filter.venue = { $regex: escapeRegex(String(query.venue).trim()), $options: 'i' };
  }
  if (query.category) {
    filter.category = String(query.category).trim();
  }

  const priceFilter = {};
  if (query.minPrice !== undefined && query.minPrice !== '') {
    priceFilter.$gte = parseNumberParam(query.minPrice, 'minPrice');
  }
  if (query.maxPrice !== undefined && query.maxPrice !== '') {
    priceFilter.$lte = parseNumberParam(query.maxPrice, 'maxPrice');
  }
  if (Object.keys(priceFilter).length > 0) {
    filter.ticketPrice = priceFilter;
  }

  return Event.find(filter).sort({ dateTime: 1 });
}

/**
 * Update an event by ID, rejecting an eventCode already owned by another event.
 * @param {string} id
 * @param {Record<string, unknown>} payload
 */
async function updateEvent(id, payload) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid event ID');
  }

  const existingEvent = await Event.findById(id);
  if (!existingEvent) {
    throw new HttpError(404, 'Event not found');
  }

  const updates = pickEventFields(payload);

  if (updates.eventCode !== undefined) {
    const trimmedCode = String(updates.eventCode).trim();
    updates.eventCode = trimmedCode;

    const conflicting = await Event.findOne({
      eventCode: trimmedCode,
      _id: { $ne: id },
    });
    if (conflicting) {
      throw new HttpError(409, `eventCode "${trimmedCode}" is already in use by another event`);
    }
  }

  return Event.findByIdAndUpdate(id, updates, {
    returnDocument: 'after',
    runValidators: true,
  });
}

/**
 * Delete an event by ID.
 * @param {string} id
 */
async function deleteEvent(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new HttpError(400, 'Invalid event ID');
  }

  const deleted = await Event.findByIdAndDelete(id);
  if (!deleted) {
    throw new HttpError(404, 'Event not found');
  }

  return deleted;
}

module.exports = {
  createEvent,
  getUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
};
