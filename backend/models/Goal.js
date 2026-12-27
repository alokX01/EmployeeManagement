const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: 140
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: ''
    },
    cycle: {
      type: String,
      trim: true,
      maxlength: 40,
      default: () => {
        const now = new Date();
        const q = Math.floor(now.getMonth() / 3) + 1;
        return `Q${q} ${now.getFullYear()}`;
      }
    },
    targetDate: {
      type: Date,
      default: null
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    status: {
      type: String,
      enum: ['Not Started', 'In Progress', 'Completed', 'At Risk'],
      default: 'Not Started'
    },
    achievements: {
      type: String,
      trim: true,
      maxlength: 600,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Goal', goalSchema);
