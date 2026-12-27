const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobOpening', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, trim: true, default: '' },
    stage: {
      type: String,
      enum: ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'],
      default: 'Applied'
    },
    interviewDate: { type: Date, default: null },
    interviewerName: { type: String, trim: true, default: '' },
    interviewNotes: { type: String, trim: true, default: '', maxlength: 1000 },
    rating: { type: Number, min: 1, max: 5, default: null },
    source: { type: String, trim: true, default: 'Direct' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Candidate', candidateSchema);
