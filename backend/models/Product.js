const mongoose = require('mongoose');
const { CATEGORIES, BADGE_TYPES } = require('../config/constants');

const ReviewSchema = new mongoose.Schema({
  user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name:    { type: String, required: true },
  rating:  { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
}, { timestamps: true });

const ImageSchema = new mongoose.Schema({
  data:        { type: Buffer, required: true },
  contentType: { type: String, required: true },
  filename:    { type: String },
  isPrimary:   { type: Boolean, default: false },
});

const ProductSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  brand:       { type: String, default: 'Resham Rachna', trim: true },
  description: { type: String, required: true },
  fabric:      { type: String, default: '' },
  occasion:    { type: String, default: '' },
  color:       { type: String, default: '' },
  work:        { type: String, default: '' },
  price:       { type: Number, required: true, min: 0 },
  oldPrice:    { type: Number, default: null },
  category:    { type: String, required: true },
  sizes:       [{ type: String }],
  badge:       { type: String, enum: [...BADGE_TYPES, null], default: null },
  stock:       { type: Number, default: 10, min: 0 },
  sku:         { type: String, default: '' },
  rating:      { type: Number, default: 0 },
  numReviews:  { type: Number, default: 0 },
  reviews:     [ReviewSchema],
  isActive:    { type: Boolean, default: true },
  freeShipping: { type: Boolean, default: true },
  shippingFee:  { type: Number, default: 0 },
  images:      [ImageSchema],
  thumbnail: {
    data:        Buffer,
    contentType: String,
  },
}, { timestamps: true });

ProductSchema.virtual('discount').get(function () {
  if (!this.oldPrice || this.oldPrice <= this.price) return 0;
  return Math.round((1 - this.price / this.oldPrice) * 100);
});
ProductSchema.virtual('imageUrl').get(function () {
  return `/api/products/${this._id}/image`;
});
ProductSchema.virtual('thumbnailUrl').get(function () {
  return `/api/products/${this._id}/thumbnail`;
});
ProductSchema.virtual('imageUrls').get(function () {
  return (this.images || []).map((_, idx) => `/api/products/${this._id}/image/${idx}`);
});
ProductSchema.set('toJSON',   { virtuals: true });
ProductSchema.set('toObject', { virtuals: true });

ProductSchema.methods.recalcRating = function () {
  if (!this.reviews.length) { this.rating = 0; this.numReviews = 0; return; }
  this.numReviews = this.reviews.length;
  this.rating = this.reviews.reduce((s, r) => s + r.rating, 0) / this.reviews.length;
};

/* ── Indexes for fast sorts & filters (prevents sort memory errors) ── */
ProductSchema.index({ isActive: 1, createdAt: -1 });
ProductSchema.index({ isActive: 1, category: 1, createdAt: -1 });
ProductSchema.index({ isActive: 1, price: 1 });
ProductSchema.index({ isActive: 1, rating: -1 });
ProductSchema.index({ isActive: 1, name: 1 });
ProductSchema.index({ isActive: 1, badge: 1, createdAt: -1 });

module.exports = mongoose.model('Product', ProductSchema);
