const mongoose = require('mongoose');

const holidaySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    date: { type: String, required: true, match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'] },
    type: {
      type: String,
      enum: ['Public', 'Company', 'Optional'],
      default: 'Public'
    },
    description: { type: String, trim: true, maxlength: 300, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Holiday', holidaySchema);
