const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const salaryStructureSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      unique: true
    },
    currency: {
      type: String,
      default: 'INR',
      maxlength: 8
    },
    basicSalary: {
      type: Number,
      required: true,
      min: 0
    },
    hra: {
      type: Number,
      default: 0,
      min: 0
    },
    allowances: {
      type: [lineItemSchema],
      default: []
    },
    deductions: {
      type: [lineItemSchema],
      default: []
    },
    effectiveDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SalaryStructure', salaryStructureSchema);
