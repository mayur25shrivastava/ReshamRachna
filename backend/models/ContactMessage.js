const mongoose = require('mongoose');

const ContactMessageSchema = new mongoose.Schema({
  name:    { type: String, required: true, trim: true },
  email:   { type: String, required: true, trim: true, lowercase: true },
  subject: { type: String, default: 'General Enquiry' },
  message: { type: String, required: true },
  status:  { type: String, enum: ['unread','read','replied'], default: 'unread' },
  reply:   { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('ContactMessage', ContactMessageSchema);
