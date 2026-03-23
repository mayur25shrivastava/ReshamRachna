const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendVerificationEmail } = require('../config/email');

/* ── Helper ──────────────────────────────────────────────────────────── */
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const sanitizeUser = (user) => ({
  _id:        user._id,
  name:       user.name,
  email:      user.email,
  role:       user.role,
  isVerified: user.isVerified || false,
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/register
   ════════════════════════════════════════════════════════════════════════ */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }
    const verifyCode    = Math.floor(100000 + Math.random() * 900000).toString();
    const verifyCodeExp = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const user  = await User.create({ name, email, password, verifyCode, verifyCodeExp, isVerified: false });
    const token = signToken(user._id);
    req.session.token = token;
    await sendVerificationEmail(email, name, verifyCode);
    res.status(201).json({ success: true, token, user: sanitizeUser(user), requiresVerification: true });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/verify-email ── */
router.post('/verify-email', protect, async (req, res, next) => {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user._id).select('+verifyCode +verifyCodeExp');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.isVerified) return res.json({ success: true, message: 'Already verified' });
    if (!user.verifyCode || user.verifyCode !== code)
      return res.status(400).json({ success: false, message: 'Invalid verification code' });
    if (user.verifyCodeExp < new Date())
      return res.status(400).json({ success: false, message: 'Code expired. Request a new one.' });
    await User.findByIdAndUpdate(req.user._id, { isVerified: true, verifyCode: null, verifyCodeExp: null });
    res.json({ success: true, message: 'Email verified!' });
  } catch (err) { next(err); }
});

/* ── POST /api/auth/resend-verification ── */
router.post('/resend-verification', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+verifyCode +verifyCodeExp');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.isVerified) return res.json({ success: true, message: 'Already verified' });
    const verifyCode    = Math.floor(100000 + Math.random() * 900000).toString();
    const verifyCodeExp = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await User.findByIdAndUpdate(req.user._id, { verifyCode, verifyCodeExp });
    const result = await sendVerificationEmail(user.email, user.name, verifyCode);
    res.json({ success: true, message: 'Verification code sent.', emailSent: result.success });
  } catch (err) { next(err); }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/verify-email
   ════════════════════════════════════════════════════════════════════════ */
router.post('/verify-email', protect, async (req, res, next) => {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user._id).select('+verifyCode +verifyCodeExp');

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.isVerified) return res.json({ success: true, message: 'Already verified' });

    if (!user.verifyCode || user.verifyCode !== code) {
      return res.status(400).json({ success: false, message: 'Invalid verification code' });
    }
    if (user.verifyCodeExp < new Date()) {
      return res.status(400).json({ success: false, message: 'Verification code expired. Please request a new one.' });
    }

    user.isVerified    = true;
    user.verifyCode    = undefined;
    user.verifyCodeExp = undefined;
    await user.save();

    res.json({ success: true, message: 'Email verified successfully!' });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/resend-verification
   ════════════════════════════════════════════════════════════════════════ */
router.post('/resend-verification', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+verifyCode +verifyCodeExp');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.isVerified) return res.json({ success: true, message: 'Already verified' });

    const verifyCode    = Math.floor(100000 + Math.random() * 900000).toString();
    const verifyCodeExp = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await User.findByIdAndUpdate(req.user._id, { verifyCode, verifyCodeExp });

    // Send email — never throws, always returns
    const result = await sendVerificationEmail(user.email, user.name, verifyCode);
    console.log('Email result:', result);

    res.json({ success: true, message: 'Verification code sent. Check your email.' });
  } catch (err) {
    console.error('Resend verification error:', err);
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/login
   ════════════════════════════════════════════════════════════════════════ */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    req.session.token = token;

    if (user.role !== 'admin' && !user.isVerified) {
      return res.json({ success: true, token, user: sanitizeUser(user), requiresVerification: true });
    }
    res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/logout
   ════════════════════════════════════════════════════════════════════════ */
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'Logged out successfully' });
});

/* ════════════════════════════════════════════════════════════════════════
   GET /api/auth/me  — current user profile
   ════════════════════════════════════════════════════════════════════════ */
router.get('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('wishlist', 'name price brand imageUrl thumbnailUrl');
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   PUT /api/auth/me  — update profile
   ════════════════════════════════════════════════════════════════════════ */
router.put('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (req.body.name)     user.name     = req.body.name;
    if (req.body.password) user.password = req.body.password;
    await user.save();
    res.json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   PUT /api/auth/wishlist/:productId  — toggle wishlist item
   ════════════════════════════════════════════════════════════════════════ */
router.put('/wishlist/:productId', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const pid  = req.params.productId;
    const idx  = user.wishlist.findIndex((id) => id.toString() === pid);
    const action = idx > -1 ? 'removed' : 'added';

    if (idx > -1) user.wishlist.splice(idx, 1);
    else          user.wishlist.push(pid);

    await user.save();
    res.json({ success: true, action, wishlist: user.wishlist });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/address  — add address
   ════════════════════════════════════════════════════════════════════════ */
router.post('/address', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.addresses.push(req.body);
    await user.save();
    res.status(201).json({ success: true, addresses: user.addresses });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/forgot-password
   Since we have no email service, we return a success message but
   note the reset token in console (admin can manually reset via seed)
   ════════════════════════════════════════════════════════════════════════ */
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email required' });

    const user = await User.findOne({ email });
    // Always return success to prevent email enumeration
    if (!user) return res.json({ success: true, message: 'If that email exists, a reset link has been sent' });

    // Generate a simple reset token (6-digit code)
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetToken     = resetCode;
    user.resetTokenExp  = Date.now() + 60 * 60 * 1000; // 1 hour
    await user.save();

    // Log to console — admin can see this in Render logs
    console.log(`🔑 Password reset code for ${email}: ${resetCode}`);

    res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/reset-password
   ════════════════════════════════════════════════════════════════════════ */
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: 'All fields required' });
    }

    const user = await User.findOne({ email }).select('+password +resetToken +resetTokenExp');
    if (!user || user.resetToken !== code || user.resetTokenExp < Date.now()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code' });
    }

    user.password      = newPassword;
    user.resetToken    = undefined;
    user.resetTokenExp = undefined;
    await user.save();

    res.json({ success: true, message: 'Password reset successfully' });
  } catch (err) {
    next(err);
  }
});

/* ════════════════════════════════════════════════════════════════════════
   POST /api/auth/admin-verify-all  — One-time fix for existing accounts
   Marks all existing unverified users as verified
   ════════════════════════════════════════════════════════════════════════ */
const { adminOnly } = require('../middleware/auth');
router.post('/admin-verify-all', protect, adminOnly, async (req, res, next) => {
  try {
    const result = await User.updateMany(
      { isVerified: { $ne: true } },
      { $set: { isVerified: true } }
    );
    res.json({ success: true, message: `Verified ${result.modifiedCount} existing accounts` });
  } catch (err) { next(err); }
});

module.exports = router;
