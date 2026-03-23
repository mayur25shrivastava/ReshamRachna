const express    = require('express');
const router     = express.Router();
const Product    = require('../models/Product');
const Subscriber = require('../models/Subscriber');
const { protect, adminOnly } = require('../middleware/auth');

/* ── GET /api/reviews/featured — public ─────────────────────────────── */
router.get('/featured', async (req, res, next) => {
  try {
    const products = await Product.find(
      { isActive: true, numReviews: { $gt: 0 } },
      { name: 1, brand: 1, reviews: 1 }
    ).limit(20);

    const all = [];
    products.forEach(p => {
      p.reviews.forEach(r => {
        all.push({
          _id:          r._id,
          productId:    p._id,
          name:         r.name,
          rating:       r.rating,
          comment:      r.comment,
          createdAt:    r.createdAt,
          productName:  p.name,
          productBrand: p.brand,
        });
      });
    });

    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, reviews: all.slice(0, 12) });
  } catch (err) { next(err); }
});

/* ── GET /api/reviews/all — admin: all reviews with product info ─────── */
router.get('/all', protect, adminOnly, async (req, res, next) => {
  try {
    const products = await Product.find(
      { numReviews: { $gt: 0 } },
      { name: 1, brand: 1, reviews: 1 }
    ).lean();

    const all = [];
    products.forEach(p => {
      (p.reviews || []).forEach(r => {
        all.push({
          _id:          r._id,
          productId:    p._id,
          productName:  p.name,
          productBrand: p.brand,
          name:         r.name,
          rating:       r.rating,
          comment:      r.comment,
          createdAt:    r.createdAt,
        });
      });
    });

    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, total: all.length, reviews: all });
  } catch (err) { next(err); }
});

/* ── DELETE /api/reviews/:productId/:reviewId — admin ───────────────── */
router.delete('/:productId/:reviewId', protect, adminOnly, async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const before = product.reviews.length;
    product.reviews = product.reviews.filter(
      r => r._id.toString() !== req.params.reviewId
    );

    if (product.reviews.length === before) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    product.recalcRating();
    await product.save();
    res.json({ success: true, message: 'Review deleted' });
  } catch (err) { next(err); }
});

/* ── POST /api/reviews/subscribe — public ───────────────────────────── */
router.post('/subscribe', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }

    const existing = await Subscriber.findOne({ email });
    if (existing) {
      if (!existing.isActive) { existing.isActive = true; await existing.save(); }
      return res.json({ success: true, message: existing.isActive ? 'You are already subscribed! 🎉' : 'Welcome back! Re-subscribed successfully.' });
    }

    await Subscriber.create({ email });
    res.status(201).json({ success: true, message: 'Subscribed successfully! Thank you 🎉' });
  } catch (err) {
    if (err.code === 11000) return res.json({ success: true, message: 'You are already subscribed! 🎉' });
    next(err);
  }
});

/* ── GET /api/reviews/subscribers — admin ───────────────────────────── */
router.get('/subscribers', protect, adminOnly, async (req, res, next) => {
  try {
    const count = await Subscriber.countDocuments({ isActive: true });
    const list  = await Subscriber.find({ isActive: true }).sort({ createdAt: -1 });
    res.json({ success: true, count, subscribers: list });
  } catch (err) { next(err); }
});

/* ── DELETE /api/reviews/subscribers/:id — admin ────────────────────── */
router.delete('/subscribers/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const sub = await Subscriber.findById(req.params.id);
    if (!sub) return res.status(404).json({ success: false, message: 'Subscriber not found' });
    sub.isActive = false;
    await sub.save();
    res.json({ success: true, message: 'Subscriber removed' });
  } catch (err) { next(err); }
});

/* ── POST /api/reviews/admin/:productId — admin add review ── */
router.post('/admin/:productId', protect, adminOnly, async (req, res, next) => {
  try {
    const { name, rating, comment } = req.body;
    if (!name || !rating || !comment) {
      return res.status(400).json({ success: false, message: 'All fields required' });
    }
    const Product = require('../models/Product');
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    product.reviews.push({ name, rating: Number(rating), comment, user: null });
    product.recalcRating();
    await product.save();
    res.status(201).json({ success: true, message: 'Review added' });
  } catch (err) { next(err); }
});

module.exports = router;
