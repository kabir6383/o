process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../app');
const User = require('../models/User');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// Mount lightweight test routes onto app to verify middleware guards end-to-end
app.get('/api/test/protected', authMiddleware, (req, res) => {
  res.status(200).json({ message: 'Protected access granted', user: req.user });
});

app.get('/api/test/admin', authMiddleware, adminMiddleware, (req, res) => {
  res.status(200).json({ message: 'Admin access granted', user: req.user });
});

describe('Auth Integration Tests', () => {
  let mongoServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      binary: { version: '7.0.14' },
    });
    const uri = mongoServer.getUri();
    await mongoose.connect(uri, { runtimeAdapters: { os } });
  }, 60000);

  beforeEach(async () => {
    await User.deleteMany({});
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

  describe('POST /api/auth/register', () => {
    it('should register a new user, hash password, return 201 without password, and issue a JWT', async () => {
      const payload = {
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'StrongPassword123!',
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send(payload)
        .expect(201);

      expect(res.body.token).toBeDefined();
      expect(typeof res.body.token).toBe('string');

      expect(res.body.user).toBeDefined();
      expect(res.body.user.name).toBe('Alice Johnson');
      expect(res.body.user.email).toBe('alice@example.com');
      expect(res.body.user.role).toBe('user');
      expect(res.body.user.password).toBeUndefined();

      const savedUser = await User.findOne({ email: 'alice@example.com' });
      expect(savedUser).not.toBeNull();
      expect(savedUser.password).not.toBe(payload.password);

      const isMatch = await bcrypt.compare(payload.password, savedUser.password);
      expect(isMatch).toBe(true);

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.id).toBe(savedUser._id.toString());
      expect(decoded.role).toBe('user');
    });

    it('should reject duplicate email registration with 400', async () => {
      const userData = {
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'Password123!',
      };

      await request(app).post('/api/auth/register').send(userData).expect(201);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Bob Duplicate',
          email: 'BOB@example.com',
          password: 'AnotherPassword123!',
        })
        .expect(400);

      expect(res.body.message).toBeDefined();
    });

    it('should reject registration with missing required fields with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'incomplete@example.com' })
        .expect(400);

      expect(res.body.message).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await User.create({
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        password: 'CorrectPassword123!',
        role: 'user',
      });
    });

    it('should login with valid credentials and return 200 with JWT containing id and role', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'Charlie@Example.com',
          password: 'CorrectPassword123!',
        })
        .expect(200);

      expect(res.body.token).toBeDefined();
      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.id).toBeDefined();
      expect(decoded.role).toBe('user');

      if (res.body.user) {
        expect(res.body.user.password).toBeUndefined();
      }
    });

    it('should reject login with wrong password with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'charlie@example.com',
          password: 'WrongPassword!',
        })
        .expect(401);

      expect(res.body.message).toBeDefined();
      expect(res.body.token).toBeUndefined();
    });

    it('should reject login for non-existent email with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nobody@example.com',
          password: 'SomePassword123!',
        })
        .expect(401);

      expect(res.body.message).toBeDefined();
    });
  });

  describe('Protected and Admin Route Guards', () => {
    let userToken;
    let adminToken;

    beforeEach(async () => {
      const regularUser = await User.create({
        name: 'Regular User',
        email: 'user@example.com',
        password: 'UserPass123!',
        role: 'user',
      });

      const adminUser = await User.create({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'AdminPass123!',
        role: 'admin',
      });

      const userLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: regularUser.email, password: 'UserPass123!' })
        .expect(200);
      userToken = userLogin.body.token;

      const adminLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: adminUser.email, password: 'AdminPass123!' })
        .expect(200);
      adminToken = adminLogin.body.token;
    });

    it('should return 401 when accessing protected route without token', async () => {
      await request(app).get('/api/test/protected').expect(401);
    });

    it('should return 401 when accessing protected route with invalid token', async () => {
      await request(app)
        .get('/api/test/protected')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);
    });

    it('should allow access to protected route with valid Bearer token and attach req.user', async () => {
      const res = await request(app)
        .get('/api/test/protected')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBeDefined();
      expect(res.body.user.role).toBe('user');
    });

    it('should return 403 when non-admin user accesses admin route', async () => {
      const res = await request(app)
        .get('/api/test/admin')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      expect(res.body.message).toBeDefined();
    });

    it('should allow admin user to access admin route', async () => {
      const res = await request(app)
        .get('/api/test/admin')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.user).toBeDefined();
      expect(res.body.user.role).toBe('admin');
    });
  });
});
