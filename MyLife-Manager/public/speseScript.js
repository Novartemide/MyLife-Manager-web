let stato = {
  speseTotali: [],
  speseFiltrate: [],
  paginaCorrente: 1,
  vociPerPagina: 20,
  tipoGrafico: 'barre',
  filtriLista: {}
};

document.addEventListener('DOMContentLoaded', async () => {
  const utenteId = await verificaLogin();
  if (!utenteId) return;
  await google.charts.load('current', {packages: ['corechart']});
  await caricaDatiSpese(utenteId);
  setupGestioneFiltri();
  setupGestioneGrafici();
  setupGestioneLista();
  setupGestioneFormModifica();
  setupNavigazioneTastiera();
});

//carica dati
async function caricaDatiSpese(utenteId) {
  try {
    const res = await fetch(`/api/spese/${utenteId}`);
    if (!res.ok) throw new Error('Errore server');
    stato.speseTotali = await res.json();
    applicaFiltriGrafico();
  } catch (err) {
    console.error('Errore caricamento:', err);
    document.getElementById('listaSpese').innerHTML = '<p style="text-align:center; color:red">❌ Errore caricamento dati</p>';
  }
}

//gestione grafico e riepilogo
function applicaFiltriGrafico() {
  const filtroMese = document.getElementById('filtroMese')?.value;
  const filtroAnno = document.getElementById('filtroAnno')?.value;
  const datiGrafico = stato.speseTotali.filter(s => {
    const d = new Date(s.data);
    const annoOk = !filtroAnno || d.getFullYear() === parseInt(filtroAnno);
    const meseOk = !filtroMese || d.getMonth() === parseInt(filtroMese);
    return annoOk && meseOk;
  });
  aggiornaTotaliNumerici(datiGrafico);
  disegnaGrafico(datiGrafico);
  aggiornaBadgeHeader(filtroMese, filtroAnno);
  stato.speseFiltrate = [...stato.speseTotali];//crea una copia delle spese totali per filtrare nella lista 
  applicaFiltriLista();
}

function aggiornaTotaliNumerici(dati) {
  let entrate = 0, uscite = 0;
  dati.forEach(s => {//somma o sottrae in base al l'anno
    const val = parseFloat(s.importo);
    s.tipo === 'entrata' ? entrate += val : uscite += val;
  });
  const saldo = entrate - uscite;
  const html = `
    <div style="display: flex; justify-content: space-around; flex-wrap: wrap; gap: 20px;">
      <div style="text-align: center;">
        <div style="font-size: 0.9rem; opacity: 0.8;">💰 Entrate</div>
        <div style="font-size: 1.4rem; color: #2ecc71; font-weight: bold;">+€${entrate.toFixed(2)}</div>
      </div>
      <div style="text-align: center;">
        <div style="font-size: 0.9rem; opacity: 0.8;">💸 Uscite</div>
        <div style="font-size: 1.4rem; color: #e74c3c; font-weight: bold;">-€${uscite.toFixed(2)}</div>
      </div>
      <div style="text-align: center;">
        <div style="font-size: 0.9rem; opacity: 0.8;">📊 Saldo</div>
        <div style="font-size: 1.6rem; color: ${saldo >= 0 ? '#2ecc71' : '#e74c3c'}; font-weight: bold;">
          ${saldo >= 0 ? '+' : ''}€${saldo.toFixed(2)}
        </div>
      </div>
    </div>`;
  document.getElementById('riepilogoNumerico').innerHTML = html;
}

