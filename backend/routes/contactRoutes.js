const express        = require('express');
const router         = express.Router();
const ContactMessage = require('../models/ContactMessage');
const { protect, adminOnly } = require('../middleware/auth');

/* ── POST /api/contact  — public, submit message ── */
router.post('/', async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: 'Name, email and message are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }
    const msg = await ContactMessage.create({ name, email, subject: subject || 'General Enquiry', message });
    res.status(201).json({ success: true, message: 'Message sent! We\'ll get back to you within 24 hours.', id: msg._id });
  } catch (err) { next(err); }
});

/* ── GET /api/contact  — admin, all messages ── */
router.get('/', protect, adminOnly, async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const messages = await ContactMessage.find(filter).sort({ createdAt: -1 }).limit(100);
    const unreadCount = await ContactMessage.countDocuments({ status: 'unread' });
    res.json({ success: true, total: messages.length, unreadCount, messages });
  } catch (err) { next(err); }
});

/* ── PUT /api/contact/:id  — admin, update status ── */
router.put('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const { status, reply } = req.body;
    const msg = await ContactMessage.findById(req.params.id);
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    if (status) msg.status = status;
    if (reply !== undefined) msg.reply = reply;
    await msg.save();
    res.json({ success: true, message: msg });
  } catch (err) { next(err); }
});

/* ── DELETE /api/contact/:id  — admin ── */
router.delete('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    await ContactMessage.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Message deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
