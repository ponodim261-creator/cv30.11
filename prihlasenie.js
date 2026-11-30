document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('prihlasenieForm');
  const result = document.getElementById('vysledok');
  const sessionUserKey = 'prihlasenyPouzivatel';

  const saveUserDisplay = (user) => {
    sessionStorage.setItem(sessionUserKey, JSON.stringify({
      meno: user.meno,
      email: user.email
    }));
  };

  const showMessage = (message) => {
    result.replaceChildren();
    const text = document.createElement('p');
    text.textContent = message;
    result.appendChild(text);
  };

  const showUser = (user) => {
    result.replaceChildren();
    const info = document.createElement('p');
    info.className = 'demo-output';
    info.textContent = `Prihlásený používateľ: ${user.meno} (${user.email})`;

    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.className = 'demo-button';
    logoutButton.textContent = 'Odhlásiť sa';
    logoutButton.addEventListener('click', async () => {
      logoutButton.disabled = true;
      try {
        const response = await fetch('/api/odhlasenie', {
          method: 'POST',
          credentials: 'same-origin'
        });
        if (!response.ok) throw new Error(await response.text());
        sessionStorage.removeItem(sessionUserKey);
        window.location.reload();
      } catch (error) {
        showMessage(`Odhlásenie sa nepodarilo: ${error.message}`);
        logoutButton.disabled = false;
      }
    });

    result.append(info, logoutButton);
  };

  const loadLoginState = async () => {
    try {
      const response = await fetch('/api/me', { credentials: 'same-origin' });
      if (response.status === 401) {
        sessionStorage.removeItem(sessionUserKey);
        form.hidden = false;
        showMessage('Nie ste prihlásený.');
        return;
      }
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      if (!data.prihlaseny || !data.pouzivatel) {
        sessionStorage.removeItem(sessionUserKey);
        form.hidden = false;
        showMessage('Nie ste prihlásený.');
        return;
      }
      saveUserDisplay(data.pouzivatel);
      form.hidden = true;
      showUser(data.pouzivatel);
    } catch (error) {
      sessionStorage.removeItem(sessionUserKey);
      showMessage(`Stav prihlásenia sa nepodarilo načítať: ${error.message}`);
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const credentials = {
      email: document.getElementById('email').value.trim(),
      heslo: document.getElementById('heslo').value
    };

    try {
      const response = await fetch('/api/prihlasenie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(credentials)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.sprava || `Prihlásenie zlyhalo (${response.status}).`);

      form.reset();
      await loadLoginState();
    } catch (error) {
      showMessage(`Prihlásenie sa nepodarilo: ${error.message}`);
    }
  });

  loadLoginState();
});
