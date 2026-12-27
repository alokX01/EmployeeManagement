// This is the API entry point. It sets up Express and connects the app to MongoDB.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const employeeRoutes = require('./routes/employees');
const departmentRoutes = require('./routes/departments');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leaves');
const payrollRoutes = require('./routes/payroll');
const performanceRoutes = require('./routes/performance');
const recruitmentRoutes = require('./routes/recruitment');
const announcementRoutes = require('./routes/announcements');
const reportRoutes = require('./routes/reports');

const app = express();
const port = Number(process.env.PORT) || 5000;

// Allow any origin so the separately-deployed frontend can call the API.
// For tighter control, list specific origins in CLIENT_ORIGINS (comma-separated).
let connectionPromise;

// Reuse a MongoDB connection across requests handled by a warm Vercel function.
async function connectToDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Set it in the backend environment.');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI)
      .then((connection) => {
        connectionPromise = undefined;
        return connection;
      })
      .catch((error) => {
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

// Accept requests from the React app and read JSON request bodies.
app.use(cors({ origin: true }));
app.use(express.json({ limit: '20kb' }));

// Connect before API routes run. Vercel imports this app without starting an
// always-on server, so the database connection is established on demand.
app.use('/api', async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/recruitment', recruitmentRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/reports', reportRoutes);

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

// Vercel recognizes the exported Express application and runs it as a function.
module.exports = app;

// Preserve the standalone local and Render server behavior.
if (require.main === module) {
  connectToDatabase()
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
