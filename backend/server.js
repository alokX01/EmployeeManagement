// This is the API entry point. It sets up Express and connects the app to MongoDB.
require('dotenv').config();

const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const employeeRoutes = require('./routes/employees');

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Accept requests from the React app and read JSON request bodies.
app.use(
  cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin))
  })
);
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Send employee requests to the CRUD routes.
app.use('/api/employees', employeeRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Turn validation and server errors into clear API responses.
app.use((error, req, res, next) => {
  if (error.code === 11000) {
    return res.status(409).json({ message: 'An employee with this email already exists' });
  }

  if (error.name === 'ValidationError') {
    const details = Object.values(error.errors).map((item) => item.message);
    return res.status(400).json({ message: details[0] || 'Invalid employee data', details });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for ${error.path}` });
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ message: 'Request body must contain valid JSON' });
  }

  console.error(error);
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

// Connect to MongoDB first, then start accepting API requests.
async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Copy backend/.env.example to backend/.env and set it.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, '0.0.0.0', () => {
    console.log(`API listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error(`Could not start the API: ${error.message}`);
  process.exit(1);
});
