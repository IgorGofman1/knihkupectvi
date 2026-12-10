# Knihkupectví U Lampy – e-shop s knihami

Školní projekt: webová aplikace typu e-shop s backendem v **Node.js (Express)** a databází **MongoDB**.
Frontend je napsán v čistém HTML, CSS a JavaScriptu bez frameworků.

**GitHub repozitář:** https://github.com/IgorGofman1/knihkupectvi

**Autor:** Dmytro Luhovenko, třída 3.D, SPŠE a VOŠ Pardubice (luhove.dm24@zaci.spse.cz)  
**Školní rok:** 2026/2027

> Jedná se o studentský projekt, nikoli o skutečný obchod.

---

## Funkce (splnění zadání)

| Požadavek | Kde v projektu |
|---|---|
| Domovská stránka s promo bannerem | `public/index.html` – banner s odkazem na akční nabídku (`katalog.html?sale=1`) |
| Sekce „Nejoblíbenější produkty“ | `public/js/home.js` → `GET /api/books?sort=popular` – řazení podle `orderCount` přímo v MongoDB |
| ≥ 5 produktů v databázi | `seed/seed.js` vloží 12 knih (název, autor, cena, popis, žánr, sklad, počet objednávek…) |
| Dynamické načítání nabídky | `public/katalog.html` + `public/js/catalog.js` – filtr podle žánru, akce a řazení |
| Produktová stránka | `public/kniha.html?slug=…` – detail, parametry, tlačítko „Vložit do košíku“ |
| Funkční košík | `public/kosik.html` – přidání, změna množství (+/−/ruční zadání), odebrání; uložen v `localStorage` |
| Formulář po kliknutí na „Objednat“ | `public/kosik.html` – formulář s dodacími údaji |
| Uložení objednávky | `POST /api/orders` → uloží položky, celkovou cenu a zvýší `orderCount` u zakoupených knih (`$inc`) |
| Validace na frontendu i backendu | `shared/validation.js` – stejná pravidla běží v prohlížeči i na serveru |
| Stránka „O nás“ | `public/o-nas.html` – info o projektu, autor, adresa školy, mapa v `<iframe>` |
| GDPR / cookies lišta | `public/js/common.js` – zobrazí se při první návštěvě, volba se uloží |

### Další vlastnosti
- **Ceny počítá vždy server.** Prohlížeč posílá jen ID knihy a množství, takže cenu nelze podvrhnout.
- V objednávce se ukládá **kopie názvu a ceny** v okamžiku nákupu (pozdější změna ceny neovlivní staré objednávky).
- **Sklad:** nelze objednat víc kusů, než je skladem; sklad se při objednávce atomicky sníží.
- Doprava 79 Kč, nad 1 000 Kč zdarma.
- Responzivní design (mobil, tablet, desktop), ochrana proti XSS (escapování výstupu), stránka 404.

---

## Technologie
- **Backend:** Node.js 18+, Express 4, Mongoose 8, dotenv
- **Databáze:** MongoDB (doporučeno MongoDB Atlas – zdarma)
- **Frontend:** HTML5, CSS3, vanilla JavaScript (Fetch API, localStorage)

## Struktura projektu
```
knihkupectvi/
├── server.js               # Express server – API + statické stránky
├── config/db.js            # připojení k MongoDB
├── models/
│   ├── Book.js             # model knihy
│   └── Order.js            # model objednávky
├── routes/
│   ├── books.js            # GET /api/books, /api/books/categories, /api/books/:slug
│   └── orders.js           # POST /api/cart/preview, POST /api/orders
├── services/orderService.js# výpočet košíku, vytvoření objednávky, sklad
├── shared/validation.js    # validace formuláře (frontend i backend)
├── seed/seed.js            # naplnění databáze knihami
└── public/                 # frontend
    ├── index.html, katalog.html, kniha.html, kosik.html, o-nas.html, 404.html
    ├── css/style.css
    └── js/ common.js, home.js, catalog.js, book.js, cart-page.js
```

---

## Spuštění

### 1. Databáze (MongoDB Atlas)
1. Zaregistrujte se na https://www.mongodb.com/cloud/atlas a vytvořte bezplatný cluster (M0).
2. *Database Access* → vytvořte uživatele s heslem.
3. *Network Access* → přidejte svou IP adresu (pro testování lze `0.0.0.0/0`).
4. *Connect → Drivers* → zkopírujte připojovací řetězec.

*(Alternativně lze použít lokálně nainstalovanou MongoDB: `mongodb://127.0.0.1:27017/knihkupectvi`.)*

### 2. Projekt
```bash
npm install
cp .env.example .env      # na Windows: copy .env.example .env
# do .env vložte svůj MONGODB_URI
npm run seed              # vloží knihy do databáze
npm start                 # nebo: npm run dev (automatický restart při změně)
```
Otevřete http://localhost:3000

