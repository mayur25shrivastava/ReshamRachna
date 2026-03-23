/**
 * Razorpay Payment Routes
 * 
 * FLOW:
 *  1. Frontend calls POST /api/payment/create-order  → backend creates Razorpay order → returns order_id
 *  2. Frontend opens Razorpay popup with order_id
 *  3. Customer pays (card / UPI / netbanking / wallet)
 *  4. Razorpay calls Frontend with payment_id, order_id, signature
 *  5. Frontend calls POST /api/payment/verify → backend verifies signature
 *  6. If valid → backend saves order to MongoDB → returns success
 */

const express   = require('express');
const router    = express.Router();
const crypto    = require('crypto');
const Razorpay  = require('razorpay');
const Order     = require('../models/Order');
const Product   = require('../models/Product');
const { optionalAuth } = require('../middleware/auth');
const { TAX_RATE, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } = require('../config/constants');
const { sendOrderConfirmationEmail } = require('../config/email');

/* ── Razorpay instance ───────────────────────────────────────────────── */
const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/payment/create-order
   Called BEFORE opening Razorpay popup.
   Validates cart items, calculates total, creates Razorpay order.
   ════════════════════════════════════════════════════════════════════════ */
router.post('/create-order', optionalAuth, async (req, res, next) => {
  try {
    const { items } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    // Validate products — skip stale/deleted items, collect them to notify frontend
    let subtotal = 0;
    const validatedItems = [];
    const removedItems   = [];

    for (const item of items) {
      let product = null;
      try { product = await Product.findById(item.productId); } catch (_) {}

      if (!product || !product.isActive) {
        removedItems.push(item.productId);
        continue;
      }

      if (product.stock < item.qty) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} units left for "${product.name}"`,
        });
      }

      subtotal += product.price * item.qty;
      validatedItems.push({
        productId: product._id,
        name:      product.name,
        price:     product.price,
        qty:       item.qty,
        size:      item.size || null,
      });
    }

    if (!validatedItems.length) {
      return res.status(400).json({
        success: false, staleCart: true, removedItems,
        message: 'All items in your cart are no longer available. Your cart has been cleared.',
      });
    }

    if (removedItems.length) {
      return res.status(400).json({
        success: false, staleCart: true, removedItems,
        message: `${removedItems.length} unavailable item(s) were removed from your cart. Please review and place your order again.`,
      });
    }

    const tax         = Math.round(subtotal * TAX_RATE);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total       = subtotal + tax + shippingFee;

    // Razorpay amount is in PAISE (multiply ₹ by 100)
    const amountInPaise = total * 100;

    // Create Razorpay order
    const razorpayOrder = await razorpay.orders.create({
      amount:   amountInPaise,
      currency: 'INR',
      receipt:  'RR_' + Date.now().toString(36).toUpperCase(),
      notes: {
        items:    JSON.stringify(validatedItems.map(i => `${i.name} x${i.qty}`)),
        customer: req.user?.name || 'Guest',
      },
    });

    res.json({
      success:  true,
      orderId:  razorpayOrder.id,       // razorpay order id — pass to frontend popup
      amount:   amountInPaise,
      currency: 'INR',
      keyId:    process.env.RAZORPAY_KEY_ID,  // frontend needs this to open popup
      // breakdown for display
      breakdown: { subtotal, tax, shippingFee, total },
    });

  } catch (err) {
    console.error('Razorpay create-order error:', err);
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/payment/verify
   Called AFTER customer pays in popup.
   Verifies Razorpay signature (CRITICAL security step).
   If valid → saves order to MongoDB.
   ════════════════════════════════════════════════════════════════════════ */
router.post('/verify', optionalAuth, async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      items,
      shipping,
    } = req.body;

    // ── SIGNATURE VERIFICATION ─────────────────────────────────────────
    // This proves the payment actually came from Razorpay, not a fake request
    const body        = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expectedSig !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed — invalid signature',
      });
    }

    // ── SIGNATURE VALID — Save order to MongoDB ────────────────────────
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) continue;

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

      // Reduce stock
      product.stock = Math.max(0, product.stock - item.qty);
      await product.save();
    }

    const tax         = Math.round(subtotal * TAX_RATE);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total       = subtotal + tax + shippingFee;

    const order = await Order.create({
      user:       req.user?._id || null,
      guestEmail: !req.user ? (shipping?.email || null) : null,
      items:      orderItems,
      shipping,
      payment: {
        method:        'razorpay',
        status:        'paid',
        transactionId: razorpay_payment_id,
        razorpayOrderId:   razorpay_order_id,
        razorpaySignature: razorpay_signature,
      },
      subtotal,
      tax,
      shippingFee,
      total,
    });

    // Send order confirmation email
    const emailTo = req.user?.email || shipping?.email;
    const emailName = req.user?.name || shipping?.fullName || 'Customer';
    if (emailTo) {
      sendOrderConfirmationEmail(emailTo, emailName, order.orderId, order.total)
        .catch(err => console.error('Email error:', err));
    }

    res.json({
      success: true,
      order: {
        orderId: order.orderId,
        total:   order.total,
        status:  order.status,
      },
    });

  } catch (err) {
    console.error('Razorpay verify error:', err);
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/payment/cod
   Cash on Delivery — no Razorpay needed, save order directly
   ════════════════════════════════════════════════════════════════════════ */
router.post('/cod', optionalAuth, async (req, res, next) => {
  try {
    const { items, shipping } = req.body;

    if (!items?.length) {
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    let subtotal = 0;
    const orderItems   = [];
    const removedItems = [];

    for (const item of items) {
      let product = null;
      try { product = await Product.findById(item.productId); } catch (_) {}

      if (!product || !product.isActive) {
        removedItems.push(item.productId);
        continue;
      }

      if (product.stock < item.qty) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} units left for "${product.name}"`,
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

      product.stock = Math.max(0, product.stock - item.qty);
      await product.save();
    }

    if (!orderItems.length) {
      return res.status(400).json({
        success: false, staleCart: true, removedItems,
        message: 'All items in your cart are no longer available. Your cart has been cleared.',
      });
    }

    if (removedItems.length) {
      return res.status(400).json({
        success: false, staleCart: true, removedItems,
        message: `${removedItems.length} unavailable item(s) were removed from your cart. Please review and place your order again.`,
      });
    }

    const tax         = Math.round(subtotal * TAX_RATE);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total       = subtotal + tax + shippingFee;

    const order = await Order.create({
      user:       req.user?._id || null,
      guestEmail: !req.user ? (shipping?.email || null) : null,
      items:      orderItems,
      shipping,
      payment: {
        method:        'razorpay',
        status:        'paid',
        transactionId: razorpay_payment_id,
        razorpayOrderId:   razorpay_order_id,
        razorpaySignature: razorpay_signature,
      },
      subtotal,
      tax,
      shippingFee,
      total,
    });

    // Send order confirmation email
    const emailTo = req.user?.email || shipping?.email;
    const emailName = req.user?.name || shipping?.fullName || 'Customer';
    if (emailTo) {
      sendOrderConfirmationEmail(emailTo, emailName, order.orderId, order.total)
        .catch(err => console.error('Email error:', err));
    }

    res.json({
      success: true,
      order: {
        orderId: order.orderId,
        total:   order.total,
        status:  order.status,
      },
    });

  } catch (err) {
    console.error('Razorpay verify error:', err);
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/payment/cod
   Cash on Delivery — no Razorpay needed, save order directly
   ════════════════════════════════════════════════════════════════════════ */

module.exports = router;
