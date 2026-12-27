const mongoose = require('mongoose');

const performanceReviewSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    cycle: {
      type: String,
      required: [true, 'Review cycle is required'],
      trim: true,
      maxlength: 50
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null
    },
    selfAssessment: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: ''
    },
    managerFeedback: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: ''
    },
    achievements: {
      type: String,
      trim: true,
      maxlength: 800,
      default: ''
    },
    areasToImprove: {
      type: String,
      trim: true,
      maxlength: 800,
      default: ''
    },
    status: {
      type: String,
      enum: ['Draft', 'Self-Submitted', 'Completed'],
      default: 'Draft'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PerformanceReview', performanceReviewSchema);