---

## API

| Metoda | Adresa | Popis |
|---|---|---|
| GET | `/api/books?sort=popular&category=Fantasy&sale=1&limit=8` | seznam knih (`sort`: `popular`, `price-asc`, `price-desc`, `title`, `newest`) |
| GET | `/api/books/categories` | seznam žánrů |
| GET | `/api/books/:slug` | detail knihy |
| POST | `/api/cart/preview` | `{ items: [{ bookId, quantity }] }` → přepočet košíku podle cen v DB |
| POST | `/api/orders` | `{ customer: {...}, items: [...] }` → vytvoří objednávku |

## Pravidla validace
| Pole | Pravidlo |
|---|---|
| Jméno, Příjmení | povinné, 2–50 znaků, jen písmena (vč. diakritiky), mezera, pomlčka |
| E-mail | povinný, formát `neco@domena.tld`, max. 100 znaků |
| Telefon | povinný, 9 číslic, volitelně s předvolbou +420 / +421 (mezery se ignorují) |
| Ulice | povinná, 3–100 znaků, musí obsahovat číslo popisné |
| Město | povinné, 2–60 znaků |
| PSČ | povinné, 5 číslic (mezera se ignoruje) |
| Poznámka | nepovinná, max. 500 znaků |
| Souhlas GDPR | povinný |

Při chybě vrací backend `400` s objektem `errors`, frontend chyby zobrazí u jednotlivých polí.

---

## Využití AI
<!-- TODO: upravte podle skutečnosti – popište poctivě, co jste dělali vy a co AI. -->

Při vývoji byl použit asistent **Claude (Anthropic)**:

- **Návrh architektury** – rozdělení na API (Express) a statický frontend, návrh modelů `Book` a `Order`.
- **Generování kódu** – AI vytvořila základ backendu, frontendových stránek, CSS a validace.
- **Vysvětlení** – AI vysvětlila např. proč počítat cenu na serveru, jak funguje `$inc` v MongoDB nebo sdílená validace.
- **Vlastní práce autora:** *(doplňte – např. úpravy designu, doplnění obsahu, testování, nasazení, opravy chyb…)*

Veškerý vygenerovaný kód byl autorem prostudován, otestován a upraven.

---

## Design

Vzhled „literární revue“: papírové teplé tóny, bordó jako hlavní barva, okr jako akcent.
Písma **Fraunces** (nadpisy) a **Instrument Sans** (text) z Google Fonts. Světlý i tmavý režim
(přepínač v hlavičce, volba se pamatuje), mobilní menu, animace při najetí na knihu, při scrollu
a při vložení do košíku. Animace se vypnou, pokud má uživatel v systému zapnuté „omezit pohyb“.

**Obálky knih** jsou skutečné obálky vydání z katalogu [Open Library](https://openlibrary.org)
(Covers API, `covers.openlibrary.org`). Pro řadu titulů tam české vydání s obálkou není, proto jsou
některé obálky z anglických, německých či polských vydání; zdroj je uveden pod obálkou na stránce knihy
(pole `coverCredit`). V reálném obchodě se obálky berou od distributora/nakladatele – stačí změnit `coverUrl`.
Když se obálka nenačte, zobrazí se náhradní obálka vygenerovaná v CSS (`coverHTML` v `public/js/common.js`).

**Ikony:** web záměrně nepoužívá žádné ikony ani emoji. Žánry ukazují skutečné obálky knih z databáze, výhody jsou očíslované a ovládací prvky v hlavičce jsou popsané slovy.

### Obrázky (k nahrazení)
Všechny fotky jsou ze služby [Unsplash](https://unsplash.com) (Unsplash License, zdarma).
V kódu jsou označené komentářem `OBRÁZEK`.

| Kde | Soubor | Foto |
|---|---|---|
| Hlavní banner | `public/index.html` | KaLisa Veer |
| Pás s citátem | `public/index.html` | Sixteen Miles Out |
| O nás | `public/o-nas.html` | Christopher Stites |
| Stránka 404 | `public/404.html` | Abhishek Tewari |
| Obálky knih | `seed/seed.js` (pole `coverUrl`) | Open Library, vydání uvedeno v `coverCredit` |

Vlastní fotku stačí dát do `public/img/` a v atributu `src` přepsat adresu (např. `img/banner.jpg`).
Když se obrázek nenačte, zobrazí se místo něj barevné pozadí.

---

## Možná rozšíření (plán do budoucna)
- administrace knih a objednávek (přihlášení správce)
- platební brána (Comgate / GoPay / Stripe) a dopravci (Zásilkovna, PPL)
- potvrzovací e-maily, uživatelské účty, vyhledávání
- skutečné obálky knih (pole `coverUrl`), ISBN a nakladatelství
- obchodní podmínky, rate-limiting, transakce MongoDB
