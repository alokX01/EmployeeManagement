const express = require('express');
const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calcHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const diffMs = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  if (diffMs <= 0) return 0;
  return Math.min(24, Number((diffMs / 3600000).toFixed(2)));
}

async function resolveScopedEmployeeIds(user) {
  if (['super_admin', 'hr_admin'].includes(user.role)) return null; // unrestricted
  const ownId = user.employeeId?._id || user.employeeId;
  if (!ownId) return [];
  if (user.role === 'manager') {
    const reports = await Employee.find({ reportingManagerId: ownId }).select('_id');
    return [ownId, ...reports.map((r) => r._id)];
  }
  return [ownId];
}

// GET /api/attendance: daily or monthly attendance records (role-scoped).
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { date, month, employeeId, status } = req.query;
    const filter = {};

    const scopedIds = await resolveScopedEmployeeIds(req.user);
    if (scopedIds !== null) {
      if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
        const allowed = scopedIds.some((id) => id.toString() === employeeId);
        if (!allowed) return res.status(403).json({ message: 'Access denied for this employee' });
        filter.employeeId = employeeId;
      } else {
        filter.employeeId = { $in: scopedIds };
      }
    } else if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
      filter.employeeId = employeeId;
    }

    if (date) filter.date = date;
    else if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.date = { $regex: `^${month}-` };
    }
    if (status && status !== 'All') filter.status = status;

    const records = await Attendance.find(filter)
      .populate('employeeId', 'name email department designation')
      .sort({ date: -1, createdAt: -1 });

    // Compute live summary stats for the returned dataset
    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'Present').length,
      wfh: records.filter((r) => r.status === 'WFH').length,
      halfDay: records.filter((r) => r.status === 'Half-Day').length,
      absent: records.filter((r) => r.status === 'Absent').length,
      onLeave: records.filter((r) => r.status === 'On Leave').length,
      avgHours: records.length
        ? Number((records.reduce((s, r) => s + (r.workingHours || 0), 0) / records.length).toFixed(2))
        : 0
    };

    return res.json({ data: records, summary });
  } catch (error) {
    return next(error);
  }
});

// GET /api/attendance/today: current user's check-in status for today.
router.get('/today', requireAuth, async (req, res, next) => {
  try {
    const empId = req.user.employeeId?._id || req.user.employeeId;
    if (!empId) return res.json({ data: null, linked: false });

    const record = await Attendance.findOne({ employeeId: empId, date: todayISO() });
    return res.json({ data: record, linked: true, today: todayISO() });
  } catch (error) {
    return next(error);
  }
});

// POST /api/attendance/check-in: check in for today.
router.post('/check-in', requireAuth, async (req, res, next) => {
  try {
    const targetEmpId =
      ['super_admin', 'hr_admin'].includes(req.user.role) && req.body?.employeeId
        ? req.body.employeeId
        : req.user.employeeId?._id || req.user.employeeId;

    if (!targetEmpId || !mongoose.Types.ObjectId.isValid(targetEmpId)) {
      return res.status(400).json({ message: 'Your login is not linked to an employee record yet. Ask HR to link it in Users & Roles.' });
    }

    const mode = req.body?.status === 'WFH' ? 'WFH' : 'Present';
    const date = todayISO();
    const existing = await Attendance.findOne({ employeeId: targetEmpId, date });
    if (existing && existing.checkIn) {
      return res.status(409).json({ message: 'Already checked in for today' });
    }

    const record = await Attendance.findOneAndUpdate(
      { employeeId: targetEmpId, date },
      {
        $set: {
          checkIn: new Date(),
          status: mode,
          notes: String(req.body?.notes || '').trim(),
          updatedBy: req.user._id
        }
      },
      { new: true, upsert: true, runValidators: true }
    ).populate('employeeId', 'name email department designation');

    return res.status(201).json({ data: record });
  } catch (error) {
    return next(error);
  }
});

// POST /api/attendance/check-out: check out for today and calculate working hours.
router.post('/check-out', requireAuth, async (req, res, next) => {
  try {
    const targetEmpId =
      ['super_admin', 'hr_admin'].includes(req.user.role) && req.body?.employeeId
        ? req.body.employeeId
        : req.user.employeeId?._id || req.user.employeeId;

    if (!targetEmpId || !mongoose.Types.ObjectId.isValid(targetEmpId)) {
      return res.status(400).json({ message: 'Your login is not linked to an employee record yet.' });
    }

    const date = todayISO();
    const record = await Attendance.findOne({ employeeId: targetEmpId, date });
    if (!record || !record.checkIn) {
      return res.status(400).json({ message: 'Please check in first before checking out' });
    }

    const checkOut = new Date();
    const hours = calcHours(record.checkIn, checkOut);
    record.checkOut = checkOut;
    record.workingHours = hours;
    if (hours < 4.5 && record.status === 'Present') {
      record.status = 'Half-Day';
    }
    record.updatedBy = req.user._id;
    await record.save();
    await record.populate('employeeId', 'name email department designation');

    return res.json({ data: record });
  } catch (error) {
    return next(error);
  }
});

// POST /api/attendance: HR/Admin manual mark or update attendance.
router.post('/', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { employeeId, date, status, checkIn, checkOut, notes = '' } = req.body || {};
    if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Valid employee is required' });
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: 'Date must be YYYY-MM-DD' });
    }

    const inDate = checkIn ? new Date(`${date}T${checkIn}:00`) : null;
    const outDate = checkOut ? new Date(`${date}T${checkOut}:00`) : null;
    const workingHours = calcHours(inDate, outDate);

    const record = await Attendance.findOneAndUpdate(
      { employeeId, date },
      {
        $set: {
          status: status || 'Present',
          checkIn: inDate,
          checkOut: outDate,
          workingHours,
          notes: String(notes || '').trim(),
          updatedBy: req.user._id
        }
      },
      { new: true, upsert: true, runValidators: true }
    ).populate('employeeId', 'name email department designation');

    return res.status(201).json({ data: record });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/attendance/:id: remove an attendance record (Admin only).
router.delete('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid attendance ID' });
    }
    const deleted = await Attendance.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Attendance record not found' });
    return res.json({ message: 'Attendance record deleted' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