function disegnaGrafico(dati) {
  const container = document.getElementById('graficoSpese');
  if (!container || typeof google === 'undefined' || !google.visualization) return;
  const table = new google.visualization.DataTable();//crea tabella dati
  if (stato.tipoGrafico === 'barre') {
    table.addColumn('string', 'Mese');
    table.addColumn('number', 'Entrate');
    table.addColumn('number', 'Uscite');
    const mesi = Array(12).fill(0).map((_, i) => ({ e: 0, u: 0 }));//crea arry di doci posti empty, fill rimpe arrey con tutti zero,  map prende ogni zero e lo trasforma, con i rappresenta i mesi e aggiunge spese o entrate in base al mese
    dati.forEach(s => {
      const m = new Date(s.data).getMonth();
      const val = parseFloat(s.importo);
      s.tipo === 'entrata' ? mesi[m].e += val : mesi[m].u += val;
    });
    const nomiMesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    mesi.forEach((m, i) => table.addRow([nomiMesi[i], m.e, m.u]));
    new google.visualization.ColumnChart(container).draw(table, {
      title: 'Andamento Mensile',
      colors: ['#2ecc71', '#e74c3c'],
      chartArea: { width: '90%', height: '80%' }, 
      legend: { position: 'bottom' }
    });
  } else {
    //grafico a Torta
    table.addColumn('string', 'Categoria');
    table.addColumn('number', 'Importo');
    const cat = {};
    dati.filter(s => s.tipo === 'spesa').forEach(s => {
      const c = s.categoria || 'Altro';
      cat[c] = (cat[c] || 0) + parseFloat(s.importo);
    });
    Object.entries(cat).forEach(([k, v]) => table.addRow([k, v]));
    new google.visualization.PieChart(container).draw(table, {
      title: 'Uscite per Categoria',
      pieHole: 0.4,
      chartArea: { width: '90%', height: '80%' },
      legend: { position: 'bottom' }
    });
  }
}

//gestione lista
function applicaFiltriLista() {
  const f = {
    tipo: document.getElementById('fltTipo')?.value || '',
    data: document.getElementById('fltData')?.value || '',
    cat: (document.getElementById('fltCategoria')?.value || '').toLowerCase(),
    impOp: document.getElementById('fltImportoConfronto')?.value || '',
    impVal: parseFloat(document.getElementById('fltImportoValore')?.value),
    ric: document.getElementById('fltRicorrente')?.value || ''
  };
  stato.speseFiltrate = stato.speseTotali.filter(item => {
    const fm = document.getElementById('filtroMese')?.value;
    const fa = document.getElementById('filtroAnno')?.value;
    const d = new Date(item.data);
    if (fa && d.getFullYear() !== parseInt(fa)) return false;
    if (fm && d.getMonth() !== parseInt(fm)) return false;
    if (f.tipo && item.tipo !== f.tipo) return false;
    if (f.data && item.data !== f.data) return false;
    if (f.cat && !item.categoria.toLowerCase().includes(f.cat)) return false;
    if (f.ric && f.ric !== 'Tutte') {
      const itemRic = item.ricorrente || 'no';
      if (f.ric === 'no' && itemRic !== 'no') return false;
      if (f.ric !== 'no' && itemRic !== f.ric) return false;
    }
    if (f.impOp && !isNaN(f.impVal)) {
      const val = parseFloat(item.importo);
      if (f.impOp === '>' && !(val > f.impVal)) return false;
      if (f.impOp === '<' && !(val < f.impVal)) return false;
      if (f.impOp === '=' && !(val === f.impVal)) return false;
      if (f.impOp === '>=' && !(val >= f.impVal)) return false;
      if (f.impOp === '<=' && !(val <= f.impVal)) return false;
    }
    return true;
  });
  stato.paginaCorrente = 1;
  renderLista();
  //aggiorna Badge testo
  const badge = document.getElementById('badgeFiltri');
  if(badge) badge.textContent = `Voci trovate: ${stato.speseFiltrate.length}`;
}

