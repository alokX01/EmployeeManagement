// This is the API entry point. It sets up Express and connects the app to MongoDB.
require('dotenv').config();

const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const employeeRoutes = require('./routes/employees');

const app = express();
const port = Number(process.env.PORT) || 5000;

// In production on Vercel, allow the Vercel domain.
// Locally, allow the Vite dev server.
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

// ─── MongoDB connection (cached across warm invocations on Vercel) ───
let isConnected = false;

async function connectDB() {
  if (isConnected) return;
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Set it in Vercel Environment Variables.');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  isConnected = true;
}

// ─── Local development: connect then listen ───
if (process.env.NODE_ENV !== 'production') {
  connectDB()
    .then(() => {
      app.listen(port, '0.0.0.0', () => {
        console.log(`API listening on port ${port}`);
      });
    })
    .catch((error) => {
      console.error(`Could not start the API: ${error.message}`);
      process.exit(1);
    });
}

// ─── Vercel serverless: export the app, connect on first request ───
// Vercel's Express adapter calls this as a function.
module.exports = app;

// Also wrap it so the DB connects before each request in production.
module.exports = async (req, res) => {
  await connectDB();
  return app(req, res);
};
