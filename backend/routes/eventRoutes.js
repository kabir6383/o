const express = require('express');
const eventController = require('../controllers/eventController');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// All event endpoints require a valid JWT
router.use(authMiddleware);

// Register /search before /:id routes so "search" is never treated as an ID parameter
router.get('/search', eventController.searchEvents);

router.get('/', eventController.getUpcomingEvents);
router.post('/', adminMiddleware, eventController.createEvent);
router.put('/:id', adminMiddleware, eventController.updateEvent);
router.delete('/:id', adminMiddleware, eventController.deleteEvent);

module.exports = router;