function renderLista() {
  const container = document.getElementById('listaSpese');
  if (!container) return;
  container.innerHTML = '';
  //paginazione
  const inizio = (stato.paginaCorrente - 1) * stato.vociPerPagina;
  const fine = inizio + stato.vociPerPagina;
  const vociPagina = stato.speseFiltrate.slice(inizio, fine);
  if (vociPagina.length === 0) {
    container.innerHTML = '<div style="text-align:center; padding:20px; color:#888">Nessuna voce trovata.</div>';
    return;
  }
  //generazione html
  let html = `<div id="containerVociSpese">`;
  vociPagina.forEach(item => {
    const isEntrata = item.tipo === 'entrata';
    const colore = isEntrata ? '#27ae60' : '#c0392b';
    const colore2 = isEntrata ? '#e8f5e9' : '#fdeaea';
    const segno = isEntrata ? '+' : '-';
    const dataFmt = new Date(item.data).toLocaleDateString('it-IT');
    const iconaRic = item.ricorrente && item.ricorrente !== 'no' ? '🔄' : '';
    html += `
      <div class="spesa-item" style="border-left: 5px solid ${colore};">
        <div class="spesa-row" style="display: flex; background: ${colore2};">
          <div class="spesa-content" style="font-size:15px;">
            <span style="color:${colore}; font-weight:700;">${item.tipo.toUpperCase()}</span>
            <span style="color:#666; margin:0 3px;">${dataFmt}</span>
            <div style="font-weight:600; color:#2c3e50;">
              ${item.categoria} 
              <span style="float:right; color:${colore}">${segno}€${parseFloat(item.importo).toFixed(2)} ${iconaRic}</span>
            </div>
            ${item.descrizione ? `<div style="color:#7f8c8d; margin-top:4px;">${item.descrizione}</div>` : ''}
          </div>  
          <div class="spesa-actions" ">
            <button class="menu-btn" data-id="${item.id}">⋮</button>
            <div id="menu-${item.id}" class="dropdown-menu">
              <button class="menu-item btn-modifica" data-id="${item.id}">✏️ Modifica</button>
              <button class="menu-item btn-elimina" data-id="${item.id}">🗑️ Elimina</button>
            </div>
          </div>
        </div>
      </div>
    `;
  });
  html += `</div>`;
  const totPagine = Math.ceil(stato.speseFiltrate.length / stato.vociPerPagina);
  if (totPagine > 1) {
    html += `
      <div class="paginazione-controlli" style="margin-top:20px;">
        <button class="btn-paginazione" ${stato.paginaCorrente === 1 ? 'disabled' : ''} onclick="cambiaPagina(-1)">←</button>
        <span style="font-weight:600; padding-top: 25px;">Pagina ${stato.paginaCorrente} di ${totPagine}</span>
        <button class="btn-paginazione" ${stato.paginaCorrente === totPagine ? 'disabled' : ''} onclick="cambiaPagina(1)">→</button>
      </div>
    `;
  }
  container.innerHTML = html;
}

//gestione eventi
function setupGestioneLista() {
  const lista = document.getElementById('listaSpese');
  lista.addEventListener('click', async (e) => {
    const target = e.target;
    const btnMenu = target.closest('.menu-btn');//se è stato cliccato il bottone del menu
    if (btnMenu) {
      e.stopPropagation();// fermare la propagazione per evitare che altri listener vengano attivati
      chiudiTuttiMenu();
      const menu = document.getElementById(`menu-${btnMenu.dataset.id}`);
      if (menu) {
        menu.style.display = 'block';
        menu.closest('.task-item, .spesa-item').style.zIndex = 100;
      }
      return;
    }
    const btnElimina = target.closest('.btn-elimina');
    if (btnElimina) {
      const id = btnElimina.dataset.id;
      if (confirm('Eliminare definitivamente questa voce?')) {
        try {
          await fetch(`/api/spese/${id}`, { method: 'DELETE' });
          stato.speseTotali = stato.speseTotali.filter(s => s.id != id);
          applicaFiltriGrafico();
          applicaFiltriLista();
        } catch(err) { alert('Errore eliminazione'); }
      }
      return;
    }
    const btnModifica = target.closest('.btn-modifica');
    if (btnModifica) {
      const id = btnModifica.dataset.id;
      const item = stato.speseTotali.find(s => s.id == id);
      if (item) apriModalModifica(item);
    }
  });
}

