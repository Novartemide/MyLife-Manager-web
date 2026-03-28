document.addEventListener('DOMContentLoaded', async () => {
  const utenteId = await verificaLogin();
  if (!utenteId) return;
  await caricaTask();
  setupGestioneTask();
  setupGestioneFormModifica();
});

async function caricaTask() {
  const contenitore = document.getElementById('listaTask');
  if (!contenitore) return;
  const utenteId = await verificaLogin();
  if (!utenteId) return;
  try {
    const res = await fetch(`/api/task/${utenteId}`);
    if (!res.ok) throw new Error(`Errore server: ${res.status}`);
    const tasks = await res.json();
    if (!Array.isArray(tasks) || tasks.length === 0) {
      contenitore.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #7f8c8d;">
          <div style="font-size: 3rem; margin-bottom:10px;">📝</div>
          <h3>Nessun task trovato</h3>
          <a href="aggiungi.html?tipo=task" class="btn-principale" style="display:inline-block; margin-top:10px; text-decoration:none; width:auto;">➕ Aggiungi Task</a>
        </div>`;
      return;
    }
    tasks.sort((a, b) => new Date(a.data_scadenza) - new Date(b.data_scadenza));//prende i primi 2 task e fa la sottrazione per ordinarli in base alla data di scadenza, lo ripete per tutti i task
    const html = tasks.map(task => creaVoceTask(task)).join('');//crea html per ogni task e li unisce in una singola stringa
    contenitore.innerHTML = html;
  } catch (err) {
    console.error('Errore caricamento task:', err);
    contenitore.innerHTML = `
      <div style="color: #c0392b; text-align: center; padding: 20px; background: #fdeaea; border-radius: 8px;">
        ⚠️ Impossibile caricare i task. <br>
        <button onclick="caricaTask()" style="margin-top:10px; cursor:pointer;">🔄 Riprova</button>
      </div>`;
  }
}

//crea html delle voci
function creaVoceTask(task) {
  const oggi = new Date();
  const scadenza = new Date(task.data_scadenza);
  const scaduto = !task.completato && scadenza < oggi;
  const diffGiorni = Math.ceil((scadenza - oggi) / (1000 * 60 * 60 * 24));
  const inScadenza = !task.completato && !scaduto && diffGiorni <= 2 && diffGiorni >= 0;
  const dataLocale = scadenza.toLocaleString('it-IT', { 
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' 
  });
  let stileBordo = '#95a5a6';
  let stileSfondo = '#ffffff';
  let iconaStato = '';
  let testoStato = '';
  if (task.completato) {
    stileBordo = '#2ecc71';
    stileSfondo = '#e8f5e9';
    iconaStato = '✅';
    testoStato = 'Completato';
  } else if (scaduto) {
    stileBordo = '#c0392b';
    stileSfondo = '#fdeaea';
    iconaStato = '🚨';
    testoStato = `SCADUTO!`;
  } else if (inScadenza) {
    stileBordo = '#e74c3c';
    stileSfondo = '#fff5f5';
    iconaStato = '⚠️';
    testoStato = 'In Scadenza';
  } else {
    const coloriPriorita = { 'alta': '#e74c3c', 'media': '#f39c12', 'bassa': '#3498db' };
    stileBordo = coloriPriorita[task.priorita] || '#95a5a6';
  }
  const labelPriorita = { 'alta': 'ALTA', 'media': 'MEDIA', 'bassa': 'BASSA' }[task.priorita] || 'MEDIA';
  const coloreLabel = { 'alta': '#e74c3c', 'media': '#f39c12', 'bassa': '#95a5a6' }[task.priorita] || '#95a5a6';
  const iconaRicorrenza = task.ricorrente && task.ricorrente !== 'no' ? `<span title="Ricorrente: ${task.ricorrente}" style="cursor:help; color:#3498db; margin-left:5px;">🔄</span>` : '';
  return `
    <div class="task-item" 
         style="border-left: 6px solid ${stileBordo}; background: ${stileSfondo}; position: relative; display: flex; justify-content: space-between; align-items: center; padding: 10px;"
         data-json='${JSON.stringify(task).replace(/'/g, "&#39;")}'>
      
      <div class="task-content" style="flex-grow: 1; margin-right: 10px;">
        <div style="font-weight: bold; color: #2c3e50; margin-bottom: 4px;">
          ${iconaStato} ${task.titolo} ${iconaRicorrenza}
          <span style="font-size: 0.85rem; color: ${scaduto ? '#c0392b' : '#666'}; font-weight: ${scaduto ? 'bold' : 'normal'}; margin-left: 8px;">
             📅 ${dataLocale} ${testoStato ? `— ${testoStato}` : ''}
          </span>
        </div>
        <div style="font-size: 0.9rem; color: #555; margin-top:4px;">
           <span style="background:${coloreLabel}; color:white; padding:2px 6px; border-radius:4px; font-size:0.75rem; margin-right:5px;">
             ${labelPriorita}
           </span>
           ${task.descrizione || '<em style="color:#aaa">Nessuna descrizione</em>'}
        </div>
      </div>
      <div class="task-actions" style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
        ${!task.completato ? `
          <button class="btn-completa" title="Completa" style="background-color:#27ae60; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; display:flex; align-items: center; gap:4px; font-weight: 600;">
            ✅ <span class="mobile-hide">Fatto</span>
          </button>
        ` : ''}
        <div class="dropdown-wrapper" style="position: relative;">
          <button class="menu-btn" style="cursor: pointer; padding: 5px 10px; font-size: 1.2rem; background: transparent; border: none;">⋮</button>
          <div class="dropdown-menu" style="right: 0; left: auto;"> <button class="menu-item btn-modifica">✏️ Modifica</button>
            <button class="menu-item btn-elimina">🗑️ Elimina</button>
          </div>
        </div>
      </div>

    </div>
  `;
}

//gestione eventi
function setupGestioneTask() {
  const lista = document.getElementById('listaTask');
  if (!lista) return;
  lista.addEventListener('click', async (e) => {
    const target = e.target;//elemento effettivo cliccato
    const taskItem = target.closest('.task-item');//trova il task-item più vicino all'elemento cliccato
    if (!taskItem) return;
    const task = JSON.parse(taskItem.dataset.json); //trasforma da elemento dataset html a oggetto js
    const btnMenu = target.closest('.menu-btn');
    if (btnMenu) {
      e.stopPropagation();// serve ad evitare che un secondo eventolistener cerchi di chiuderlo
      const menu = taskItem.querySelector('.dropdown-menu');
      document.querySelectorAll('.dropdown-menu').forEach(m => {
        if (m !== menu) m.style.display = 'none';//chiude tutti gli altri menu aperti
      });
      document.querySelectorAll('.task-item').forEach(t => t.style.zIndex = '1');//reset zIndex di tutti i task
      const isAperto = menu.style.display === 'block';
      menu.style.display = isAperto ? 'none' : 'block';
      taskItem.style.zIndex = isAperto ? '1' : '100';
      return;
    }
    const btnCompleta = target.closest('.btn-completa');
    if (btnCompleta) {
      if (!confirm(`Completare "${task.titolo}"?`)) return;
      try {
        await fetchApi(`/api/task/${task.id}/completa`, 'PATCH');
        await caricaTask();
      } catch (err) { alert('Errore completamento'); }
      return;
    }
    const btnElimina = target.closest('.btn-elimina');
    if (btnElimina) {
      if (!confirm(`Eliminare definitivamente "${task.titolo}"?`)) return;
      try {
        await fetchApi(`/api/task/${task.id}`, 'DELETE');
        await caricaTask();
      } catch (err) { alert('Errore eliminazione'); }
      return;
    }
    const btnModifica = target.closest('.btn-modifica');
    if (btnModifica) {
      apriModalModifica(task);
    }
  });
}

//gestione modifica task
function apriModalModifica(task) {
  const container = document.getElementById('formModificaTaskContainer');
  if (!container) return;
  document.getElementById('modificaTaskId').value = task.id;
  document.getElementById('modificaTaskTitolo').value = task.titolo;
  document.getElementById('modificaTaskDescrizione').value = task.descrizione || '';
  try {
    if (task.data_scadenza) {
      const d = new Date(task.data_scadenza);
      const offset = d.getTimezoneOffset() * 60000;
      const dataLocale = new Date(d.getTime() - offset).toISOString().slice(0, 16);
      document.getElementById('modificaTaskData').value = dataLocale;
    }
  } catch(e) { console.warn('Data non valida', e); }
  document.getElementById('modificaTaskPriorita').value = task.priorita;
  if(document.getElementById('modificaTaskRicorrente')) {
    document.getElementById('modificaTaskRicorrente').value = task.ricorrente || 'no';
  }
  document.querySelectorAll('.dropdown-menu').forEach(m => m.style.display = 'none');
  document.querySelectorAll('.task-item').forEach(t => t.style.zIndex = '1');
  container.style.display = 'block';
  container.scrollIntoView({ behavior: 'smooth' });
}

function setupGestioneFormModifica() {
  const form = document.getElementById('formModificaTask');
  if (!form) return;
  const nuovoForm = form.cloneNode(true);//clona il form per rimuovere eventuali listener precedenti
  form.parentNode.replaceChild(nuovoForm, form);//sostituisce il vecchio form con il nuovo clonato
  nuovoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('modificaTaskId').value;
    const body = {
      titolo: document.getElementById('modificaTaskTitolo').value,
      descrizione: document.getElementById('modificaTaskDescrizione').value,
      data_scadenza: document.getElementById('modificaTaskData').value,
      priorita: document.getElementById('modificaTaskPriorita').value,
      ricorrente: document.getElementById('modificaTaskRicorrente')?.value || 'no'
    };
    try {
      await fetchApi(`/api/task/${id}`, 'PUT', body);
      alert('Task modificato con successo!');
      document.getElementById('formModificaTaskContainer').style.display = 'none';
      await caricaTask();
    } catch (err) {
      console.error(err);
      alert('Errore durante la modifica');
    }
  });
}

async function fetchApi(url, method, body = null) {
  const options = {
    method: method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) options.body = JSON.stringify(body);
  
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
  return await res.json();
}

window.caricaTaskConScadenze = caricaTask;