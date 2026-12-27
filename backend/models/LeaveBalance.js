const mongoose = require('mongoose');

const leaveBalanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true
    },
    year: {
      type: Number,
      required: true
    },
    balances: {
      Casual: { allocated: { type: Number, default: 12 }, used: { type: Number, default: 0 } },
      Sick: { allocated: { type: Number, default: 10 }, used: { type: Number, default: 0 } },
      Paid: { allocated: { type: Number, default: 15 }, used: { type: Number, default: 0 } },
      Earned: { allocated: { type: Number, default: 12 }, used: { type: Number, default: 0 } },
      Unpaid: { allocated: { type: Number, default: 365 }, used: { type: Number, default: 0 } }
    }
  },
  { timestamps: true }
);

leaveBalanceSchema.index({ employeeId: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('LeaveBalance', leaveBalanceSchema);
