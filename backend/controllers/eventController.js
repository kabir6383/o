const eventService = require('../services/eventService');

/**
 * Handle POST /api/events
 */
async function createEvent(req, res, next) {
  try {
    const event = await eventService.createEvent(req.body || {});
    return res.status(201).json({ event });
  } catch (err) {
    return next(err);
  }
}

/**
 * Handle GET /api/events
 */
async function getUpcomingEvents(req, res, next) {
  try {
    const events = await eventService.getUpcomingEvents();
    return res.status(200).json({ events });
  } catch (err) {
    return next(err);
  }
}

/**
 * Handle GET /api/events/search
 */
async function searchEvents(req, res, next) {
  try {
    const events = await eventService.searchEvents(req.query);
    return res.status(200).json({ events });
  } catch (err) {
    return next(err);
  }
}

/**
 * Handle PUT /api/events/:id
 */
async function updateEvent(req, res, next) {
  try {
    const event = await eventService.updateEvent(req.params.id, req.body || {});
    return res.status(200).json({ event });
  } catch (err) {
    return next(err);
  }
}

/**
 * Handle DELETE /api/events/:id
 */
async function deleteEvent(req, res, next) {
  try {
    await eventService.deleteEvent(req.params.id);
    return res.status(200).json({ message: 'Event deleted successfully' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createEvent,
  getUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
};
