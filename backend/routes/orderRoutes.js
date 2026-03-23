const express  = require('express');
const router   = express.Router();
const Order    = require('../models/Order');
const Product  = require('../models/Product');
const { protect, adminOnly, optionalAuth } = require('../middleware/auth');
const { TAX_RATE, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } = require('../config/constants');

/* ════════════════════════════════════════════════════════════════════════
   POST /api/orders   — Place a new order (guest or logged-in)
   ════════════════════════════════════════════════════════════════════════ */
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const { items, shipping, payment } = req.body;

    if (!items?.length) {
      return res.status(400).json({ success: false, message: 'No items in order' });
    }

    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product || !product.isActive) {
        return res.status(400).json({
          success: false,
          message: `Product not available: ${item.productId}`,
        });
      }
      if (product.stock < item.qty) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}"`,
        });
      }

      subtotal += product.price * item.qty;

      orderItems.push({
        product:  product._id,
        name:     product.name,
        brand:    product.brand,
        price:    product.price,
        qty:      item.qty,
        size:     item.size || null,
        imageUrl: product.thumbnailUrl,
      });

      // Decrement stock
      product.stock -= item.qty;
      await product.save();
    }

    const tax         = Math.round(subtotal * TAX_RATE);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total       = subtotal + tax + shippingFee;

    const order = await Order.create({
      user:        req.user?._id  || null,
      guestEmail:  !req.user ? (shipping.email || null) : null,
      items:       orderItems,
      shipping,
      payment: {
        method: payment.method,
        status: payment.method === 'cod' ? 'pending' : 'paid',
      },
      subtotal,
      tax,
      shippingFee,
      total,
    });

    res.status(201).json({
      success: true,
      order: {
        orderId: order.orderId,
        total:   order.total,
        status:  order.status,
      },
    });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   GET /api/orders/track/:orderId  — Public order tracking (no auth needed)
   Returns limited info: status, items, dates — no personal payment details
   ════════════════════════════════════════════════════════════════════════ */
router.get('/track/:orderId', async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId.toUpperCase() });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({
      success: true,
      order: {
        orderId:   order.orderId,
        status:    order.status,
        createdAt: order.createdAt,
        total:     order.total,
        payment:   { method: order.payment?.method },
        items:     order.items.map(i => ({
          name:  i.name,
          qty:   i.qty,
          size:  i.size,
          price: i.price,
        })),
        shipping: {
          city:  order.shipping?.city,
          state: order.shipping?.state,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   GET /api/orders/my   — Logged-in user's order history
   ════════════════════════════════════════════════════════════════════════ */
router.get('/my', protect, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   GET /api/orders/:orderId  — Single order detail
   ════════════════════════════════════════════════════════════════════════ */
router.get('/:orderId', protect, async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const isOwner = order.user?.toString() === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   ADMIN — GET /api/orders  — All orders with pagination
   ════════════════════════════════════════════════════════════════════════ */
router.get('/', protect, adminOnly, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const filter = status ? { status } : {};
    const total  = await Order.countDocuments(filter);

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    res.json({ success: true, total, orders });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   ADMIN — PUT /api/orders/:orderId/status
   ════════════════════════════════════════════════════════════════════════ */
router.put('/:orderId/status', protect, adminOnly, async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    order.status = req.body.status;
    await order.save();
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
