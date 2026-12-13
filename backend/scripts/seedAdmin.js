const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');
const Event = require('../models/Event');
const { connectDatabase } = require('../config/db');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ADMIN_NAME = process.env.ADMIN_NAME || 'Eventix Admin';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@eventix.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@2026';

const daysFromNow = (days, hour = 19) => {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const SAMPLE_EVENTS = [
  {
    eventCode: 'CONC-101',
    name: 'Midnight Symphony Live',
    venue: 'Grand Opera House',
    category: 'concert',
    dateTime: daysFromNow(7, 20),
    ticketPrice: 95,
    seatsAvailable: 180,
  },
  {
    eventCode: 'CONF-202',
    name: 'Cloud & AI Engineering Summit',
    venue: 'Metro Convention Center',
    category: 'conference',
    dateTime: daysFromNow(14, 9),
    ticketPrice: 220,
    seatsAvailable: 350,
  },
  {
    eventCode: 'SPRT-303',
    name: 'Champions Cup Semi-Final',
    venue: 'National Arena',
    category: 'sports',
    dateTime: daysFromNow(21, 18),
    ticketPrice: 140,
    seatsAvailable: 500,
  },
  {
    eventCode: 'THTR-404',
    name: 'The Glass Orchestra',
    venue: 'Royal City Theatre',
    category: 'theatre',
    dateTime: daysFromNow(28, 19),
    ticketPrice: 65,
    seatsAvailable: 120,
  },
];

async function seed() {
  await connectDatabase(process.env.MONGO_URI);

  let admin = await User.findOne({ email: ADMIN_EMAIL });
  if (!admin) {
    admin = await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: 'admin',
    });
    console.log(`Created admin user: ${ADMIN_EMAIL}`);
  } else {
    admin.role = 'admin';
    admin.password = ADMIN_PASSWORD;
    await admin.save();
    console.log(`Updated existing admin user: ${ADMIN_EMAIL}`);
  }

  let createdEvents = 0;
  for (const eventData of SAMPLE_EVENTS) {
    const existing = await Event.findOne({ eventCode: eventData.eventCode });
    if (!existing) {
      await Event.create(eventData);
      createdEvents += 1;
    }
  }

  console.log(`Sample events seeded: ${createdEvents} created (${SAMPLE_EVENTS.length} checked)`);
  console.log(`Admin login -> Email: ${ADMIN_EMAIL} | Password: ${ADMIN_PASSWORD}`);

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
