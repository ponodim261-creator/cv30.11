document.addEventListener('DOMContentLoaded', () => {
  const infoEl = document.getElementById('vystupInfo');
  const theadEl = document.getElementById('vystupHead');
  const tbodyEl = document.getElementById('vystupBody');
  const buttons = document.querySelectorAll('#vystupyTlacidla button');
  const deleteReturnedButton = document.getElementById('vymazatVratene');
  const storageKey = 'poslednyVystup';
  const reportNames = new Map(Array.from(buttons, (button) => [button.dataset.typ, button.textContent]));
  let latestRequest = 0;
  let activeReportType = null;

  const clearTable = () => {
    theadEl.replaceChildren();
    tbodyEl.replaceChildren();
  };

  const renderTable = (rows, reportType) => {
    clearTable();
    if (!rows.length) return;

    const columns = Object.keys(rows[0]);
    const headerRow = document.createElement('tr');
    columns.forEach((column) => {
      const cell = document.createElement('th');
      cell.textContent = column;
      headerRow.appendChild(cell);
    });
    if (reportType === 'moje-vypozicky') {
      const actionHeader = document.createElement('th');
      actionHeader.textContent = 'Akcia';
      headerRow.appendChild(actionHeader);
    }
    theadEl.appendChild(headerRow);

    rows.forEach((row) => {
      const tableRow = document.createElement('tr');
      columns.forEach((column) => {
        const cell = document.createElement('td');
        const value = row[column];
        cell.textContent = value === null ? 'NULL' : String(value);
        tableRow.appendChild(cell);
      });

      if (reportType === 'moje-vypozicky') {
        const actionCell = document.createElement('td');
        if (!row.vratena) {
          const returnButton = document.createElement('button');
          returnButton.type = 'button';
          returnButton.className = 'demo-button';
          returnButton.textContent = 'Vrátiť knihu';
          returnButton.addEventListener('click', async () => {
            returnButton.disabled = true;
            try {
              const response = await fetch(`/api/vypozicky/${encodeURIComponent(row.vypozicka_id)}/vratit`, {
                method: 'PATCH',
                credentials: 'same-origin'
              });
              if (!response.ok) throw new Error(await response.text());
              await loadReport(reportType);
            } catch (error) {
              infoEl.textContent = `Knihu sa nepodarilo vrátiť: ${error.message}`;
              returnButton.disabled = false;
            }
          });
          actionCell.appendChild(returnButton);
        } else {
          actionCell.textContent = '—';
        }
        tableRow.appendChild(actionCell);
      }

      tbodyEl.appendChild(tableRow);
    });
  };

  const loadReport = async (type, name = reportNames.get(type)) => {
    const requestId = ++latestRequest;
    activeReportType = type;
    deleteReturnedButton.hidden = type !== 'moje-vypozicky';
    infoEl.textContent = `Načítavam zostavu: ${name}…`;
    clearTable();
    localStorage.setItem(storageKey, JSON.stringify({ typ: type, nazovZostavy: name }));

    try {
      const response = await fetch(`/api/vystupy/${encodeURIComponent(type)}`, {
        credentials: 'same-origin'
      });
      if (!response.ok) {
        const message = await response.text();
        if (response.status === 401) deleteReturnedButton.hidden = true;
        throw new Error(message || `Požiadavka zlyhala (${response.status}).`);
      }
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Server vrátil neplatný formát zostavy.');
      if (requestId !== latestRequest) return;
      renderTable(rows, type);
      infoEl.textContent = `Zostava: ${name} | Počet záznamov: ${rows.length}`;
      return true;
    } catch (error) {
      if (requestId !== latestRequest) return;
      infoEl.textContent = `Zostavu sa nepodarilo načítať: ${error.message}`;
      clearTable();
      return false;
    }
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => loadReport(button.dataset.typ, button.textContent));
  });

  deleteReturnedButton.addEventListener('click', async () => {
    if (!window.confirm('Naozaj chcete vymazať všetky svoje záznamy o vrátených výpožičkách?')) return;
    deleteReturnedButton.disabled = true;
    try {
      const response = await fetch('/api/vypozicky/vratene', {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      if (!response.ok) throw new Error(await response.text());
      const message = await response.text();
      if (await loadReport(activeReportType)) {
        infoEl.textContent = `${message}. Zostava: ${reportNames.get(activeReportType)}`;
      }
    } catch (error) {
      infoEl.textContent = `Vrátené výpožičky sa nepodarilo vymazať: ${error.message}`;
    } finally {
      deleteReturnedButton.disabled = false;
    }
  });

  try {
    const savedReport = JSON.parse(localStorage.getItem(storageKey));
    if (savedReport && reportNames.has(savedReport.typ)) {
      loadReport(savedReport.typ, reportNames.get(savedReport.typ));
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    localStorage.removeItem(storageKey);
  }
});
