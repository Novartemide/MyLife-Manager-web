document.addEventListener('DOMContentLoaded', async () => {
  const utenteId = await verificaLogin();
  if (!utenteId) return;
  const dataPreimpostata = localStorage.getItem('dataSelezionataCalendario');
  inizializzaForm(utenteId, dataPreimpostata);
});

//funzione principale
function inizializzaForm(utenteId, dataDefault) {
  const tipoSelect = document.getElementById('tipo');
  const formAggiungi = document.getElementById('formAggiungi');
  if (tipoSelect) {
    tipoSelect.addEventListener('change', () => aggiornaCampi(tipoSelect.value, dataDefault));
    aggiornaCampi(tipoSelect.value, dataDefault);
  }
  if (formAggiungi) {
    formAggiungi.addEventListener('submit', (e) => gestisciSubmit(e, formAggiungi, utenteId));
  }
  window.addEventListener('beforeunload', () => {// pulisce la data selezionata nel calendario quando si lascia la pagina
    localStorage.removeItem('dataSelezionataCalendario');
  });
}


// Genera l'HTML dinamico in base al tipo
function aggiornaCampi(tipo, dataDefault) {
  const container = document.getElementById('campiSpecifici');
  if (!container) return;
  let html = '';

  if (tipo === 'spesa' || tipo === 'entrata') {
    html = `
      <label>Importo: <input type="number" class="inputM" name="importo" step="0.01" required></label>
      <label>Categoria: <input type="text" class="inputM" name="categoria" required></label>
      <label>Data e ora: <input type="datetime-local" class="inputM" name="data_scadenza" required></label>
      <label>Ricorrenza:     
        <select name="ricorrente" class="inputM">
          <option value="no">Nessuna</option>
          <option value="giornaliero">Ogni giorno</option>
          <option value="settimanale">Ogni settimana</option>
          <option value="mensile">Ogni mese</option>
          <option value="annuale">Ogni anno</option>
        </select>
      </label>
      <label>Descrizione: <textarea name="descrizione" class="textarea2" rows="2"></textarea></label>
    `;
  } else if (tipo === 'task') {
    html = `
      <label>Titolo: <input type="text" class="inputM" name="titolo" required></label>
      <label>Descrizione: <textarea name="descrizione" class="textarea2" rows="2"></textarea></label>
      <label>Data Scadenza: <input type="datetime-local" class="inputM" name="data_scadenza" required></label>
      <label>Priorità: 
        <select name="priorita" class="inputM">
          <option value="bassa">Bassa</option>
          <option value="media" selected>Media</option>
          <option value="alta">Alta</option>
        </select>
      </label>
      <label>Ricorrenza: 
        <select name="ricorrente" class="inputM">
          <option value="no">Nessuna</option>
          <option value="giornaliero">Ogni giorno</option>
          <option value="settimanale">Ogni settimana</option>
          <option value="mensile">Ogni mese</option>
          <option value="annuale">Ogni anno</option>
        </select>
      </label>
    `;
  }
  container.innerHTML = html;
  const dataInput = container.querySelector('input[name="data_scadenza"]');
  if (dataInput) {
    //usa la data del calendario se c'è, altrimenti data e ora attuali
    dataInput.value = dataDefault || getOraLocaleString();
  }
}

//gestisce l'invio dei dati al server
async function gestisciSubmit(e, form, utenteId) {
  e.preventDefault();
  const formData = new FormData(form);// crea un oggetto FormData dai campi del form ma non è un oggetto normale
  const body = Object.fromEntries(formData);// converte FormData in un oggetto JS normale
  body.utente_id = utenteId;
  const isSpesa = body.tipo === 'spesa' || body.tipo === 'entrata';
  const endpoint = isSpesa ? '/api/spese' : '/api/task';
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const result = await res.json();
    if (res.ok) {
      alert('Elemento aggiunto con successo!');
      localStorage.removeItem('dataSelezionataCalendario');
      form.reset();// resetta il form
      const tipoSelect = document.getElementById('tipo');
      aggiornaCampi(tipoSelect.value, null); 
    } else {
      alert(result.message || "Errore durante l'aggiunta");
    }
  } catch (error) {
    console.error("Errore nell'aggiunta:", error);
    alert("Errore di connessione durante l'aggiunta");
  }
}

// Formatta la data attuale per l'input datetime-local
function getOraLocaleString() {
  const ora = new Date();
  const yyyy = ora.getFullYear();
  const MM = String(ora.getMonth() + 1).padStart(2, '0');
  const dd = String(ora.getDate()).padStart(2, '0');
  const hh = String(ora.getHours()).padStart(2, '0');
  const mm = String(ora.getMinutes()).padStart(2, '0');
  return `${yyyy}-${MM}-${dd}T${hh}:${mm}`;
}