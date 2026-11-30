document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('book-form');
  const bookList = document.getElementById('book-list');
  const status = document.getElementById('book-status');
  const searchInput = document.getElementById('hladatInput');
  const sortSelect = document.getElementById('zoraditSelect');
  const dirSelect = document.getElementById('smerSelect');
  const resetFilterBtn = document.getElementById('resetFilterBtn');
  const userStatus = document.getElementById('user-status');
  const filterStorageKey = 'poslednyFilter';

  const allowedSortValues = Array.from(sortSelect.options, (option) => option.value);
  try {
    const savedFilter = JSON.parse(localStorage.getItem(filterStorageKey));
    if (savedFilter && typeof savedFilter === 'object') {
      if (typeof savedFilter.hladat === 'string') searchInput.value = savedFilter.hladat;
      if (allowedSortValues.includes(savedFilter.zoradit)) sortSelect.value = savedFilter.zoradit;
      if (savedFilter.smer === 'ASC' || savedFilter.smer === 'DESC') dirSelect.value = savedFilter.smer;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    localStorage.removeItem(filterStorageKey);
  }

  const saveFilter = () => {
    localStorage.setItem(filterStorageKey, JSON.stringify({
      hladat: searchInput.value,
      zoradit: sortSelect.value,
      smer: dirSelect.value
    }));
  };

  const apiUrl = (id, action) => {
    if (id === undefined) return '/api/knihi';
    const url = `/api/knihi/${encodeURIComponent(id)}`;
    if (action === 'restore') return `${url}/obnovit`;
    if (action === 'price') return `${url}/cena`;
    return url;
  };

  const showError = async (response) => {
    const detail = await response.text();
    let message = detail;
    try {
      const payload = JSON.parse(detail);
      if (typeof payload.error === 'string') message = payload.error;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    throw new Error(message || `Požiadavka zlyhala (${response.status}).`);
  };

  const sendJson = async (url, method, body) => {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) await showError(response);
  };

  const makeButton = (text, onClick) => {
    const button = document.createElement('button');
    button.className = 'demo-button';
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
  };

  // Okno s nastaveniami knihy
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'border:none;border-radius:16px;padding:24px;max-width:420px;width:90%;box-shadow:0 10px 40px rgba(0,0,0,.25)';
  dialog.innerHTML = `
    <form method="dialog" class="demo-form" id="settings-form">
      <h2>Nastavenia knihy</h2>
      <div class="field-group"><label for="set-title">Názov</label><input id="set-title" type="text" required></div>
      <div class="field-group"><label for="set-author">Autor</label><input id="set-author" type="text" required></div>
      <div class="field-group"><label for="set-price">Cena (€)</label><input id="set-price" type="number" min="0" step="0.01" required></div>
      <p class="demo-output" id="settings-status" role="status"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="submit" id="set-save">Uložiť</button>
        <button type="button" class="demo-button" id="set-delete">Odstrániť zo zoznamu</button>
        <button type="button" class="demo-button" id="set-cancel">Zavrieť</button>
      </div>
    </form>`;
  document.body.appendChild(dialog);

  const settingsForm = dialog.querySelector('#settings-form');
  const titleInput = dialog.querySelector('#set-title');
  const authorInput = dialog.querySelector('#set-author');
  const priceInput = dialog.querySelector('#set-price');
  const settingsStatus = dialog.querySelector('#settings-status');
  let currentBook = null;

  const openSettings = (book) => {
    currentBook = book;
    titleInput.value = book.nazov;
    authorInput.value = book.autor;
    priceInput.value = book.cena;
    settingsStatus.textContent = '';
    dialog.showModal();
  };

  dialog.querySelector('#set-cancel').addEventListener('click', () => dialog.close());

  settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const nazov = titleInput.value.trim();
    const autor = authorInput.value.trim();
    const cena = Number(priceInput.value);
    if (!nazov || !autor || !Number.isFinite(cena) || cena < 0) {
      settingsStatus.textContent = 'Skontroluj názov, autora a cenu.';
      return;
    }
    try {
      await sendJson(apiUrl(currentBook.id), 'PUT', {
        nazov,
        autor,
        rok: Number(currentBook.rok),
        cena
      });
      dialog.close();
      await loadBooks();
      status.textContent = 'Zmeny boli uložené.';
    } catch (error) {
      settingsStatus.textContent = `Nepodarilo sa uložiť: ${error.message}`;
    }
  });

  dialog.querySelector('#set-delete').addEventListener('click', async () => {
    try {
      await sendJson(apiUrl(currentBook.id), 'DELETE');
      dialog.close();
      await loadBooks();
    } catch (error) {
      settingsStatus.textContent = `Nepodarilo sa odstrániť: ${error.message}`;
    }
  });

  let latestLoad = 0;
  const loadBooks = async () => {
    const loadId = ++latestLoad;
    const params = new URLSearchParams({
      hladat: searchInput.value,
      zoradit: sortSelect.value,
      smer: dirSelect.value
    });
    status.textContent = 'Načítavam knihy…';
    try {
      const response = await fetch(`/api/knihy?${params.toString()}`);
      if (!response.ok) await showError(response);
      const books = await response.json();
      if (loadId !== latestLoad) return;
      bookList.replaceChildren();

      books.forEach((book) => {
        const row = document.createElement('tr');
        [book.nazov, book.autor, book.rok, book.kategoria, book.cena, book.pocet_kusov].forEach((value, index) => {
          const cell = document.createElement('td');
          cell.textContent = value ?? '';
          if (index === 4) cell.className = 'price';
          row.appendChild(cell);
        });

        const actionCell = document.createElement('td');

        if (book.vymazana) {
          row.style.opacity = '0.5';
          row.style.textDecoration = 'line-through';
          const restoreButton = makeButton('Vrátiť späť', async () => {
            try {
              await sendJson(apiUrl(book.id, 'restore'), 'PATCH');
              await loadBooks();
            } catch (error) {
              status.textContent = `Knihu sa nepodarilo vrátiť: ${error.message}`;
            }
          });
          restoreButton.style.textDecoration = 'none';
          actionCell.appendChild(restoreButton);
        } else {
          actionCell.appendChild(makeButton('⚙ Nastavenia', () => openSettings(book)));
          const borrowButton = makeButton('Požičať', async () => {
            borrowButton.disabled = true;
            try {
              const response = await fetch('/api/vypozicky', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kniha_id: book.id })
              });
              const message = await response.text();
              if (!response.ok) throw new Error(message || `Požiadavka zlyhala (${response.status}).`);
              status.textContent = message;
              await loadBooks();
            } catch (error) {
              status.textContent = `Knihu sa nepodarilo požičať: ${error.message}`;
              borrowButton.disabled = false;
            }
          });
          borrowButton.disabled = Number(book.pocet_kusov) < 1;
          actionCell.appendChild(borrowButton);
        }

        row.appendChild(actionCell);
        bookList.appendChild(row);
      });

      if (books.length) {
        status.textContent = '';
      } else if (searchInput.value.trim()) {
        status.textContent = 'Žiadna kniha nezodpovedá hľadanému výrazu.';
      } else {
        status.textContent = 'V knižnici zatiaľ nie sú žiadne knihy.';
      }
    } catch (error) {
      if (loadId === latestLoad) {
        status.textContent = `Knihy sa nepodarilo načítať: ${error.message}`;
      }
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const book = {
      nazov: formData.get('nazov').trim(),
      autor: formData.get('autor').trim(),
      rok: Number(formData.get('rok')),
      cena: Number(document.getElementById('cena').value)
    };

    try {
      await sendJson(apiUrl(), 'POST', book);
      form.reset();
      await loadBooks();
      status.textContent = 'Kniha bola pridaná.';
    } catch (error) {
      status.textContent = `Knihu sa nepodarilo pridať: ${error.message}`;
    }
  });

  const reloadWithSavedFilter = () => {
    saveFilter();
    loadBooks();
  };

  searchInput.addEventListener('input', reloadWithSavedFilter);
  sortSelect.addEventListener('change', reloadWithSavedFilter);
  dirSelect.addEventListener('change', reloadWithSavedFilter);
  resetFilterBtn.addEventListener('click', () => {
    searchInput.value = '';
    sortSelect.value = 'id';
    dirSelect.value = 'ASC';
    reloadWithSavedFilter();
  });

  const showUserStatus = async () => {
    try {
      const response = await fetch('/api/me', { credentials: 'same-origin' });
      userStatus.replaceChildren();
      if (response.status === 401) {
        const loginLink = document.createElement('a');
        loginLink.href = 'prihlasenie.html';
        loginLink.textContent = 'Prihlásiť sa';
        userStatus.append('Nie ste prihlásený. ', loginLink);
        return;
      }
      if (!response.ok) throw new Error(`Požiadavka zlyhala (${response.status}).`);
      const data = await response.json();
      if (data.prihlaseny && typeof data.pouzivatel?.meno === 'string') {
        userStatus.textContent = `Prihlásený používateľ: ${data.pouzivatel.meno}`;
      }
    } catch (error) {
      userStatus.textContent = `Stav prihlásenia sa nepodarilo načítať: ${error.message}`;
    }
  };

  showUserStatus();
  loadBooks();
});
