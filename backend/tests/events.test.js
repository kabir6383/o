process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const User = require('../models/User');
const Event = require('../models/Event');

describe('Event Integration Tests', () => {
  let mongoServer;
  let adminToken;
  let userToken;

  const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      binary: { version: '7.0.14' },
    });
    const uri = mongoServer.getUri();
    await mongoose.connect(uri, { runtimeAdapters: { os } });
  }, 60000);

  beforeEach(async () => {
    await User.deleteMany({});
    await Event.deleteMany({});

    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
      role: 'admin',
    });

    await User.create({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'UserPassword123!',
      role: 'user',
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'AdminPassword123!' })
      .expect(200);
    adminToken = adminLogin.body.token;

    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'UserPassword123!' })
      .expect(200);
    userToken = userLogin.body.token;
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('Auth & Role Guards', () => {
    it('should return 401 for unauthenticated requests to event endpoints', async () => {
      await request(app).get('/api/events').expect(401);
      await request(app).get('/api/events/search').expect(401);
      await request(app)
        .post('/api/events')
        .send({ eventCode: 'EVT-001' })
        .expect(401);
    });

    it('should return 403 when regular user attempts to create, update, or delete an event', async () => {
      const event = await Event.create({
        eventCode: 'EVT-GUARD',
        name: 'Guard Test Concert',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: daysFromNow(10),
        ticketPrice: 50,
        seatsAvailable: 100,
      });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-NEW',
          name: 'Unauthorized Event',
          venue: 'Some Hall',
          category: 'conference',
          dateTime: daysFromNow(5),
          ticketPrice: 30,
          seatsAvailable: 50,
        })
        .expect(403);

      await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' })
        .expect(403);

      await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });
  });

  describe('POST /api/events', () => {
    it('should allow admin to create a valid event and return 201', async () => {
      const payload = {
        eventCode: 'CONC-101',
        name: 'Symphony Night',
        venue: 'Grand Opera House',
        category: 'concert',
        dateTime: daysFromNow(14).toISOString(),
        ticketPrice: 120,
        seatsAvailable: 250,
      };

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      expect(res.body.event).toBeDefined();
      expect(res.body.event.eventCode).toBe('CONC-101');
      expect(res.body.event.name).toBe('Symphony Night');
      expect(res.body.event.category).toBe('concert');
      expect(res.body.event.ticketPrice).toBe(120);
      expect(res.body.event.seatsAvailable).toBe(250);
    });

    it('should reject duplicate eventCode with 400 or 409 and clear error message', async () => {
      const payload = {
        eventCode: 'DUP-100',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: daysFromNow(20).toISOString(),
        ticketPrice: 200,
        seatsAvailable: 500,
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...payload,
          name: 'Another Summit',
        });

      expect([400, 409]).toContain(res.status);
      expect(res.body.message).toMatch(/eventCode|already exists|duplicate/i);
    });

    it('should reject invalid category, negative price, or non-integer seats with 400', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-1',
          name: 'Invalid Category Event',
          venue: 'Hall A',
          category: 'festival',
          dateTime: daysFromNow(5).toISOString(),
          ticketPrice: 50,
          seatsAvailable: 10,
        })
        .expect(400);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-2',
          name: 'Negative Price Event',
          venue: 'Hall A',
          category: 'sports',
          dateTime: daysFromNow(5).toISOString(),
          ticketPrice: -10,
          seatsAvailable: 10,
        })
        .expect(400);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-3',
          name: 'Float Seats Event',
          venue: 'Hall A',
          category: 'theatre',
          dateTime: daysFromNow(5).toISOString(),
          ticketPrice: 25,
          seatsAvailable: 10.5,
        })
        .expect(400);
    });
  });

  describe('GET /api/events', () => {
    it('should return only upcoming events sorted by dateTime ascending', async () => {
      await Event.create([
        {
          eventCode: 'PAST-1',
          name: 'Past Concert',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: daysFromNow(-2),
          ticketPrice: 40,
          seatsAvailable: 100,
        },
        {
          eventCode: 'FUT-2',
          name: 'Later Conference',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: daysFromNow(15),
          ticketPrice: 150,
          seatsAvailable: 300,
        },
        {
          eventCode: 'FUT-1',
          name: 'Soonest Match',
          venue: 'City Stadium',
          category: 'sports',
          dateTime: daysFromNow(3),
          ticketPrice: 75,
          seatsAvailable: 1000,
        },
      ]);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(Array.isArray(res.body.events)).toBe(true);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('FUT-1');
      expect(res.body.events[1].eventCode).toBe('FUT-2');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await Event.create([
        {
          eventCode: 'SRCH-PAST',
          name: 'Past Rock Show',
          venue: 'Madison Square Garden',
          category: 'concert',
          dateTime: daysFromNow(-5),
          ticketPrice: 90,
          seatsAvailable: 200,
        },
        {
          eventCode: 'SRCH-1',
          name: 'Rock Legends Live',
          venue: 'Madison Square Garden',
          category: 'concert',
          dateTime: daysFromNow(5),
          ticketPrice: 80,
          seatsAvailable: 500,
        },
        {
          eventCode: 'SRCH-2',
          name: 'NodeJS Global Conference',
          venue: 'Moscone West',
          category: 'conference',
          dateTime: daysFromNow(10),
          ticketPrice: 250,
          seatsAvailable: 400,
        },
        {
          eventCode: 'SRCH-3',
          name: 'Championship Finals',
          venue: 'Wembley Stadium',
          category: 'sports',
          dateTime: daysFromNow(20),
          ticketPrice: 150,
          seatsAvailable: 2000,
        },
        {
          eventCode: 'SRCH-4',
          name: 'Hamlet Drama Night',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: daysFromNow(30),
          ticketPrice: 45,
          seatsAvailable: 120,
        },
      ]);
    });

    it('should filter upcoming events by name (case-insensitive regex) and exclude past events', async () => {
      const res = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-1');
    });

    it('should filter upcoming events by venue (case-insensitive regex)', async () => {
      const res = await request(app)
        .get('/api/events/search?venue=moscone')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('should filter upcoming events by exact category', async () => {
      const res = await request(app)
        .get('/api/events/search?category=theatre')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-4');
    });

    it('should filter upcoming events by date range (startDate & endDate)', async () => {
      const startDate = daysFromNow(8).toISOString();
      const endDate = daysFromNow(22).toISOString();

      const res = await request(app)
        .get(`/api/events/search?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e) => e.eventCode)).toEqual(['SRCH-2', 'SRCH-3']);
    });

    it('should filter upcoming events by price range (minPrice & maxPrice)', async () => {
      const res = await request(app)
        .get('/api/events/search?minPrice=60&maxPrice=160')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e) => e.eventCode)).toEqual(['SRCH-1', 'SRCH-3']);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('should allow admin to update event details including keeping its own eventCode', async () => {
      const event = await Event.create({
        eventCode: 'UPD-1',
        name: 'Original Title',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: daysFromNow(7),
        ticketPrice: 60,
        seatsAvailable: 100,
      });

      const res = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-1',
          name: 'Updated Title',
          ticketPrice: 75,
        })
        .expect(200);

      expect(res.body.event.name).toBe('Updated Title');
      expect(res.body.event.ticketPrice).toBe(75);
      expect(res.body.event.eventCode).toBe('UPD-1');
    });

    it('should reject updating eventCode to one used by another event with 400 or 409', async () => {
      await Event.create({
        eventCode: 'EXISTING-CODE',
        name: 'First Event',
        venue: 'Venue A',
        category: 'conference',
        dateTime: daysFromNow(7),
        ticketPrice: 100,
        seatsAvailable: 50,
      });

      const secondEvent = await Event.create({
        eventCode: 'SECOND-CODE',
        name: 'Second Event',
        venue: 'Venue B',
        category: 'sports',
        dateTime: daysFromNow(9),
        ticketPrice: 80,
        seatsAvailable: 80,
      });

      const res = await request(app)
        .put(`/api/events/${secondEvent._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EXISTING-CODE' });

      expect([400, 409]).toContain(res.status);
      expect(res.body.message).toMatch(/eventCode|already in use|duplicate/i);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('should allow admin to delete an event by ID', async () => {
      const event = await Event.create({
        eventCode: 'DEL-1',
        name: 'To Be Deleted',
        venue: 'Hall Z',
        category: 'theatre',
        dateTime: daysFromNow(12),
        ticketPrice: 55,
        seatsAvailable: 90,
      });

      await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const deleted = await Event.findById(event._id);
      expect(deleted).toBeNull();
    });
  });
});
