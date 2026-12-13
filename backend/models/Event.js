const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: [true, 'Event code is required'],
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['concert', 'conference', 'sports', 'theatre'],
      required: [true, 'Category is required'],
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time is required'],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [0, 'Ticket price must be at least 0'],
    },
    seatsAvailable: {
      type: Number,
      required: [true, 'Seats available is required'],
      min: [0, 'Seats available must be at least 0'],
      validate: {
        validator: Number.isInteger,
        message: 'Seats available must be an integer',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Event', eventSchema);
