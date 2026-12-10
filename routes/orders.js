// API для корзины и заказов
//   POST /api/cart/preview  — пересчитать корзину по актуальным ценам из базы
//   POST /api/orders        — создать заказ
const express = require('express');
const { validateCustomer } = require('../shared/validation');
const { priceCart, createOrder, FREE_SHIPPING_FROM } = require('../services/orderService');

const router = express.Router();

router.post('/cart/preview', async (req, res, next) => {
  try {
    const items = req.body && req.body.items;
    if (Array.isArray(items) && items.length === 0) {
      return res.json({ lines: [], missing: [], itemsTotal: 0, shippingPrice: 0, totalPrice: 0, freeShippingFrom: FREE_SHIPPING_FROM });
    }
    const cart = await priceCart(items);
    res.json({
      lines: cart.lines.map(({ book, ...rest }) => rest), // не отдаём весь документ
      missing: cart.missing,
      itemsTotal: cart.itemsTotal,
      shippingPrice: cart.shippingPrice,
      totalPrice: cart.totalPrice,
      freeShippingFrom: FREE_SHIPPING_FROM,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/orders', async (req, res, next) => {
  try {
    const body = req.body || {};

    // Валидация на БЭКЕНДЕ (те же правила, что и в браузере)
    const result = validateCustomer(body.customer);
    if (!result.valid) {
      return res.status(400).json({ message: 'Formulář obsahuje chyby.', errors: result.errors });
    }

    const order = await createOrder(result.values, body.items);

    res.status(201).json({
      orderNumber: order.orderNumber,
      totalPrice: order.totalPrice,
      email: order.customer.email,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
