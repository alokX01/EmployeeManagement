const express = require('express');
const mongoose = require('mongoose');
const Goal = require('../models/Goal');
const PerformanceReview = require('../models/PerformanceReview');
const Employee = require('../models/Employee');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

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

// ----- GOALS -----
router.get('/goals', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    const scopedIds = await resolveScopedEmployeeIds(req.user);
    if (scopedIds !== null) filter.employeeId = { $in: scopedIds };
    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      filter.employeeId = req.query.employeeId;
    }

    const goals = await Goal.find(filter)
      .populate('employeeId', 'name department designation')
      .sort({ createdAt: -1 });
    return res.json({ data: goals });
  } catch (error) {
    return next(error);
  }
});

router.post('/goals', requireAuth, async (req, res, next) => {
  try {
    const isAdminOrMgr = ['super_admin', 'hr_admin', 'manager'].includes(req.user.role);
    const employeeId =
      isAdminOrMgr && req.body?.employeeId
        ? req.body.employeeId
        : req.user.employeeId?._id || req.user.employeeId;

    if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Valid employee is required (link your user account in Users & Roles)' });
    }

    const { title, description = '', cycle, targetDate, status = 'Not Started', progress = 0 } = req.body || {};
    if (!title) return res.status(400).json({ message: 'Goal title is required' });

    const goal = await Goal.create({
      employeeId,
      title: String(title).trim(),
      description: String(description).trim(),
      cycle: cycle || undefined,
      targetDate: targetDate ? new Date(targetDate) : null,
      status,
      progress: Math.min(100, Math.max(0, Number(progress) || 0)),
      createdBy: req.user._id
    });
    await goal.populate('employeeId', 'name department designation');
    return res.status(201).json({ data: goal });
  } catch (error) {
    return next(error);
  }
});

router.patch('/goals/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid goal ID' });
    }

    const goal = await Goal.findById(req.params.id);
    if (!goal) return res.status(404).json({ message: 'Goal not found' });

    const ownId = req.user.employeeId?._id?.toString() || req.user.employeeId?.toString();
    const isAdminOrMgr = ['super_admin', 'hr_admin', 'manager'].includes(req.user.role);
    if (!isAdminOrMgr && goal.employeeId.toString() !== ownId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, progress, status, achievements, targetDate } = req.body || {};
    if (title !== undefined) goal.title = String(title).trim();
    if (description !== undefined) goal.description = String(description).trim();
    if (achievements !== undefined) goal.achievements = String(achievements).trim();
    if (targetDate !== undefined) goal.targetDate = targetDate ? new Date(targetDate) : null;
    if (progress !== undefined) {
      goal.progress = Math.min(100, Math.max(0, Number(progress) || 0));
      if (goal.progress === 100) goal.status = 'Completed';
      else if (goal.progress > 0 && goal.status === 'Not Started') goal.status = 'In Progress';
    }
    if (status && ['Not Started', 'In Progress', 'Completed', 'At Risk'].includes(status)) {
      goal.status = status;
      if (status === 'Completed') goal.progress = 100;
    }

    await goal.save();
    await goal.populate('employeeId', 'name department designation');
    return res.json({ data: goal });
  } catch (error) {
    return next(error);
  }
});

router.delete('/goals/:id', requireAuth, requireRole('super_admin', 'hr_admin', 'manager'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid goal ID' });
    }
    await Goal.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Goal deleted' });
  } catch (error) {
    return next(error);
  }
});

// ----- PERFORMANCE REVIEWS -----
router.get('/reviews', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    const scopedIds = await resolveScopedEmployeeIds(req.user);
    if (scopedIds !== null) filter.employeeId = { $in: scopedIds };

    const reviews = await PerformanceReview.find(filter)
      .populate('employeeId', 'name email department designation')
      .populate('reviewerId', 'name role')
      .sort({ createdAt: -1 });
    return res.json({ data: reviews });
  } catch (error) {
    return next(error);
  }
});

router.post('/reviews', requireAuth, async (req, res, next) => {
  try {
    const isAdminOrMgr = ['super_admin', 'hr_admin', 'manager'].includes(req.user.role);
    const employeeId =
      isAdminOrMgr && req.body?.employeeId
        ? req.body.employeeId
        : req.user.employeeId?._id || req.user.employeeId;

    if (!employeeId || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ message: 'Valid employee is required' });
    }

    const { cycle, selfAssessment = '', managerFeedback = '', rating, achievements = '', areasToImprove = '' } = req.body || {};
    if (!cycle) return res.status(400).json({ message: 'Review cycle is required' });

    const review = await PerformanceReview.create({
      employeeId,
      reviewerId: isAdminOrMgr ? req.user._id : null,
      cycle: String(cycle).trim(),
      selfAssessment: String(selfAssessment).trim(),
      managerFeedback: isAdminOrMgr ? String(managerFeedback).trim() : '',
      rating: isAdminOrMgr && rating ? Number(rating) : null,
      achievements: String(achievements).trim(),
      areasToImprove: isAdminOrMgr ? String(areasToImprove).trim() : '',
      status: isAdminOrMgr && rating ? 'Completed' : selfAssessment ? 'Self-Submitted' : 'Draft'
    });

    await review.populate('employeeId', 'name email department designation');
    await review.populate('reviewerId', 'name role');
    return res.status(201).json({ data: review });
  } catch (error) {
    return next(error);
  }
});

router.patch('/reviews/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid review ID' });
    }
    const review = await PerformanceReview.findById(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found' });

    const ownId = req.user.employeeId?._id?.toString() || req.user.employeeId?.toString();
    const isAdminOrMgr = ['super_admin', 'hr_admin', 'manager'].includes(req.user.role);
    if (!isAdminOrMgr && review.employeeId.toString() !== ownId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { selfAssessment, achievements, managerFeedback, rating, areasToImprove, status } = req.body || {};
    if (selfAssessment !== undefined) review.selfAssessment = String(selfAssessment).trim();
    if (achievements !== undefined) review.achievements = String(achievements).trim();

    if (isAdminOrMgr) {
      review.reviewerId = req.user._id;
      if (managerFeedback !== undefined) review.managerFeedback = String(managerFeedback).trim();
      if (areasToImprove !== undefined) review.areasToImprove = String(areasToImprove).trim();
      if (rating !== undefined && rating !== '') review.rating = Number(rating);
      if (status && ['Draft', 'Self-Submitted', 'Completed'].includes(status)) review.status = status;
    } else if (selfAssessment) {
      review.status = 'Self-Submitted';
    }

    await review.save();
    await review.populate('employeeId', 'name email department designation');
    await review.populate('reviewerId', 'name role');
    return res.json({ data: review });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
