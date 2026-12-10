// Главная страница: блок "Nejoblíbenější knihy" (сортировка по orderCount на сервере)
document.addEventListener('DOMContentLoaded', async () => {
  const list = document.getElementById('popular-list');
  bindAddButtons(list);

  try {
    const books = await API.getBooks({ sort: 'popular', limit: 8 });
    if (!books.length) {
      list.innerHTML = '<div class="state empty">Zatím zde nejsou žádné knihy.</div>';
      return;
    }
    list.innerHTML = books.map((b, i) => bookCardHTML(b, i + 1)).join('');

    // Декоративные обложки в баннере — книги в акции
    const sale = await API.getBooks({ sale: 1, limit: 3 });
    document.getElementById('hero-books').innerHTML = sale.map((b) => coverHTML(b)).join('');
  } catch (err) {
    list.innerHTML = `<div class="state error">Knihy se nepodařilo načíst. ${esc(err.message)}</div>`;
  }
});
