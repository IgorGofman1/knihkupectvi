// Подключение к MongoDB через Mongoose.
const mongoose = require('mongoose');

async function connectDB(uri) {
  if (!uri) {
    throw new Error('Chybí MONGODB_URI. Vytvořte soubor .env podle .env.example.');
  }
  await mongoose.connect(uri);
  console.log('✔ Připojeno k MongoDB');
}

module.exports = connectDB;
