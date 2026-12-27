const express = require('express');
const Employee = require('../models/Employee');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/summary: real database aggregates for the HRMS dashboard.
router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalEmployees,
      activeEmployees,
      inactiveEmployees,
      recentJoinersCount,
      byDepartmentRaw,
      byStatusRaw,
      recentJoiners,
      allJoiningDates
    ] = await Promise.all([
      Employee.countDocuments(),
      Employee.countDocuments({ status: 'Active' }),
      Employee.countDocuments({ status: 'Inactive' }),
      Employee.countDocuments({ joiningDate: { $gte: thirtyDaysAgo } }),
      Employee.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } }
      ]),
      Employee.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Employee.find()
        .sort({ joiningDate: -1, createdAt: -1 })
        .limit(5)
        .select('name email department designation joiningDate status'),
      Employee.find().select('joiningDate')
    ]);

    const byDepartment = byDepartmentRaw.map((item) => ({
      name: item._id || 'Unassigned',
      count: item.count
    }));

    const byStatus = byStatusRaw.map((item) => ({
      name: item._id || 'Unknown',
      value: item.count
    }));

    // Build 6-month hiring trend from actual joiningDate values.
    const monthlyHiring = [];
    for (let i = 5; i >= 0; i -= 1) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = monthDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const year = monthDate.getFullYear();
      const month = monthDate.getMonth();

      const hires = allJoiningDates.filter((emp) => {
        if (!emp.joiningDate) return false;
        const d = new Date(emp.joiningDate);
        return d.getFullYear() === year && d.getMonth() === month;
      }).length;

      monthlyHiring.push({ month: label, hires });
    }

    let userStats = null;
    if (['super_admin', 'hr_admin'].includes(req.user.role)) {
      const [totalUsers, activeUsers] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ isActive: true })
      ]);
      userStats = { totalUsers, activeUsers };
    }

    return res.json({
      data: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        departmentsCount: byDepartment.length,
        recentJoinersCount,
        byDepartment,
        byStatus,
        monthlyHiring,
        recentJoiners,
        userStats
      }
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
