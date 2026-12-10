// Модель книги. Полей больше, чем требует задание (ISBN, склад и т.д.),
// чтобы потом без переделок превратить проект в настоящий магазин.
const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true }, // для адреса: kniha.html?slug=hobit
    author: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    year: { type: Number },                 // год первого издания
    isbn: { type: String, trim: true },     // заполнить для реальных изданий
    publisher: { type: String, trim: true },
    pages: { type: Number },
    language: { type: String, default: 'čeština' },

    price: { type: Number, required: true, min: 0 },   // цена в Kč
    oldPrice: { type: Number, min: 0 },                // если есть — книга в акции
    stock: { type: Number, default: 0, min: 0 },       // сколько штук на складе

    orderCount: { type: Number, default: 0, min: 0 },  // сколько раз заказана → "Nejoblíbenější"

    coverUrl: { type: String },                        // картинка обложки
    coverCredit: { type: String },                     // автор фото (например "Jan Novák / Unsplash")
    coverColor: { type: String, default: '#5b3a29' },  // цвет сгенерированной обложки
  },
  { timestamps: true }
);

// Индекс для быстрой сортировки по популярности
bookSchema.index({ orderCount: -1 });

// Книга в акции, если старая цена выше текущей
bookSchema.virtual('onSale').get(function () {
  return Boolean(this.oldPrice && this.oldPrice > this.price);
});

bookSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Book', bookSchema);
