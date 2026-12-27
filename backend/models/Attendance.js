const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true
    },
    date: {
      type: String, // YYYY-MM-DD for exact timezone-safe uniqueness
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD']
    },
    checkIn: {
      type: Date,
      default: null
    },
    checkOut: {
      type: Date,
      default: null
    },
    workingHours: {
      type: Number,
      default: 0,
      min: 0,
      max: 24
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Half-Day', 'WFH', 'On Leave'],
      default: 'Present',
      required: true
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
