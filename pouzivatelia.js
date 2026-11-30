document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registraciaForm');
  const status = document.getElementById('sprava');
  const userList = document.getElementById('zoznamPouzivatelov');

  const loadUsers = async () => {
    status.textContent = 'Načítavam používateľov…';
    try {
      const response = await fetch('/api/pouzivatelia');
      if (!response.ok) throw new Error(await response.text());
      const users = await response.json();
      if (!Array.isArray(users)) throw new Error('Server vrátil neplatný zoznam používateľov.');
      userList.replaceChildren();

      users.forEach((user) => {
        const row = document.createElement('tr');
        [user.id, user.meno, user.email].forEach((value) => {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.appendChild(cell);
        });

        const actionCell = document.createElement('td');
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'demo-button danger';
        deleteButton.textContent = 'Vymazať';
        deleteButton.addEventListener('click', async () => {
          deleteButton.disabled = true;
          try {
            const deleteResponse = await fetch(`/api/pouzivatelia/${encodeURIComponent(user.id)}`, {
              method: 'DELETE'
            });
            if (!deleteResponse.ok) throw new Error(await deleteResponse.text());
            status.textContent = 'Používateľ bol vymazaný.';
            await loadUsers();
          } catch (error) {
            deleteButton.disabled = false;
            status.textContent = `Používateľa sa nepodarilo vymazať: ${error.message}`;
          }
        });
        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);
        userList.appendChild(row);
      });

      status.textContent = users.length ? '' : 'Zatiaľ nie sú zaregistrovaní žiadni používatelia.';
      return true;
    } catch (error) {
      status.textContent = `Zoznam používateľov sa nepodarilo načítať: ${error.message}`;
      return false;
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const user = {
      meno: document.getElementById('meno').value.trim(),
      email: document.getElementById('email').value.trim(),
      heslo: document.getElementById('heslo').value
    };

    try {
      const response = await fetch('/api/pouzivatelia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user)
      });
      const message = await response.text();
      if (!response.ok) throw new Error(message || `Požiadavka zlyhala (${response.status}).`);

      form.reset();
      if (await loadUsers()) status.textContent = message;
    } catch (error) {
      status.textContent = `Registrácia zlyhala: ${error.message}`;
    }
  });

  loadUsers();
});
