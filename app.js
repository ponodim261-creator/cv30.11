document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('tema');
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.dataset.theme = savedTheme;
  }
  document.body.classList.toggle(
    'dark-mode',
    savedTheme === 'dark' || (savedTheme !== 'light' && prefersDark)
  );

  const initializeTopbarState = () => {
    const themeButton = document.getElementById('temaBtn');
    if (themeButton) {
      const updateThemeButton = () => {
        themeButton.textContent = document.body.classList.contains('dark-mode')
          ? 'Svetlý režim'
          : 'Tmavý režim';
      };
      updateThemeButton();
      themeButton.addEventListener('click', () => {
        const isDark = !document.body.classList.contains('dark-mode');
        document.body.classList.toggle('dark-mode', isDark);
        document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
        localStorage.setItem('tema', isDark ? 'dark' : 'light');
        updateThemeButton();
      });
    }

    const loginStatus = document.getElementById('stavPrihlasenia');
    if (!loginStatus) return;

    const showLoggedOut = () => {
      loginStatus.replaceChildren();
      const loginLink = document.createElement('a');
      loginLink.href = 'prihlasenie.html';
      loginLink.textContent = 'Neprihlásený';
      loginStatus.appendChild(loginLink);
    };

    fetch('/api/me', { credentials: 'same-origin' })
      .then((response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error(`Overenie zlyhalo (${response.status}).`);
        return response.json();
      })
      .then((data) => {
        if (!data || !data.prihlaseny || typeof data.pouzivatel?.meno !== 'string') {
          showLoggedOut();
          return;
        }

        loginStatus.replaceChildren();
        loginStatus.append('Prihlásený: ');
        const name = document.createElement('strong');
        name.textContent = data.pouzivatel.meno;
        loginStatus.appendChild(name);

        const logoutButton = document.createElement('button');
        logoutButton.type = 'button';
        logoutButton.className = 'nav-auth-button';
        logoutButton.textContent = 'Odhlásiť';
        logoutButton.addEventListener('click', async () => {
          logoutButton.disabled = true;
          try {
            const response = await fetch('/api/odhlasenie', {
              method: 'POST',
              credentials: 'same-origin'
            });
            if (!response.ok) throw new Error(`Odhlásenie zlyhalo (${response.status}).`);
            window.location.reload();
          } catch (error) {
            loginStatus.textContent = `Odhlásenie sa nepodarilo: ${error.message}`;
            logoutButton.disabled = false;
          }
        });
        loginStatus.appendChild(logoutButton);
      })
      .catch((error) => {
        console.error('Chyba pri overovaní prihlásenia:', error);
        loginStatus.textContent = 'Stav prihlásenia sa nepodarilo overiť.';
      });
  };

  const topbarContainer = document.getElementById('topbar-container');

  if (topbarContainer) {
    fetch('topbar.html')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Nepodarilo sa načítať navigáciu (${response.status}).`);
        }
        return response.text();
      })
      .then((markup) => {
        topbarContainer.innerHTML = markup;
        const page = document.body.dataset.page;
        const activeLink = topbarContainer.querySelector(`[data-nav="${page}"]`);
        if (activeLink) {
          activeLink.setAttribute('aria-current', 'page');
        }
        initializeTopbarState();
      })
      .catch((error) => {
        console.error('Chyba pri načítaní navigácie:', error);
        topbarContainer.textContent = 'Navigáciu sa nepodarilo načítať. Spustite stránku cez lokálny webový server.';
        topbarContainer.classList.add('load-error');
      });
  } else {
    initializeTopbarState();
  }

  const greetingButton = document.getElementById('greeting-button');
  const nameField = document.getElementById('visitor-name');
  const greetingOutput = document.getElementById('greeting-output');
  if (greetingButton && nameField && greetingOutput) {
    greetingButton.addEventListener('click', () => {
      const name = nameField.value.trim();
      greetingOutput.textContent = name ? `Ahoj, ${name}! Vitaj na mojej stránke.` : 'Najskôr zadaj svoje meno.';
    });
  }

  const dateOutput = document.getElementById('today-output');
  if (dateOutput) {
    dateOutput.textContent = new Intl.DateTimeFormat('sk-SK', { dateStyle: 'long' }).format(new Date());
  }
});
