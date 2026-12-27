const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    task: { type: String, required: true, trim: true, maxlength: 160 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null }
  },
  { _id: true }
);

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['ID Proof', 'Contract', 'Offer Letter', 'Tax', 'Certificate', 'Policy', 'Other'],
      default: 'Other'
    },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { _id: true }
);

// Define the employee fields and the rules each saved record must follow.
// All new HRMS fields are optional so existing employee documents stay 100% compatible.
const employeeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
      minlength: [2, 'Employee name must be at least 2 characters'],
      maxlength: [100, 'Employee name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: [254, 'Email cannot exceed 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
      unique: true
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^[+\d][\d\s().-]{5,24}$/, 'Enter a valid phone number']
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      maxlength: [80, 'Department cannot exceed 80 characters']
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
      maxlength: [80, 'Designation cannot exceed 80 characters']
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required']
    },
    status: {
      type: String,
      enum: {
        values: ['Active', 'Inactive', 'On Leave', 'Onboarding', 'Terminated'],
        message: 'Invalid employment status'
      },
      default: 'Active',
      required: true
    },
    employeeCode: {
      type: String,
      trim: true,
      maxlength: [32, 'Employee code cannot exceed 32 characters'],
      default: ''
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null
    },
    reportingManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null
    },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Contract', 'Intern'],
      default: 'Full-time'
    },
    workLocation: {
      type: String,
      trim: true,
      maxlength: [100, 'Work location cannot exceed 100 characters'],
      default: ''
    },
    dateOfBirth: {
      type: Date,
      default: null
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
      default: ''
    },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 100, default: '' },
      phone: { type: String, trim: true, maxlength: 30, default: '' },
      relation: { type: String, trim: true, maxlength: 50, default: '' }
    },
    documents: {
      type: [documentSchema],
      default: []
    },
    onboardingChecklist: {
      type: [checklistItemSchema],
      default: []
    },
    offboardingChecklist: {
      type: [checklistItemSchema],
      default: []
    },
    exitDate: {
      type: Date,
      default: null
    },
    exitReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Employee', employeeSchema);
