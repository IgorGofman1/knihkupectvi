// Точка входа: Express-сервер, API и раздача статических страниц.
require('dotenv').config();
const path = require('path');
const express = require('express');
const connectDB = require('./config/db');
const booksRouter = require('./routes/books');
const ordersRouter = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

// Общий файл валидации доступен браузеру по адресу /js/validation.js
app.get('/js/validation.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'shared', 'validation.js'));
});

// Статические страницы (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, 'public')));

// API
app.use('/api/books', booksRouter);
app.use('/api', ordersRouter);

// Неизвестный адрес API → JSON 404
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint neexistuje.' }));

// Неизвестная страница → 404.html
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

// Обработка ошибок
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Neplatná data požadavku.' });
  }
  if (err.status === 400) {
    return res.status(400).json({ message: err.message, errors: err.errors });
  }
  console.error(err);
  res.status(500).json({ message: 'Na serveru došlo k chybě. Zkuste to prosím znovu.' });
});

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
    app.listen(PORT, () => console.log(`✔ Server běží na http://localhost:${PORT}`));
  } catch (err) {
    console.error('✖ Server se nepodařilo spustit:', err.message);
    process.exit(1);
  }
}

if (require.main === module) start();

module.exports = app;
