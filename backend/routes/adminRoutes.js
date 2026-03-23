const express    = require('express');
const router     = express.Router();
const Product    = require('../models/Product');
const Order      = require('../models/Order');
const User       = require('../models/User');
const Subscriber = require('../models/Subscriber');
const { protect, adminOnly } = require('../middleware/auth');

/* ════════════════════════════════════════════════════════════════════════
   GET /api/admin/stats   — Dashboard overview
   ════════════════════════════════════════════════════════════════════════ */
router.get('/stats', protect, adminOnly, async (req, res, next) => {
  try {
    const [totalProducts, totalOrders, totalUsers, revenueAgg, totalSubscribers] = await Promise.all([
      Product.countDocuments({ isActive: true }),
      Order.countDocuments(),
      User.countDocuments({ role: 'user' }),
      Order.aggregate([{ $group: { _id: null, total: { $sum: '$total' } } }]),
      Subscriber.countDocuments({ isActive: true }),
    ]);

    // Count total reviews across all products
    const reviewAgg = await Product.aggregate([
      { $project: { count: { $size: { $ifNull: ['$reviews', []] } } } },
      { $group: { _id: null, total: { $sum: '$count' } } },
    ]).allowDiskUse(true);
    const totalReviews = reviewAgg[0]?.total || 0;

    const revenue = revenueAgg[0]?.total || 0;

    const recentOrders = await Order.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      stats: { totalProducts, totalOrders, totalUsers, revenue, totalReviews, totalSubscribers },
      recentOrders,
    });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   GET /api/admin/users  — All users
   ════════════════════════════════════════════════════════════════════════ */
router.get('/users', protect, adminOnly, async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
