const express = require('express');
const mongoose = require('mongoose');
const Employee = require('../models/Employee');

const router = express.Router();

// Only these employee fields can be created or changed through the API.
const allowedFields = [
  'name',
  'email',
  'phoneNumber',
  'department',
  'designation',
  'joiningDate',
  'status'
];

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function pickEmployeeFields(body) {
  return Object.fromEntries(
    allowedFields
      .filter((field) => Object.prototype.hasOwnProperty.call(body, field))
      .map((field) => [field, body[field]])
  );
}

function isObjectBody(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/employees: list employees, with optional search and status filters.
router.get('/', async (req, res, next) => {
  try {
    const { search = '', status } = req.query;
    const filter = {};

    if (status && !['Active', 'Inactive'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Active or Inactive' });
    }

    if (status) {
      filter.status = status;
    }

    if (typeof search === 'string' && search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: expression },
        { email: expression },
        { department: expression },
        { designation: expression }
      ];
    }

    const employees = await Employee.find(filter).sort({ createdAt: -1 });
    res.json({ data: employees });
  } catch (error) {
    next(error);
  }
});

// GET /api/employees/:id: return one employee by its database ID.
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    return res.json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// POST /api/employees: validate and save a new employee.
router.post('/', async (req, res, next) => {
  try {
    if (!isObjectBody(req.body)) {
      return res.status(400).json({ message: 'Request body must be a JSON object' });
    }

    const employee = await Employee.create(pickEmployeeFields(req.body));
    return res.status(201).json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/employees/:id: validate and save changes to an employee.
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    if (!isObjectBody(req.body)) {
      return res.status(400).json({ message: 'Request body must be a JSON object' });
    }

    const missingFields = allowedFields.filter(
      (field) => !Object.prototype.hasOwnProperty.call(req.body, field)
    );
    if (missingFields.length) {
      return res.status(400).json({ message: `Missing required fields: ${missingFields.join(', ')}` });
    }

    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: pickEmployeeFields(req.body) },
      { new: true, runValidators: true }
    );

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    return res.json({ data: employee });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/employees/:id: remove one employee.
router.delete('/:id', async (req, res, next) => {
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
