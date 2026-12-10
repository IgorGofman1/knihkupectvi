// Логика корзины и заказа.
// ВАЖНО: цены всегда берутся из базы. Браузер присылает только ID книги и количество.
const mongoose = require('mongoose');
const Book = require('../models/Book');
const Order = require('../models/Order');

const SHIPPING_PRICE = 79;           // Kč
const FREE_SHIPPING_FROM = 1000;     // od této částky doprava zdarma
const MAX_QTY = 99;
const MAX_LINES = 50;

// Ошибка, которую можно показать пользователю (HTTP 400)
class ValidationError extends Error {
  constructor(message, errors) {
    super(message);
    this.status = 400;
    this.errors = errors;
  }
}

// Проверяет и нормализует список товаров из корзины: [{ bookId, quantity }]
function normalizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ValidationError('Košík je prázdný.');
  }
  if (rawItems.length > MAX_LINES) {
    throw new ValidationError('V košíku je příliš mnoho položek.');
  }

  const merged = new Map(); // одинаковые книги складываем в одну строку
  for (const item of rawItems) {
    const id = item && String(item.bookId || '');
    const qty = Number(item && item.quantity);
    if (!mongoose.isValidObjectId(id)) throw new ValidationError('Neplatná položka v košíku.');
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new ValidationError(`Množství musí být celé číslo 1–${MAX_QTY}.`);
    }
    merged.set(id, Math.min((merged.get(id) || 0) + qty, MAX_QTY));
  }
  return [...merged].map(([bookId, quantity]) => ({ bookId, quantity }));
}

// Считает корзину по актуальным ценам из базы
async function priceCart(rawItems) {
  const items = normalizeItems(rawItems);
  const books = await Book.find({ _id: { $in: items.map((i) => i.bookId) } });
  const byId = new Map(books.map((b) => [String(b._id), b]));

  const lines = [];
  const missing = [];
  for (const { bookId, quantity } of items) {
    const book = byId.get(bookId);
    if (!book) { missing.push(bookId); continue; }
    lines.push({
      book,
      bookId,
      title: book.title,
      author: book.author,
      slug: book.slug,
      coverColor: book.coverColor,
      price: book.price,
      quantity,
      stock: book.stock,
      subtotal: book.price * quantity,
      inStock: book.stock >= quantity,
    });
  }

  const itemsTotal = lines.reduce((sum, l) => sum + l.subtotal, 0);
  const shippingPrice = itemsTotal >= FREE_SHIPPING_FROM || itemsTotal === 0 ? 0 : SHIPPING_PRICE;

  return { lines, missing, itemsTotal, shippingPrice, totalPrice: itemsTotal + shippingPrice };
}

// Короткий понятный номер заказа: 20261203-4821
function generateOrderNumber() {
  const d = new Date();
  const date = d.toISOString().slice(0, 10).replace(/-/g, '');
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `${date}-${rnd}`;
}

// Создание заказа (данные покупателя уже провалидированы в роуте)
async function createOrder(customer, rawItems) {
  const cart = await priceCart(rawItems);

  if (cart.missing.length) {
    throw new ValidationError('Některé knihy v košíku již nejsou v nabídce. Obnovte prosím košík.');
  }
  const outOfStock = cart.lines.filter((l) => !l.inStock);
  if (outOfStock.length) {
    throw new ValidationError(
      'Nedostatek kusů skladem: ' + outOfStock.map((l) => `${l.title} (skladem ${l.stock})`).join(', ')
    );
  }

  // 1) Атомарно уменьшаем склад и увеличиваем orderCount.
  //    Условие stock >= quantity защищает от продажи того, чего уже нет
  //    (если две покупки пришли одновременно).
  const updated = [];
  for (const line of cart.lines) {
    const res = await Book.updateOne(
      { _id: line.bookId, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity, orderCount: line.quantity } }
    );
    if (res.modifiedCount !== 1) {
      // Откатываем то, что уже успели изменить
      for (const u of updated) {
        await Book.updateOne({ _id: u.bookId }, { $inc: { stock: u.quantity, orderCount: -u.quantity } });
      }
      throw new ValidationError(`Kniha „${line.title}“ byla mezitím vyprodána.`);
    }
    updated.push(line);
  }

  // 2) Сохраняем заказ
  try {
    return await Order.create({
      orderNumber: generateOrderNumber(),
      customer: {
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        phone: customer.phone,
        street: customer.street,
        city: customer.city,
        zip: customer.zip,
        note: customer.note || undefined,
      },
      items: cart.lines.map((l) => ({
        book: l.bookId,
        title: l.title,
        author: l.author,
        price: l.price,
        quantity: l.quantity,
        subtotal: l.subtotal,
      })),
      itemsTotal: cart.itemsTotal,
      shippingPrice: cart.shippingPrice,
      totalPrice: cart.totalPrice,
      gdprConsentAt: new Date(),
    });
  } catch (err) {
    // Если заказ не сохранился — возвращаем склад и счётчики назад
    for (const u of updated) {
      await Book.updateOne({ _id: u.bookId }, { $inc: { stock: u.quantity, orderCount: -u.quantity } });
    }
    throw err;
  }
}

module.exports = {
  priceCart,
  createOrder,
  ValidationError,
  SHIPPING_PRICE,
  FREE_SHIPPING_FROM,
};
