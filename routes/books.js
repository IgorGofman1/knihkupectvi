// API для книг
//   GET /api/books                 — список (параметры: sort, category, sale, limit)
//   GET /api/books/categories      — список жанров
//   GET /api/books/:slug           — одна книга
const express = require('express');
const Book = require('../models/Book');

const router = express.Router();

const SORTS = {
  popular: { orderCount: -1, title: 1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  title: { title: 1 },
  newest: { createdAt: -1 },
};

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (typeof req.query.category === 'string' && req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.sale === '1') {
      // книга в акции = oldPrice больше price
      filter.$expr = { $gt: ['$oldPrice', '$price'] };
    }

    const sort = SORTS[req.query.sort] || SORTS.popular;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 100);

    const books = await Book.find(filter).sort(sort).limit(limit);
    res.json(books);
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Book.distinct('category');
    res.json(categories.sort((a, b) => a.localeCompare(b, 'cs')));
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const book = await Book.findOne({ slug: String(req.params.slug).toLowerCase() });
    if (!book) return res.status(404).json({ message: 'Kniha nebyla nalezena.' });
    res.json(book);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
