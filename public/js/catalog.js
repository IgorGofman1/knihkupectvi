// Каталог: книги загружаются с бэкенда, фильтры хранятся в адресе (?category=&sort=&sale=1)
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.getElementById('catalog-list');
  const form = document.getElementById('filters');
  const catSelect = document.getElementById('filter-category');
  const sortSelect = document.getElementById('filter-sort');
  const saleCheck = document.getElementById('filter-sale');
  bindAddButtons(list);

  const params = new URLSearchParams(location.search);

  try {
    const categories = await API.getCategories();
    catSelect.insertAdjacentHTML('beforeend',
      categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join(''));
  } catch (e) { /* фильтр жанров просто останется пустым */ }

  catSelect.value = params.get('category') || '';
  sortSelect.value = params.get('sort') || 'popular';
  saleCheck.checked = params.get('sale') === '1';

  async function load() {
    const query = { sort: sortSelect.value };
    if (catSelect.value) query.category = catSelect.value;
    if (saleCheck.checked) query.sale = '1';

    // обновляем адрес, чтобы ссылку можно было отправить другому
    history.replaceState(null, '', 'katalog.html?' + new URLSearchParams(query));
    document.getElementById('catalog-title').textContent = saleCheck.checked ? 'Akční nabídka' : 'Katalog knih';

    list.innerHTML = '<div class="state">Načítám knihy…</div>';
    try {
      const books = await API.getBooks(query);
      list.innerHTML = books.length
        ? books.map((b) => bookCardHTML(b)).join('')
        : '<div class="state empty">Žádné knihy neodpovídají zvoleným filtrům.</div>';
    } catch (err) {
      list.innerHTML = `<div class="state error">Knihy se nepodařilo načíst. ${esc(err.message)}</div>`;
    }
  }

  form.addEventListener('change', load);
  form.addEventListener('submit', (e) => e.preventDefault());
  load();
});
