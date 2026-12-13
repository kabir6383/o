const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../middleware/auth');

/**
 * Application error with an explicit HTTP status code.
 */
class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Generate a signed JWT containing the user's id and role.
 * @param {import('mongoose').Document} user
 * @returns {string}
 */
function generateToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

/**
 * Convert a User document into a safe public response object without password.
 * @param {import('mongoose').Document} user
 * @returns {{ id: string, name: string, email: string, role: string }}
 */
function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * Register a new user, enforce unique email, hash password via model hook, and issue a JWT.
 * @param {{ name?: string, email?: string, password?: string }} payload
 */
async function registerUser({ name, email, password }) {
  if (!name || !email || !password) {
    throw new HttpError(400, 'Name, email, and password are required');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new HttpError(400, 'Email is already registered');
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
  });

  const token = generateToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Authenticate an existing user by email and password and issue a JWT.
 * @param {{ email?: string, password?: string }} payload
 */
async function loginUser({ email, password }) {
  if (!email || !password) {
    throw new HttpError(400, 'Email and password are required');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(String(password));
  if (!isPasswordValid) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const token = generateToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

module.exports = {
  HttpError,
  registerUser,
  loginUser,
  generateToken,
  sanitizeUser,
};
