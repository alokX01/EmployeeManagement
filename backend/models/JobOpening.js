const mongoose = require('mongoose');

const jobOpeningSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, required: true, trim: true, maxlength: 80 },
    location: { type: String, trim: true, default: 'Hybrid', maxlength: 100 },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Contract', 'Intern'],
      default: 'Full-time'
    },
    openings: { type: Number, default: 1, min: 1 },
    experience: { type: String, trim: true, default: '', maxlength: 60 },
    salaryRange: { type: String, trim: true, default: '', maxlength: 80 },
    description: { type: String, trim: true, default: '', maxlength: 2000 },
    status: {
      type: String,
      enum: ['Open', 'On Hold', 'Closed'],
      default: 'Open'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('JobOpening', jobOpeningSchema);
