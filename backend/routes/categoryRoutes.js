const express  = require('express');
const router   = express.Router();
const Category = require('../models/Category');
const Product  = require('../models/Product');
const { protect, adminOnly } = require('../middleware/auth');

/* ── GET /api/categories  — public, all active categories ── */
router.get('/', async (req, res, next) => {
  try {
    const cats = await Category.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
    res.json({ success: true, categories: cats });
  } catch(err){ next(err); }
});

/* ── POST /api/categories  — admin, create new ── */
router.post('/', protect, adminOnly, async (req, res, next) => {
  try {
    const { label, emoji, subtitle } = req.body;
    if (!label) return res.status(400).json({ success:false, message:'Label is required' });

    // generate id from label — lowercase, no spaces
    const id = label.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    if (!id) return res.status(400).json({ success:false, message:'Invalid label' });

    // Check duplicate
    const exists = await Category.findOne({ id });
    if (exists) return res.status(400).json({ success:false, message:`Category "${id}" already exists` });

    const count = await Category.countDocuments();
    const cat   = await Category.create({ id, label, emoji: emoji || '✦', subtitle: subtitle || '', order: count });

    res.status(201).json({ success: true, category: cat });
  } catch(err){ next(err); }
});

/* ── PUT /api/categories/:id  — admin, update ── */
router.put('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const cat = await Category.findOne({ id: req.params.id });
    if (!cat) return res.status(404).json({ success:false, message:'Category not found' });
    const { label, emoji, subtitle, isActive, order } = req.body;
    if (label    !== undefined) cat.label    = label;
    if (emoji    !== undefined) cat.emoji    = emoji;
    if (subtitle !== undefined) cat.subtitle = subtitle;
    if (isActive !== undefined) cat.isActive = isActive;
    if (order    !== undefined) cat.order    = order;
    await cat.save();
    res.json({ success: true, category: cat });
  } catch(err){ next(err); }
});

/* ── DELETE /api/categories/:id  — admin, soft delete ── */
router.delete('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const cat = await Category.findOne({ id: req.params.id });
    if (!cat) return res.status(404).json({ success:false, message:'Category not found' });

    // Check if products exist in this category
    const count = await Product.countDocuments({ category: req.params.id, isActive: true });
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete — ${count} active product(s) in this category. Move or hide them first.`
      });
    }

    await Category.deleteOne({ id: req.params.id });
    res.json({ success: true, message: `Category "${cat.label}" deleted` });
  } catch(err){ next(err); }
});

module.exports = router;
