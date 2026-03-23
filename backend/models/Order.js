const mongoose = require('mongoose');
const { ORDER_STATUSES } = require('../config/constants');

const OrderItemSchema = new mongoose.Schema({
  product:  { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name:     String,
  brand:    String,
  price:    Number,
  qty:      { type: Number, required: true, min: 1 },
  size:     { type: String, default: null },
  imageUrl: String,
});

const OrderSchema = new mongoose.Schema({
  user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  guestEmail:  { type: String, default: null },
  items:       { type: [OrderItemSchema], required: true },

  shipping: {
    fullName: String,
    phone:    String,
    line1:    String,
    city:     String,
    state:    String,
    pin:      String,
    email:    String,
  },

  payment: {
    method:            { type: String, enum: ['card','upi','cod','razorpay','netbanking','wallet'] },
    status:            { type: String, enum: ['pending','paid','failed'], default: 'pending' },
    transactionId:     { type: String, default: null },   // razorpay_payment_id
    razorpayOrderId:   { type: String, default: null },   // razorpay order id
    razorpaySignature: { type: String, default: null },   // for audit trail
  },

  subtotal:    { type: Number, required: true },
  tax:         { type: Number, required: true },
  shippingFee: { type: Number, default: 0 },
  total:       { type: Number, required: true },

  status:  { type: String, enum: ORDER_STATUSES, default: 'placed' },
  orderId: { type: String, unique: true },
}, { timestamps: true });

// Auto-generate readable order ID like LX3K9F2A
OrderSchema.pre('save', function (next) {
  if (!this.orderId) {
    this.orderId = 'RR' + Date.now().toString(36).toUpperCase().slice(-8);
  }
  next();
});

module.exports = mongoose.model('Order', OrderSchema);
