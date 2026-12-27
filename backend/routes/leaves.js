const express = require('express');
const mongoose = require('mongoose');
const LeaveRequest = require('../models/LeaveRequest');
const LeaveBalance = require('../models/LeaveBalance');
const Employee = require('../models/Employee');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function calcInclusiveDays(startDate, endDate) {
  const s = new Date(`${startDate}T00:00:00Z`);
  const e = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

async function getOrCreateBalance(employeeId, year) {
  let balance = await LeaveBalance.findOne({ employeeId, year });
  if (!balance) {
    balance = await LeaveBalance.create({ employeeId, year });
  }
  return balance;
}

async function resolveScopedEmployeeIds(user) {
  if (['super_admin', 'hr_admin'].includes(user.role)) return null;
  const ownId = user.employeeId?._id || user.employeeId;
  if (!ownId) return [];
  if (user.role === 'manager') {
    const reports = await Employee.find({ reportingManagerId: ownId }).select('_id');
    return [ownId, ...reports.map((r) => r._id)];
  }
  return [ownId];
}

// GET /api/leaves/balances: get leave balance(s).
router.get('/balances', requireAuth, async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const isAdmin = ['super_admin', 'hr_admin'].includes(req.user.role);

    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      const ownId = req.user.employeeId?._id?.toString() || req.user.employeeId?.toString();
      if (!isAdmin && req.query.employeeId !== ownId) {
        return res.status(403).json({ message: 'Access denied' });
      }
      const balance = await getOrCreateBalance(req.query.employeeId, year);
      return res.json({ data: balance });
    }

    const ownId = req.user.employeeId?._id || req.user.employeeId;
    if (!ownId && !isAdmin) return res.json({ data: null });

    if (ownId) {
      const ownBalance = await getOrCreateBalance(ownId, year);
      if (req.query.scope !== 'all' || !isAdmin) {
        return res.json({ data: ownBalance });
      }
    }

    const balances = await LeaveBalance.find({ year }).populate('employeeId', 'name department designation');
    return res.json({ data: balances });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/leaves/balances/:employeeId: HR/Admin updates allocated quotas.
router.put('/balances/:employeeId', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.employeeId)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }
    const year = Number(req.body?.year) || new Date().getFullYear();
    const balance = await getOrCreateBalance(req.params.employeeId, year);

    for (const type of ['Casual', 'Sick', 'Paid', 'Earned', 'Unpaid']) {
      if (req.body?.allocations?.[type] !== undefined) {
        const val = Number(req.body.allocations[type]);
        if (val >= 0) balance.balances[type].allocated = val;
      }
    }
    await balance.save();
    return res.json({ data: balance });
  } catch (error) {
    return next(error);
  }
});

// GET /api/leaves: list leave requests (role-scoped).
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, type, month } = req.query;
    const filter = {};
    const scopedIds = await resolveScopedEmployeeIds(req.user);

    if (scopedIds !== null) {
      filter.employeeId = { $in: scopedIds };
    }
    if (status && status !== 'All') filter.status = status;
    if (type && type !== 'All') filter.type = type;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.$or = [
        { startDate: { $regex: `^${month}-` } },
        { endDate: { $regex: `^${month}-` } }
      ];
    }

    const requests = await LeaveRequest.find(filter)
      .populate('employeeId', 'name email department designation reportingManagerId')
      .populate('managerReview.by', 'name role')
      .populate('hrReview.by', 'name role')
      .sort({ createdAt: -1 });

    return res.json({ data: requests });
  } catch (error) {
    return next(error);
  }
});

