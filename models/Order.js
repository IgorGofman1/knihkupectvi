// Модель заказа.
// В заказе сохраняем КОПИЮ названия и цены книги на момент покупки:
// если цена книги потом изменится, старый заказ останется правильным.
const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    title: { type: String, required: true },
    author: { type: String },
    price: { type: Number, required: true },     // цена за 1 шт. в момент заказа
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true },  // price * quantity
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      city: { type: String, required: true },
      zip: { type: String, required: true },
      note: { type: String },
    },
    items: { type: [orderItemSchema], required: true },
    itemsTotal: { type: Number, required: true },
    shippingPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ['new', 'paid', 'shipped', 'delivered', 'cancelled'],
      default: 'new',
    },
    gdprConsentAt: { type: Date, required: true }, // когда покупатель дал согласие
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
