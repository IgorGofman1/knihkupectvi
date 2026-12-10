// Страница корзины: список товаров, изменение количества, удаление,
// форма доставки с валидацией и отправка заказа на сервер.
document.addEventListener('DOMContentLoaded', () => {
  const cartSection = document.getElementById('cart-section');
  const content = document.getElementById('cart-content');
  const checkout = document.getElementById('checkout-section');
  const form = document.getElementById('checkout-form');
  const formMessage = document.getElementById('form-message');
  const submitBtn = document.getElementById('submit-order');
  const success = document.getElementById('success-section');

  let lastCart = null; // последний ответ сервера

  /* ---------- Vykreslení košíku ---------- */
  async function renderCart() {
    const items = Cart.get();
    if (!items.length) {
      lastCart = null;
      checkout.classList.add('hidden');
      content.innerHTML = `
        <div class="state">
          <p>Váš košík je prázdný.</p>
          <a class="btn" href="katalog.html">Prohlédnout katalog</a>
        </div>`;
      return;
    }

    try {
      lastCart = await API.previewCart(items);
    } catch (err) {
      content.innerHTML = `<div class="state">Košík se nepodařilo načíst. ${esc(err.message)}</div>`;
      return;
    }

    // Книги, которых уже нет в базе, тихо убираем из корзины
    if (lastCart.missing.length) {
      Cart.save(items.filter((i) => !lastCart.missing.includes(i.bookId)));
      showToast('Některé knihy již nejsou v nabídce a byly odebrány.');
      return renderCart();
    }

    const rows = lastCart.lines.map((l) => `
      <tr>
        <td>
          <div class="cart-item">
            ${coverHTML(l)}
            <div>
              <a href="kniha.html?slug=${encodeURIComponent(l.slug)}">${esc(l.title)}</a>
              <div class="muted">${esc(l.author)}</div>
              ${l.inStock ? '' : `<div class="warn">Skladem pouze ${l.stock} ks</div>`}
            </div>
          </div>
        </td>
        <td data-label="Cena">${formatPrice(l.price)}</td>
        <td data-label="Množství">
          <div class="qty">
            <button type="button" data-dec="${esc(l.bookId)}" aria-label="Ubrat kus">−</button>
            <input type="number" min="1" max="99" value="${l.quantity}" data-qty="${esc(l.bookId)}" aria-label="Množství">
            <button type="button" data-inc="${esc(l.bookId)}" aria-label="Přidat kus">+</button>
          </div>
        </td>
        <td data-label="Celkem"><strong>${formatPrice(l.subtotal)}</strong></td>
        <td><button type="button" class="link-btn" data-remove="${esc(l.bookId)}">Odebrat</button></td>
      </tr>`).join('');

    const missingForFree = lastCart.freeShippingFrom - lastCart.itemsTotal;
    const hasStockProblem = lastCart.lines.some((l) => !l.inStock);

    content.innerHTML = `
      <table class="cart-table">
        <thead><tr><th>Kniha</th><th>Cena/ks</th><th>Množství</th><th>Celkem</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <div class="summary-box">
          <div><span>Zboží</span><span>${formatPrice(lastCart.itemsTotal)}</span></div>
          <div><span>Doprava</span><span>${lastCart.shippingPrice ? formatPrice(lastCart.shippingPrice) : 'zdarma'}</span></div>
          ${missingForFree > 0 ? `<p class="muted" style="margin:.25rem 0">Do dopravy zdarma zbývá ${formatPrice(missingForFree)}.</p>` : ''}
          <div class="total"><span>Celkem</span><span>${formatPrice(lastCart.totalPrice)}</span></div>
          ${hasStockProblem ? '<p class="warn">Upravte množství podle skladu.</p>' : ''}
          <button type="button" class="btn" id="order-btn" ${hasStockProblem ? 'disabled' : ''}>Objednat</button>
        </div>
      </div>`;
  }

  /* ---------- Akce v košíku (delegování událostí) ---------- */
  content.addEventListener('click', (e) => {
    const t = e.target;
    const qtyOf = (id) => (Cart.get().find((i) => i.bookId === id) || {}).quantity || 1;

    if (t.dataset.inc) Cart.setQuantity(t.dataset.inc, qtyOf(t.dataset.inc) + 1);
    else if (t.dataset.dec) {
      const q = qtyOf(t.dataset.dec);
      if (q > 1) Cart.setQuantity(t.dataset.dec, q - 1);
    } else if (t.dataset.remove) Cart.remove(t.dataset.remove);
    else if (t.id === 'order-btn') {
      checkout.classList.remove('hidden');
      checkout.scrollIntoView({ behavior: 'smooth' });
      document.getElementById('firstName').focus({ preventScroll: true });
      return;
    } else return;

    renderCart();
  });

  content.addEventListener('change', (e) => {
    if (e.target.dataset.qty) {
      Cart.setQuantity(e.target.dataset.qty, e.target.value);
      renderCart();
    }
  });

  document.getElementById('back-to-cart').addEventListener('click', () => {
    cartSection.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- Validace formuláře (frontend) ---------- */
  function readForm() {
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    data.gdprConsent = form.gdprConsent.checked;
    return data;
  }

  function showErrors(errors) {
    form.querySelectorAll('[data-error-for]').forEach((el) => {
      const name = el.dataset.errorFor;
      el.textContent = errors[name] || '';
      const input = form.elements[name];
      if (input) {
        input.classList.toggle('invalid', Boolean(errors[name]));
        input.setAttribute('aria-invalid', errors[name] ? 'true' : 'false');
      }
    });
  }

  // Проверка поля при уходе из него (только если пользователь уже что-то ввёл)
  form.addEventListener('focusout', (e) => {
    const name = e.target.name;
    if (!name || (!e.target.value && e.target.type !== 'checkbox')) return;
    const { errors } = OrderValidation.validateCustomer(readForm());
    const el = form.querySelector(`[data-error-for="${name}"]`);
    if (el) el.textContent = errors[name] || '';
    e.target.classList.toggle('invalid', Boolean(errors[name]));
  });

  /* ---------- Odeslání objednávky ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formMessage.classList.add('hidden');

    const { valid, errors, values } = OrderValidation.validateCustomer(readForm());
    showErrors(errors);
    if (!valid) {
      const first = form.querySelector('.invalid') || form.gdprConsent;
      first.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Odesílám…';
    try {
      const result = await API.createOrder(values, Cart.get());
      Cart.clear();
      cartSection.classList.add('hidden');
      checkout.classList.add('hidden');
      success.classList.remove('hidden');
      success.innerHTML = `
        <p class="eyebrow success-eyebrow">Objednávka přijata</p>
        <h1>Děkujeme za objednávku!</h1>
        <p>Číslo vaší objednávky je <strong>${esc(result.orderNumber)}</strong>.</p>
        <p>Celková cena: <strong>${formatPrice(result.totalPrice)}</strong> (platba na dobírku).<br>
           Potvrzení zašleme na <strong>${esc(result.email)}</strong>.</p>
        <a class="btn" href="index.html">Zpět na hlavní stránku</a>`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      // Ошибки валидации с бэкенда показываем у соответствующих полей
      if (err.errors) showErrors(err.errors);
      formMessage.textContent = err.message;
      formMessage.classList.remove('hidden');
      renderCart(); // цены/склад могли измениться
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Dokončit objednávku';
    }
  });

  renderCart();
});
