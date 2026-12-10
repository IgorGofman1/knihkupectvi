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

    // Žánry: do každé dlaždice vložíme obálky knih daného žánru (skutečná data z DB)
    fillGenreCovers();

    // Декоративные обложки в баннере — книги в акции
    const sale = await API.getBooks({ sale: 1, limit: 3 });
    document.getElementById('hero-books').innerHTML = sale.map((b) => coverHTML(b)).join('');
  } catch (err) {
    list.innerHTML = `<div class="state error">Knihy se nepodařilo načíst. ${esc(err.message)}</div>`;
  }
});

// Обложки книг в плитках жанров
async function fillGenreCovers() {
  try {
    const all = await API.getBooks({ sort: 'popular', limit: 100 });
    document.querySelectorAll('#genre-list .genre').forEach((tile) => {
      const cat = new URL(tile.href).searchParams.get('category');
      const books = all.filter((b) => b.category === cat);
      const box = tile.querySelector('.genre-covers');
      if (!box) return;
      box.innerHTML = books.slice(0, 3).map((b) => coverHTML(b)).join('');
      if (!books.length) tile.classList.add('genre--empty');
    });
  } catch (e) { /* bez obálek dlaždice fungují dál */ }
}
