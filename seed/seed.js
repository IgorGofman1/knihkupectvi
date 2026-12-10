// Заполняет базу стартовыми книгами: npm run seed
// ВНИМАНИЕ: удаляет все существующие книги (заказы не трогает).
// orderCount задан заранее, чтобы блок "Nejoblíbenější" сразу что-то показывал.
// Обложки: настоящие обложки изданий из каталога Open Library (covers.openlibrary.org).
// Чешские издания там есть не для всех книг, поэтому часть обложек — английские и др. издания.
// Для настоящего магазина замените coverUrl на обложки от дистрибьютора/издательства.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Book = require('../models/Book');

// "Válka s mloky" → "valka-s-mloky"
function slugify(text) {
  return text
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const books = [
  {
    title: 'Válka s mloky',
    coverUrl: 'https://covers.openlibrary.org/b/id/6574419-L.jpg', coverCredit: 'Open Library – Bantam Books, 1959', author: 'Karel Čapek', category: 'Sci-fi', year: 1936,
    price: 299, oldPrice: 349, stock: 25, orderCount: 41, coverColor: '#2f5d50',
    description: 'Kapitán van Toch objeví na ostrově u Sumatry inteligentní mloky a začne s nimi obchodovat. Z nevinného byznysu se postupně stává celosvětová krize. Satirický román o lidské chamtivosti, který je dnes stejně aktuální jako v době vzniku.',
  },
  {
    title: 'R.U.R.',
    coverUrl: 'https://covers.openlibrary.org/b/id/10042438-L.jpg', coverCredit: 'Open Library – Aventinum, Praha 1920 – první vydání', author: 'Karel Čapek', category: 'Drama', year: 1920,
    price: 199, stock: 18, orderCount: 17, coverColor: '#7a2e2e',
    description: 'Divadelní hra o továrně, která vyrábí umělé dělníky – roboty. Právě v ní se slovo „robot“ objevilo poprvé. Příběh o tom, co se stane, když lidé přenechají veškerou práci strojům.',
  },
  {
    title: 'Osudy dobrého vojáka Švejka za světové války',
    coverUrl: 'https://covers.openlibrary.org/b/id/14971284-L.jpg', coverCredit: 'Open Library – Penguin Books, 1958', author: 'Jaroslav Hašek', category: 'Beletrie', year: 1923,
    price: 449, stock: 12, orderCount: 33, coverColor: '#6b5b2e',
    description: 'Dobrácký Josef Švejk se ocitá uprostřed první světové války a svou zdánlivou prostoduchostí odhaluje absurditu armády i úřadů. Jedna z nejpřekládanějších českých knih.',
  },
  {
    title: 'Babička',
    coverUrl: 'https://covers.openlibrary.org/b/id/9389887-L.jpg', coverCredit: 'Open Library – Československý spisovatel', author: 'Božena Němcová', category: 'Beletrie', year: 1855,
    price: 249, stock: 20, orderCount: 22, coverColor: '#8a6d3b',
    description: 'Obrazy venkovského života v údolí Starého bělidla, vyprávěné očima vnoučat. Klasika české literatury o moudrosti, laskavosti a koloběhu roku.',
  },
  {
    title: 'Proměna',
    coverUrl: 'https://covers.openlibrary.org/b/id/9753698-L.jpg', coverCredit: 'Open Library – Bantam Classics, 1972', author: 'Franz Kafka', category: 'Beletrie', year: 1915,
    price: 179, stock: 30, orderCount: 19, coverColor: '#3d3d4f',
    description: 'Obchodní cestující Řehoř Samsa se jednoho rána probudí proměněný v obrovský hmyz. Krátká novela pražského autora o odcizení a rodinných vztazích.',
  },
  {
    title: '1984',
    coverUrl: 'https://covers.openlibrary.org/b/id/15256033-L.jpg', coverCredit: 'Open Library – Penguin Books, 1954', author: 'George Orwell', category: 'Sci-fi', year: 1949,
    price: 329, oldPrice: 389, stock: 22, orderCount: 47, coverColor: '#1f2a36',
    description: 'Winston Smith žije ve státě, kde Velký bratr sleduje každý krok a pravda se přepisuje podle potřeby strany. Antiutopie, která dala světu pojmy jako newspeak či myšlenkový zločin.',
  },
  {
    title: 'Hobit aneb Cesta tam a zase zpátky',
    coverUrl: 'https://covers.openlibrary.org/b/id/9261035-L.jpg', coverCredit: 'Open Library – George Allen & Unwin, 1937 – první vydání', author: 'J. R. R. Tolkien', category: 'Fantasy', year: 1937,
    price: 399, stock: 15, orderCount: 52, coverColor: '#3f5a2b',
    description: 'Pohodlný hobit Bilbo Pytlík se nechá přemluvit čarodějem Gandalfem a třinácti trpaslíky k výpravě za drakem Šmakem. Dobrodružství, které otevírá cestu do celé Středozemě.',
  },
  {
    title: 'Vražda v Orient expresu',
    coverUrl: 'https://covers.openlibrary.org/b/id/15274985-L.jpg', coverCredit: 'Open Library – HarperCollins, 1994', author: 'Agatha Christie', category: 'Detektivky', year: 1934,
    price: 279, stock: 16, orderCount: 28, coverColor: '#5a2a3c',
    description: 'Vlak uvízne ve sněhu a jeden z cestujících je ráno nalezen mrtvý. Hercule Poirot má na vyřešení případu jen pár dní – a podezřelý je každý ve vagonu.',
  },
  {
    title: 'Pes baskervillský',
    coverUrl: 'https://covers.openlibrary.org/b/id/13422866-L.jpg', coverCredit: 'Open Library – John Murray, 1959', author: 'Arthur Conan Doyle', category: 'Detektivky', year: 1902,
    price: 229, oldPrice: 269, stock: 14, orderCount: 14, coverColor: '#33402f',
    description: 'Na rodu Baskervillů údajně leží kletba v podobě obrovského psa z blat. Sherlock Holmes a doktor Watson zjišťují, co se skrývá za legendou.',
  },
  {
    title: 'Malý princ',
    coverUrl: 'https://covers.openlibrary.org/b/id/15171674-L.jpg', coverCredit: 'Open Library – Karl Rauch Verlag, 1998', author: 'Antoine de Saint-Exupéry', category: 'Pro děti', year: 1943,
    price: 199, stock: 40, orderCount: 38, coverColor: '#2c4a7a',
    description: 'Pilot ztroskotá na poušti a potká malého prince z cizí planety. Poetický příběh o přátelství a o tom, co je pro život opravdu důležité – pro děti i dospělé.',
  },
  {
    title: 'Staré řecké báje a pověsti',
    coverUrl: 'https://covers.openlibrary.org/b/id/12290907-L.jpg', coverCredit: 'Open Library – Gründ, 1971 (francouzský překlad)', author: 'Eduard Petiška', category: 'Pro děti', year: 1958,
    price: 349, stock: 10, orderCount: 11, coverColor: '#9a5b1f',
    description: 'Prométheus, Héraklés, Odysseus i trójská válka v podání, které čtou české děti už několik generací. Ideální první setkání s antickou mytologií.',
  },
  {
    title: 'Stručná historie času',
    coverUrl: 'https://covers.openlibrary.org/b/id/10579016-L.jpg', coverCredit: 'Open Library – Zysk i S-ka (polský překlad)', author: 'Stephen Hawking', category: 'Naučné', year: 1988,
    price: 379, stock: 9, orderCount: 9, coverColor: '#1d3b4a',
    description: 'Jak vznikl vesmír, co je černá díra a proč čas plyne jen jedním směrem? Slavný fyzik vysvětluje složité otázky srozumitelně i bez vzorců.',
  },
];

async function seed() {
  await connectDB(process.env.MONGODB_URI);
  await Book.deleteMany({});
  const docs = books.map((b) => ({ ...b, slug: slugify(b.title) }));
  await Book.insertMany(docs);
  console.log(`Vloženo ${docs.length} knih.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed selhal:', err.message);
  process.exit(1);
});
