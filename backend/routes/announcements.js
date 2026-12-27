const express = require('express');
const mongoose = require('mongoose');
const Announcement = require('../models/Announcement');
const Holiday = require('../models/Holiday');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// ----- ANNOUNCEMENTS -----
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const items = await Announcement.find()
      .populate('createdBy', 'name role')
      .sort({ pinned: -1, createdAt: -1 });
    return res.json({ data: items });
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { title, content, category = 'General', priority = 'Normal', pinned = false, eventDate = null } = req.body || {};
    if (!title || !content) return res.status(400).json({ message: 'Title and content are required' });

    const created = await Announcement.create({
      title: String(title).trim(),
      content: String(content).trim(),
      category,
      priority,
      pinned: Boolean(pinned),
      eventDate: eventDate ? new Date(eventDate) : null,
      createdBy: req.user._id
    });
    await created.populate('createdBy', 'name role');
    return res.status(201).json({ data: created });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid ID' });
    await Announcement.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Announcement deleted' });
  } catch (error) {
    return next(error);
  }
});

// ----- HOLIDAYS -----
router.get('/holidays', requireAuth, async (req, res, next) => {
  try {
    const holidays = await Holiday.find().sort({ date: 1 });
    return res.json({ data: holidays });
  } catch (error) {
    return next(error);
  }
});

router.post('/holidays', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    const { name, date, type = 'Public', description = '' } = req.body || {};
    if (!name || !date) return res.status(400).json({ message: 'Holiday name and date are required' });
    const holiday = await Holiday.create({
      name: String(name).trim(),
      date: String(date).trim(),
      type,
      description: String(description).trim()
    });
    return res.status(201).json({ data: holiday });
  } catch (error) {
    return next(error);
  }
});

router.delete('/holidays/:id', requireAuth, requireRole('super_admin', 'hr_admin'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid ID' });
    await Holiday.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Holiday deleted' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
