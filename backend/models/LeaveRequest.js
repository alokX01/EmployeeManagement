const mongoose = require('mongoose');

const leaveRequestSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true
    },
    type: {
      type: String,
      enum: ['Casual', 'Sick', 'Paid', 'Earned', 'Unpaid'],
      required: true
    },
    startDate: {
      type: String, // YYYY-MM-DD
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD']
    },
    endDate: {
      type: String, // YYYY-MM-DD
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD']
    },
    days: {
      type: Number,
      required: true,
      min: 0.5
    },
    reason: {
      type: String,
      required: [true, 'Leave reason is required'],
      trim: true,
      maxlength: 500
    },
    status: {
      type: String,
      enum: ['Pending Manager', 'Pending HR', 'Approved', 'Rejected', 'Cancelled'],
      default: 'Pending Manager'
    },
    managerReview: {
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      decision: { type: String, enum: ['Approved', 'Rejected', null], default: null },
      comment: { type: String, trim: true, default: '' },
      at: { type: Date, default: null }
    },
    hrReview: {
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      decision: { type: String, enum: ['Approved', 'Rejected', null], default: null },
      comment: { type: String, trim: true, default: '' },
      at: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);
