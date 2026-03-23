const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

/* ── Address sub-document ────────────────────────────────────────────── */
const AddressSchema = new mongoose.Schema({
  label:     { type: String, default: 'Home' },
  fullName:  String,
  phone:     String,
  line1:     String,
  city:      String,
  state:     String,
  pin:       String,
  isDefault: { type: Boolean, default: false },
});

/* ── User schema ─────────────────────────────────────────────────────── */
const UserSchema = new mongoose.Schema(
  {
    name:          { type: String, required: true, trim: true },
    email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
    password:      { type: String, required: true, minlength: 6, select: false },
    role:          { type: String, enum: ['user', 'admin'], default: 'user' },
    addresses:     [AddressSchema],
    wishlist:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    resetToken:    { type: String, select: false },
    resetTokenExp: { type: Date,   select: false },
    isVerified:    { type: Boolean, default: false },
    verifyCode:    { type: String,  select: false },
    verifyCodeExp: { type: Date,    select: false },
  },
  { timestamps: true }
);

/* ── Hash password before save ───────────────────────────────────────── */
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

/* ── Compare plain password with hashed ─────────────────────────────── */
UserSchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model('User', UserSchema);
