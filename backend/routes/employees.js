const express = require('express');
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const coreFields = [
  'name',
  'email',
  'phoneNumber',
  'department',
  'designation',
  'joiningDate',
  'status'
];

const optionalFields = [
  'employeeCode',
  'departmentId',
  'reportingManagerId',
  'employmentType',
  'workLocation',
  'dateOfBirth',
  'address',
  'emergencyContact',
  'exitDate',
  'exitReason'
];

const allowedFields = [...coreFields, ...optionalFields];
const VALID_STATUSES = ['Active', 'Inactive', 'On Leave', 'Onboarding', 'Terminated'];

const DEFAULT_ONBOARDING_TASKS = [
  'Submit ID proof and signed offer letter',
  'Create company email and HRMS login',
  'Assign laptop and workspace access',
  'Complete HR policy & handbook orientation',
  'Schedule manager introduction & 30-day goals'
];

const DEFAULT_OFFBOARDING_TASKS = [
  'Hand over active projects and documentation',
  'Return company laptop, ID badge, and assets',
  'Revoke email and system access',
  'Complete exit interview with HR',
  'Process final settlement and payslip'
];

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function pickEmployeeFields(body) {
  const result = {};
  for (const field of allowedFields) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    let value = body[field];
    if (['departmentId', 'reportingManagerId', 'dateOfBirth', 'exitDate'].includes(field) && value === '') {
      value = null;
    }
    result[field] = value;
  }
  return result;
}

function isObjectBody(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/employees: list employees, with optional search, status, and department filters.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search = '', status, department } = req.query;
    const filter = {};

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status filter' });
    }
    if (status) filter.status = status;

    if (typeof department === 'string' && department.trim() && department !== 'All') {
      filter.department = department.trim();
    }

    if (typeof search === 'string' && search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: expression },
        { email: expression },
        { department: expression },
        { designation: expression },
        { employeeCode: expression }
      ];
    }

    const employees = await Employee.find(filter)
      .populate('reportingManagerId', 'name designation email')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 });

    return res.json({ data: employees });
  } catch (error) {
    return next(error);
  }
});

// GET /api/employees/:id: return one employee by its database ID (with direct reports).
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const employee = await Employee.findById(req.params.id)
      .populate('reportingManagerId', 'name designation email department')
      .populate('departmentId', 'name code description');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    const directReports = await Employee.find({ reportingManagerId: employee._id })
      .select('name email designation department status')
      .sort({ name: 1 });

    return res.json({ data: employee, directReports });
  } catch (error) {
    return next(error);
  }
});

// POST /api/employees: validate and save a new employee.
router.post('/', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isObjectBody(req.body)) {
      return res.status(400).json({ message: 'Request body must be a JSON object' });
    }

    const data = pickEmployeeFields(req.body);
    if (req.body.seedOnboarding !== false) {
      data.onboardingChecklist = DEFAULT_ONBOARDING_TASKS.map((task) => ({ task, completed: false }));
    }

    const created = await Employee.create(data);
    const employee = await Employee.findById(created._id)
      .populate('reportingManagerId', 'name designation email')
      .populate('departmentId', 'name code');

    return res.status(201).json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/employees/:id: validate and save changes to an employee.
router.put('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    if (!isObjectBody(req.body)) {
      return res.status(400).json({ message: 'Request body must be a JSON object' });
    }

    const missingFields = coreFields.filter(
      (field) => !Object.prototype.hasOwnProperty.call(req.body, field)
    );
    if (missingFields.length) {
      return res.status(400).json({ message: `Missing required fields: ${missingFields.join(', ')}` });
    }

    const update = pickEmployeeFields(req.body);
    if (update.reportingManagerId && update.reportingManagerId === req.params.id) {
      return res.status(400).json({ message: 'An employee cannot report to themselves' });
    }

    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    )
      .populate('reportingManagerId', 'name designation email')
      .populate('departmentId', 'name code');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    return res.json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/employees/:id/checklist: initialize, add, toggle, or delete onboarding/offboarding tasks.
router.patch('/:id/checklist', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const { type, action, task, itemId, completed } = req.body || {};
    if (!['onboarding', 'offboarding'].includes(type)) {
      return res.status(400).json({ message: 'Checklist type must be onboarding or offboarding' });
    }

    const field = type === 'onboarding' ? 'onboardingChecklist' : 'offboardingChecklist';
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    if (action === 'init') {
      const defaults = type === 'onboarding' ? DEFAULT_ONBOARDING_TASKS : DEFAULT_OFFBOARDING_TASKS;
      if (!employee[field].length) {
        employee[field] = defaults.map((t) => ({ task: t, completed: false }));
      }
    } else if (action === 'add') {
      if (!task || !String(task).trim()) {
        return res.status(400).json({ message: 'Task description is required' });
      }
      employee[field].push({ task: String(task).trim(), completed: false });
    } else if (action === 'toggle') {
      const item = employee[field].id(itemId);
      if (!item) return res.status(404).json({ message: 'Checklist item not found' });
      item.completed = completed !== undefined ? Boolean(completed) : !item.completed;
      item.completedAt = item.completed ? new Date() : null;
    } else if (action === 'remove') {
      employee[field].pull({ _id: itemId });
    } else {
      return res.status(400).json({ message: 'Invalid checklist action' });
    }

    await employee.save();
    return res.json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// POST /api/employees/:id/documents: attach document metadata/link to an employee profile.
router.post('/:id/documents', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const { title, category = 'Other', url } = req.body || {};
    if (!title || !url) {
      return res.status(400).json({ message: 'Document title and URL are required' });
    }

    const safeUrl = String(url).trim();
    if (!/^https?:\/\//i.test(safeUrl) && !safeUrl.startsWith('/')) {
      return res.status(400).json({ message: 'Document URL must start with http://, https://, or /' });
    }

    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    employee.documents.push({
      title: String(title).trim(),
      category,
      url: safeUrl,
      uploadedBy: req.user._id
    });
    await employee.save();

    return res.status(201).json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/employees/:id/documents/:docId: remove an employee document link.
router.delete('/:id/documents/:docId', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.docId)) {
      return res.status(400).json({ message: 'Invalid ID' });
    }

    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    employee.documents.pull({ _id: req.params.docId });
    await employee.save();
    return res.json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/employees/:id: remove one employee.
router.delete('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    return res.json({ message: 'Employee deleted successfully' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
