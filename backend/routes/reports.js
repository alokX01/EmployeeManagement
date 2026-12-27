const express = require('express');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const PayrollRecord = require('../models/PayrollRecord');
const JobOpening = require('../models/JobOpening');
const Candidate = require('../models/Candidate');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/reports/overview: live company-wide analytics across all HRMS modules.
router.get('/overview', requireAuth, requireRole('super_admin', 'hr_admin', 'manager'), async (req, res, next) => {
  try {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const isAdmin = ['super_admin', 'hr_admin'].includes(req.user.role);

    const [
      deptStats,
      statusStats,
      employmentTypeStats,
      attendanceStats,
      leaveTypeStats,
      leaveStatusStats,
      payrollMonthly,
      openJobs,
      pipelineStats
    ] = await Promise.all([
      Employee.aggregate([
        { $group: { _id: '$department', total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } } } },
        { $sort: { total: -1 } }
      ]),
      Employee.aggregate([{ $group: { _id: '$status', value: { $sum: 1 } } }]),
      Employee.aggregate([{ $group: { _id: { $ifNull: ['$employmentType', 'Full-time'] }, value: { $sum: 1 } } }]),
      Attendance.aggregate([
        { $match: { date: { $regex: `^${currentMonth}-` } } },
        { $group: { _id: '$status', value: { $sum: 1 } } }
      ]),
      LeaveRequest.aggregate([
        { $group: { _id: '$type', requests: { $sum: 1 }, days: { $sum: '$days' } } }
      ]),
      LeaveRequest.aggregate([
        { $group: { _id: '$status', value: { $sum: 1 } } }
      ]),
      isAdmin
        ? PayrollRecord.aggregate([
            { $group: { _id: { year: '$year', month: '$month' }, gross: { $sum: '$grossPay' }, net: { $sum: '$netPay' }, count: { $sum: 1 } } },
            { $sort: { '_id.year': 1, '_id.month': 1 } },
            { $limit: 12 }
          ])
        : Promise.resolve([]),
      JobOpening.countDocuments({ status: 'Open' }),
      Candidate.aggregate([{ $group: { _id: '$stage', value: { $sum: 1 } } }])
    ]);

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return res.json({
      data: {
        currentMonth,
        departmentBreakdown: deptStats.map((d) => ({ name: d._id || 'Unassigned', total: d.total, active: d.active })),
        statusBreakdown: statusStats.map((s) => ({ name: s._id || 'Unknown', value: s.value })),
        employmentTypes: employmentTypeStats.map((t) => ({ name: t._id, value: t.value })),
        attendanceThisMonth: attendanceStats.map((a) => ({ name: a._id, value: a.value })),
        leavesByType: leaveTypeStats.map((l) => ({ name: l._id, requests: l.requests, days: l.days })),
        leavesByStatus: leaveStatusStats.map((l) => ({ name: l._id, value: l.value })),
        payrollTrend: payrollMonthly.map((p) => ({
          period: `${MONTH_NAMES[(p._id.month || 1) - 1]} ${String(p._id.year).slice(-2)}`,
          gross: p.gross,
          net: p.net,
          employees: p.count
        })),
        recruitment: {
          openJobs,
          pipeline: pipelineStats.map((p) => ({ name: p._id, value: p.value }))
        }
      }
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
