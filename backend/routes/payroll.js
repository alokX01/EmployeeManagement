const express = require('express');
const mongoose = require('mongoose');
const SalaryStructure = require('../models/SalaryStructure');
const PayrollRecord = require('../models/PayrollRecord');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function computeTotals({ basicSalary = 0, hra = 0, allowances = [], deductions = [], bonus = 0 }) {
  const allowanceTotal = allowances.reduce((s, a) => s + Number(a.amount || 0), 0);
  const deductionTotal = deductions.reduce((s, d) => s + Number(d.amount || 0), 0);
  const grossPay = Number(basicSalary || 0) + Number(hra || 0) + allowanceTotal + Number(bonus || 0);
  const netPay = Math.max(0, grossPay - deductionTotal);
  return { grossPay, totalDeductions: deductionTotal, netPay };
}

// GET /api/payroll/structures: list salary structures (HR/Admin).
router.get('/structures', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const list = await SalaryStructure.find()
      .populate('employeeId', 'name email department designation status')
      .sort({ updatedAt: -1 });
    return res.json({ data: list });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/payroll/structures/:employeeId: create or update an employee salary structure.
router.put('/structures/:employeeId', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.employeeId)) {
      return res.status(400).json({ message: 'Invalid employee ID' });
    }

    const { currency = 'INR', basicSalary, hra = 0, allowances = [], deductions = [], effectiveDate } = req.body || {};
    if (basicSalary === undefined || Number(basicSalary) < 0) {
      return res.status(400).json({ message: 'Valid basic salary is required' });
    }

    const cleanAllowances = Array.isArray(allowances)
      ? allowances.filter((a) => a && a.label && Number(a.amount) >= 0)
      : [];
    const cleanDeductions = Array.isArray(deductions)
      ? deductions.filter((d) => d && d.label && Number(d.amount) >= 0)
      : [];

    const structure = await SalaryStructure.findOneAndUpdate(
      { employeeId: req.params.employeeId },
      {
        $set: {
          currency,
          basicSalary: Number(basicSalary),
          hra: Number(hra) || 0,
          allowances: cleanAllowances,
          deductions: cleanDeductions,
          effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date()
        }
      },
      { new: true, upsert: true, runValidators: true }
    ).populate('employeeId', 'name email department designation status');

    return res.json({ data: structure });
  } catch (error) {
    return next(error);
  }
});

// GET /api/payroll/records: payroll history & payslips (admins see all; employees see own).
router.get('/records', requireAuth, async (req, res, next) => {
  try {
    const isAdmin = ['super_admin', 'hr_admin'].includes(req.user.role);
    const filter = {};

    if (!isAdmin) {
      const ownId = req.user.employeeId?._id || req.user.employeeId;
      if (!ownId) return res.json({ data: [] });
      filter.employeeId = ownId;
    } else if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      filter.employeeId = req.query.employeeId;
    }

    if (req.query.month) filter.month = Number(req.query.month);
    if (req.query.year) filter.year = Number(req.query.year);
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;

    const records = await PayrollRecord.find(filter)
      .populate('employeeId', 'name email department designation employeeCode joiningDate')
      .sort({ year: -1, month: -1, createdAt: -1 });

    return res.json({ data: records });
  } catch (error) {
    return next(error);
  }
});

// POST /api/payroll/generate: generate monthly payroll records from salary structures.
router.post('/generate', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const month = Number(req.body?.month);
    const year = Number(req.body?.year);
    if (!month || month < 1 || month > 12 || !year || year < 2020) {
      return res.status(400).json({ message: 'Valid month (1-12) and year are required' });
    }

    const structures = await SalaryStructure.find().populate('employeeId', 'status');
    const created = [];
    let skipped = 0;

    for (const s of structures) {
      if (!s.employeeId || s.employeeId.status === 'Terminated') continue;
      const exists = await PayrollRecord.findOne({ employeeId: s.employeeId._id, month, year });
      if (exists) {
        skipped += 1;
        continue;
      }

      const totals = computeTotals({
        basicSalary: s.basicSalary,
        hra: s.hra,
        allowances: s.allowances,
        deductions: s.deductions,
        bonus: 0
      });

      const rec = await PayrollRecord.create({
        employeeId: s.employeeId._id,
        month,
        year,
        currency: s.currency || 'INR',
        basicSalary: s.basicSalary,
        hra: s.hra,
        allowances: s.allowances,
        deductions: s.deductions,
        bonus: 0,
        ...totals,
        status: 'Draft'
      });
      created.push(rec);
    }

    return res.status(201).json({
      message: `Generated ${created.length} payroll record(s)${skipped ? `, ${skipped} already existed` : ''}`,
      generatedCount: created.length,
      skippedCount: skipped
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/payroll/records/:id: update bonus, notes, or status (Draft -> Processed -> Paid).
router.patch('/records/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid payroll record ID' });
    }

    const record = await PayrollRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Payroll record not found' });

    const { bonus, status, notes } = req.body || {};
    if (bonus !== undefined) {
      record.bonus = Math.max(0, Number(bonus) || 0);
      const totals = computeTotals(record);
      record.grossPay = totals.grossPay;
      record.totalDeductions = totals.totalDeductions;
      record.netPay = totals.netPay;
    }
    if (notes !== undefined) record.notes = String(notes).trim();
    if (status && ['Draft', 'Processed', 'Paid'].includes(status)) {
      record.status = status;
      if (status === 'Paid' && !record.paidAt) record.paidAt = new Date();
    }

    await record.save();
    await record.populate('employeeId', 'name email department designation employeeCode joiningDate');
    return res.json({ data: record });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/payroll/records/:id: delete a Draft payroll record.
router.delete('/records/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid payroll record ID' });
    }
    const record = await PayrollRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Payroll record not found' });
    if (record.status === 'Paid') {
      return res.status(400).json({ message: 'Paid payroll records cannot be deleted' });
    }
    await record.deleteOne();
    return res.json({ message: 'Payroll record deleted' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
