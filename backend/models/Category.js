const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema({
  id:       { type: String, required: true, unique: true, lowercase: true, trim: true },
  label:    { type: String, required: true, trim: true },
  emoji:    { type: String, default: '✦' },
  subtitle: { type: String, default: '' },
  order:    { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Category', CategorySchema);