// POST /api/leaves: apply for leave.
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const isAdmin = ['super_admin', 'hr_admin'].includes(req.user.role);
    const employeeId =
      isAdmin && req.body?.employeeId
        ? req.body.employeeId
        : req.user.employeeId?._id || req.user.employeeId;

    if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Your account must be linked to an employee record to apply for leave.' });
    }

    const { type, startDate, endDate, reason, halfDay } = req.body || {};
    if (!type || !startDate || !endDate || !reason) {
      return res.status(400).json({ message: 'Leave type, start date, end date, and reason are required' });
    }

    let days = calcInclusiveDays(startDate, endDate);
    if (days <= 0) {
      return res.status(400).json({ message: 'End date must be on or after start date' });
    }
    if (halfDay && days === 1) days = 0.5;

    const year = Number(startDate.slice(0, 4)) || new Date().getFullYear();
    const balance = await getOrCreateBalance(employeeId, year);
    const slot = balance.balances[type];
    if (!slot) return res.status(400).json({ message: 'Invalid leave type' });

    if (type !== 'Unpaid' && slot.used + days > slot.allocated) {
      return res.status(400).json({
        message: `Insufficient ${type} leave balance (${Math.max(0, slot.allocated - slot.used)} day(s) left)`
      });
    }

    // If employee has no reporting manager or applicant is HR/Super Admin, jump straight to Pending HR
    const employee = await Employee.findById(employeeId).select('reportingManagerId');
    const initialStatus = employee?.reportingManagerId ? 'Pending Manager' : 'Pending HR';

    const created = await LeaveRequest.create({
      employeeId,
      type,
      startDate,
      endDate,
      days,
      reason: String(reason).trim(),
      status: initialStatus
    });

    await created.populate('employeeId', 'name email department designation');
    return res.status(201).json({ data: created });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/leaves/:id/review: Manager → HR approval workflow or employee cancellation.
router.patch('/:id/review', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid leave request ID' });
    }

    const { decision, comment = '' } = req.body || {};
    if (!['Approved', 'Rejected', 'Cancelled'].includes(decision)) {
      return res.status(400).json({ message: 'Invalid decision' });
    }

    const leave = await LeaveRequest.findById(req.params.id).populate('employeeId', 'reportingManagerId name');
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });

    const ownEmpId = req.user.employeeId?._id?.toString() || req.user.employeeId?.toString();
    const isAdmin = ['super_admin', 'hr_admin'].includes(req.user.role);

    if (decision === 'Cancelled') {
      if (leave.employeeId._id.toString() !== ownEmpId && !isAdmin) {
        return res.status(403).json({ message: 'Only the applicant or HR can cancel this request' });
      }
      if (['Approved', 'Rejected', 'Cancelled'].includes(leave.status)) {
        return res.status(400).json({ message: `Cannot cancel a request that is already ${leave.status}` });
      }
      leave.status = 'Cancelled';
      await leave.save();
      return res.json({ data: leave });
    }

    if (leave.status === 'Pending Manager') {
      const isAssignedManager = leave.employeeId.reportingManagerId?.toString() === ownEmpId;
      if (!isAssignedManager && !isAdmin) {
        return res.status(403).json({ message: 'Only the reporting manager or HR can review this request' });
      }
      leave.managerReview = { by: req.user._id, decision, comment: String(comment).trim(), at: new Date() };

      if (decision === 'Rejected') {
        leave.status = 'Rejected';
      } else if (isAdmin) {
        // Admin approving directly completes final HR approval
        leave.hrReview = { by: req.user._id, decision: 'Approved', comment: String(comment).trim(), at: new Date() };
        leave.status = 'Approved';
        const year = Number(leave.startDate.slice(0, 4)) || new Date().getFullYear();
        const balance = await getOrCreateBalance(leave.employeeId._id, year);
        balance.balances[leave.type].used += leave.days;
        await balance.save();
      } else {
        leave.status = 'Pending HR';
      }
    } else if (leave.status === 'Pending HR') {
      if (!isAdmin) {
        return res.status(403).json({ message: 'Only HR Admin or Super Admin can give final approval' });
      }
      leave.hrReview = { by: req.user._id, decision, comment: String(comment).trim(), at: new Date() };
      leave.status = decision === 'Approved' ? 'Approved' : 'Rejected';
      if (decision === 'Approved') {
        const year = Number(leave.startDate.slice(0, 4)) || new Date().getFullYear();
        const balance = await getOrCreateBalance(leave.employeeId._id, year);
        balance.balances[leave.type].used += leave.days;
        await balance.save();
      }
    } else {
      return res.status(400).json({ message: `This request is already ${leave.status}` });
    }

    await leave.save();
    await leave.populate('managerReview.by', 'name role');
    await leave.populate('hrReview.by', 'name role');
    return res.json({ data: leave });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