function setupGestioneFiltri() {
  document.getElementById('applicaFiltro')?.addEventListener('click', applicaFiltriGrafico);
  document.getElementById('btnApplicaFiltri')?.addEventListener('click', applicaFiltriLista);
  document.getElementById('btnResetFiltri')?.addEventListener('click', () => {
    ['fltTipo', 'fltData', 'fltCategoria', 'fltImportoConfronto', 'fltImportoValore', 'fltRicorrente']
      .forEach(id => { 
        const el = document.getElementById(id);
        if(el) el.value = (id.includes('Tipo') || id.includes('Confronto')) ? '' : (id === 'fltRicorrente' ? 'Tutte' : '');
      });
    applicaFiltriLista();
  });
}

function setupGestioneGrafici() {
  document.getElementById('btnBarre')?.addEventListener('click', () => {
    stato.tipoGrafico = 'barre';
    aggiornaBottoniGrafico();
    applicaFiltriGrafico();
  });
  document.getElementById('btnTorta')?.addEventListener('click', () => {
    stato.tipoGrafico = 'torta';
    aggiornaBottoniGrafico();
    applicaFiltriGrafico();
  });
}

function aggiornaBottoniGrafico() {
  document.getElementById('btnBarre').classList.toggle('active', stato.tipoGrafico === 'barre');
  document.getElementById('btnTorta').classList.toggle('active', stato.tipoGrafico === 'torta');
}

//form modifica
function apriModalModifica(item) {
  const container = document.getElementById('formModificaContainer');
  chiudiTuttiMenu();
  container.style.display = 'block';
  document.getElementById('modificaId').value = item.id;
  document.getElementById('modificaTipo').value = item.tipo;
  document.getElementById('modificaImporto').value = item.importo;
  document.getElementById('modificaCategoria').value = item.categoria;
  document.getElementById('modificaData').value = item.data.split('T')[0];
  document.getElementById('modificaDescrizione').value = item.descrizione || '';
  if(document.getElementById('modificaRicorrente')) {
    document.getElementById('modificaRicorrente').value = item.ricorrente || 'no';
  }
  container.scrollIntoView({ behavior: 'smooth' });//porta in vista il form
}

function setupGestioneFormModifica() {
  const form = document.getElementById('formModificaSpesa');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('modificaId').value;
    const body = {
      tipo: document.getElementById('modificaTipo').value,
      importo: document.getElementById('modificaImporto').value,
      categoria: document.getElementById('modificaCategoria').value,
      data: document.getElementById('modificaData').value,
      descrizione: document.getElementById('modificaDescrizione').value,
      ricorrente: document.getElementById('modificaRicorrente')?.value || 'no'
    };
    try {
      await fetch(`/api/spese/${id}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body)
      });
      alert('Modifica salvata!');
      document.getElementById('formModificaContainer').style.display = 'none';
      caricaDatiSpese(await verificaLogin());
    } catch(err) {
      alert('Errore salvataggio');
    }
  });
}

function cambiaPagina(delta) {
  const totPagine = Math.ceil(stato.speseFiltrate.length / stato.vociPerPagina);
  const nuova = stato.paginaCorrente + delta;
  if (nuova >= 1 && nuova <= totPagine) {
    stato.paginaCorrente = nuova;
    renderLista();
  }
}

function chiudiTuttiMenu() {
  document.querySelectorAll('.dropdown-menu').forEach(m => m.style.display = 'none');
  document.querySelectorAll('.spesa-item').forEach(i => i.style.zIndex = '');
}

function aggiornaBadgeHeader(mese, anno) {
  const el = document.getElementById('filtroAttivo');
  if (!el) return;
  const mesi = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  let t = 'Tutti i dati';
  if (anno) t = `Anno ${anno}`;
  if (mese !== '') t = `${mesi[parseInt(mese)]} ${anno || ''}`;
  el.textContent = t;
}

function setupNavigazioneTastiera() {
  document.addEventListener('keydown', (e) => {
    if (!window.location.pathname.includes('spese.html')) return;
    if (e.ctrlKey && e.key === 'ArrowLeft') cambiaPagina(-1);
    if (e.ctrlKey && e.key === 'ArrowRight') cambiaPagina(1);
  });
}

window.cambiaPagina = cambiaPagina;