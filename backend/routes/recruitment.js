const express = require('express');
const mongoose = require('mongoose');
const JobOpening = require('../models/JobOpening');
const Candidate = require('../models/Candidate');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// ----- JOB OPENINGS -----
router.get('/jobs', requireAuth, requireRole('super_admin', 'hr_admin', 'manager'), async (req, res, next) => {
  try {
    const jobs = await JobOpening.find().sort({ createdAt: -1 });
    const counts = await Candidate.aggregate([
      { $group: { _id: '$jobId', total: { $sum: 1 }, active: { $sum: { $cond: [{ $in: ['$stage', ['Applied', 'Screening', 'Interview', 'Offer']] }, 1, 0] } } } }
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c]));
    const data = jobs.map((job) => ({
      ...job.toObject(),
      candidateCount: countMap[job._id.toString()]?.total || 0,
      activeCandidates: countMap[job._id.toString()]?.active || 0
    }));
    return res.json({ data });
  } catch (error) {
    return next(error);
  }
});

router.post('/jobs', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { title, department, location, employmentType, openings, experience, salaryRange, description, status } = req.body || {};
    if (!title || !department) return res.status(400).json({ message: 'Job title and department are required' });

    const job = await JobOpening.create({
      title: String(title).trim(),
      department: String(department).trim(),
      location: String(location || 'Hybrid').trim(),
      employmentType: employmentType || 'Full-time',
      openings: Math.max(1, Number(openings) || 1),
      experience: String(experience || '').trim(),
      salaryRange: String(salaryRange || '').trim(),
      description: String(description || '').trim(),
      status: status || 'Open',
      createdBy: req.user._id
    });
    return res.status(201).json({ data: job });
  } catch (error) {
    return next(error);
  }
});

router.patch('/jobs/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid job ID' });
    const job = await JobOpening.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
    if (!job) return res.status(404).json({ message: 'Job opening not found' });
    return res.json({ data: job });
  } catch (error) {
    return next(error);
  }
});

router.delete('/jobs/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid job ID' });
    await Candidate.deleteMany({ jobId: req.params.id });
    await JobOpening.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Job opening deleted' });
  } catch (error) {
    return next(error);
  }
});

// ----- CANDIDATES -----
router.get('/candidates', requireAuth, requireRole('super_admin', 'hr_admin', 'manager'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.jobId && mongoose.Types.ObjectId.isValid(req.query.jobId)) filter.jobId = req.query.jobId;
    if (req.query.stage && req.query.stage !== 'All') filter.stage = req.query.stage;

    const candidates = await Candidate.find(filter)
      .populate('jobId', 'title department')
      .sort({ createdAt: -1 });
    return res.json({ data: candidates });
  } catch (error) {
    return next(error);
  }
});

router.post('/candidates', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { jobId, name, email, phone = '', resumeUrl = '', stage = 'Applied', source = 'Direct', interviewDate, interviewerName = '', interviewNotes = '' } = req.body || {};
    if (!jobId || !mongoose.Types.ObjectId.isValid(jobId) || !name || !email) {
      return res.status(400).json({ message: 'Job opening, name, and email are required' });
    }
    const candidate = await Candidate.create({
      jobId,
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      resumeUrl: String(resumeUrl).trim(),
      stage,
      source: String(source).trim(),
      interviewDate: interviewDate ? new Date(interviewDate) : null,
      interviewerName: String(interviewerName).trim(),
      interviewNotes: String(interviewNotes).trim()
    });
    await candidate.populate('jobId', 'title department');
    return res.status(201).json({ data: candidate });
  } catch (error) {
    return next(error);
  }
});

router.patch('/candidates/:id', requireAuth, requireRole('super_admin', 'hr_admin', 'manager'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid candidate ID' });
    const allowed = ['stage', 'interviewDate', 'interviewerName', 'interviewNotes', 'rating', 'phone', 'resumeUrl'];
    const update = {};
    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, k)) {
        update[k] = k === 'interviewDate' && !req.body[k] ? null : req.body[k];
      }
    }
    const candidate = await Candidate.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true })
      .populate('jobId', 'title department');
    if (!candidate) return res.status(404).json({ message: 'Candidate not found' });
    return res.json({ data: candidate });
  } catch (error) {
    return next(error);
  }
});

router.delete('/candidates/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid candidate ID' });
    await Candidate.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Candidate removed' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
