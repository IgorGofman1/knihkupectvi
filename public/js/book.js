// Страница одной книги: kniha.html?slug=hobit-aneb-cesta-tam-a-zase-zpatky
document.addEventListener('DOMContentLoaded', async () => {
  const box = document.getElementById('product');
  const slug = new URLSearchParams(location.search).get('slug');

  if (!slug) {
    box.innerHTML = '<div class="state error">Kniha nebyla zadána. <a href="katalog.html">Zpět do katalogu</a></div>';
    return;
  }

  let book;
  try {
    book = await API.getBook(slug);
  } catch (err) {
    box.innerHTML = `<div class="state error">${err.status === 404 ? 'Tato kniha neexistuje.' : esc(err.message)}
      <br><a href="katalog.html">Zpět do katalogu</a></div>`;
    return;
  }

  document.title = `${book.title} – ${book.author} | Knihkupectví U Lampy`;
  const inStock = book.stock > 0;
  const maxQty = Math.min(book.stock, Cart.MAX_QTY);

  // Таблица параметров: показываем только заполненные поля
  const specs = [
    ['Autor', book.author],
    ['Žánr', book.category],
    ['Rok prvního vydání', book.year],
    ['Nakladatelství', book.publisher],
    ['Počet stran', book.pages],
    ['ISBN', book.isbn],
    ['Jazyk', book.language],
  ].filter(([, v]) => v);

  box.innerHTML = `
    <p class="breadcrumb">
      <a href="index.html">Domů</a> / <a href="katalog.html">Katalog</a> /
      <a href="katalog.html?category=${encodeURIComponent(book.category)}">${esc(book.category)}</a>
    </p>
    <article class="product">
      <div>${coverHTML(book, 'cover-lg')}${book.coverCredit ? `<p class="cover-credit">Zdroj obálky: ${esc(book.coverCredit)}</p>` : ''}</div>
      <div>
        <p class="eyebrow">${esc(book.category)}</p>
        <h1>${esc(book.title)}</h1>
        <p class="meta">${esc(book.author)}${book.year ? ' · ' + esc(book.year) : ''}</p>
        <p class="description">${esc(book.description)}</p>

        <div class="buy-box">
          ${priceHTML(book)}
          <p class="${inStock ? 'stock-ok' : 'stock-no'}">
            ${inStock ? `Skladem (${book.stock} ks)` : 'Momentálně vyprodáno'}
          </p>
          <form class="buy-row" id="buy-form">
            <label class="sr-only" for="qty">Množství</label>
            <input type="number" id="qty" name="qty" value="1" min="1" max="${maxQty || 1}" ${inStock ? '' : 'disabled'}>
            <button class="btn" type="submit" ${inStock ? '' : 'disabled'}>Vložit do košíku</button>
          </form>
        </div>

        <h2>Parametry</h2>
        <table class="specs">
          ${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
        </table>
      </div>
    </article>`;

  document.getElementById('buy-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const qty = parseInt(document.getElementById('qty').value, 10);
    if (!Number.isInteger(qty) || qty < 1 || qty > maxQty) {
      showToast(`Zadejte množství 1–${maxQty}.`);
      return;
    }
    Cart.add(book._id, qty);
    animateAddToCart(e.submitter || e.target.querySelector('button[type="submit"]'));
    showToast(`„${book.title}“ (${qty} ks) přidáno do košíku`);
  });
});
