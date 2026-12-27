const express = require('express');
const mongoose = require('mongoose');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// GET /api/departments: list all departments with live employee counts.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [departments, employees] = await Promise.all([
      Department.find()
        .populate('headId', 'name email designation')
        .populate('parentDepartmentId', 'name code')
        .sort({ name: 1 }),
      Employee.find().select('department departmentId status')
    ]);

    const enriched = departments.map((dept) => {
      const deptMembers = employees.filter(
        (emp) =>
          (emp.departmentId && emp.departmentId.equals(dept._id)) ||
          (emp.department && emp.department.toLowerCase() === dept.name.toLowerCase())
      );
      const activeCount = deptMembers.filter((m) => m.status === 'Active').length;
      return {
        ...dept.toObject(),
        employeeCount: deptMembers.length,
        activeCount
      };
    });

    // Also report unlinked string-only departments found on legacy Employee records.
    const existingNames = new Set(departments.map((d) => d.name.toLowerCase()));
    const legacyCounts = {};
    for (const emp of employees) {
      if (!emp.department) continue;
      const key = emp.department.toLowerCase();
      if (!existingNames.has(key)) {
        if (!legacyCounts[emp.department]) legacyCounts[emp.department] = 0;
        legacyCounts[emp.department] += 1;
      }
    }
    const legacyDepartments = Object.entries(legacyCounts).map(([name, count]) => ({
      name,
      employeeCount: count
    }));

    return res.json({ data: enriched, legacyDepartments });
  } catch (error) {
    return next(error);
  }
});

// GET /api/departments/org-chart: employee reporting hierarchy and department structure.
router.get('/org-chart', requireAuth, async (req, res, next) => {
  try {
    const [departments, employees] = await Promise.all([
      Department.find({ isActive: true })
        .populate('headId', 'name designation email')
        .sort({ name: 1 }),
      Employee.find({ status: { $ne: 'Terminated' } })
        .select('name email department departmentId designation reportingManagerId status')
        .sort({ name: 1 })
    ]);

    return res.json({
      data: {
        departments,
        employees
      }
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/departments: create a department.
router.post('/', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { name, code = '', description = '', headId = null, parentDepartmentId = null, isActive = true } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Department name is required' });
    }
    if (headId && !isValidId(headId)) {
      return res.status(400).json({ message: 'Invalid department head ID' });
    }
    if (parentDepartmentId && !isValidId(parentDepartmentId)) {
      return res.status(400).json({ message: 'Invalid parent department ID' });
    }

    const dept = await Department.create({
      name: String(name).trim(),
      code: String(code || '').trim().toUpperCase(),
      description: String(description || '').trim(),
      headId: headId || null,
      parentDepartmentId: parentDepartmentId || null,
      isActive: Boolean(isActive)
    });

    // Link existing employees whose department string matches (non-destructive).
    await Employee.updateMany(
      { department: new RegExp(`^${String(name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), departmentId: null },
      { $set: { departmentId: dept._id } }
    );

    const populated = await Department.findById(dept._id)
      .populate('headId', 'name email designation')
      .populate('parentDepartmentId', 'name code');

    return res.status(201).json({ data: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A department with this name already exists' });
    }
    return next(error);
  }
});

// PUT /api/departments/:id: update department details.
router.put('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid department ID' });
    }

    const { name, code, description, headId, parentDepartmentId, isActive } = req.body || {};
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found' });
    }

    if (parentDepartmentId && parentDepartmentId === req.params.id) {
      return res.status(400).json({ message: 'A department cannot be its own parent' });
    }

    if (name !== undefined) dept.name = String(name).trim();
    if (code !== undefined) dept.code = String(code || '').trim().toUpperCase();
    if (description !== undefined) dept.description = String(description || '').trim();
    if (headId !== undefined) dept.headId = headId || null;
    if (parentDepartmentId !== undefined) dept.parentDepartmentId = parentDepartmentId || null;
    if (isActive !== undefined) dept.isActive = Boolean(isActive);

    await dept.save();
    const populated = await Department.findById(dept._id)
      .populate('headId', 'name email designation')
      .populate('parentDepartmentId', 'name code');

    return res.json({ data: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A department with this name already exists' });
    }
    return next(error);
  }
});

// DELETE /api/departments/:id: remove department if no child departments depend on it.
router.delete('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid department ID' });
    }

    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found' });
    }

    const childCount = await Department.countDocuments({ parentDepartmentId: dept._id });
    if (childCount > 0) {
      return res.status(400).json({ message: 'Cannot delete a department that has sub-departments. Reassign them first.' });
    }

    await Employee.updateMany({ departmentId: dept._id }, { $set: { departmentId: null } });
    await dept.deleteOne();

    return res.json({ message: 'Department deleted successfully' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
