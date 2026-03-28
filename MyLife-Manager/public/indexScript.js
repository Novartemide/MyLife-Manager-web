let calendarioAnno = new Date().getFullYear();
let calendarioMese = new Date().getMonth();
let eventiCalendario = [];

document.addEventListener('DOMContentLoaded', async () => {
  const utenteId = await verificaLogin();// aspetta il controllo dell'utente e poi continua 
  if (!utenteId) return;
  await generaRicorrenzeSeNecessario(utenteId);
  caricaDashboard(utenteId);
  inizializzaCalendario();
  inizializzaNote();
  inizializzaProfilo();
});

//carica dashboard
async function caricaDashboard(utenteId) {
  try {
    await Promise.all([// aspetta che vengono eseguite entrambe le funzioni e poi continua
      aggiornaRiepilogoFinanziario(utenteId),
      aggiornaRiepilogoTask(utenteId)
    ]);
  } catch (err) {
    console.error('Errore caricamento dashboard:', err);
  }
}

async function aggiornaRiepilogoFinanziario(utenteId) {
  try {
    const res = await fetch(`/api/spese/${utenteId}`);
    if (!res.ok) throw new Error('Errore API spese');
    const spese = await res.json();//trasforma la risposta in json
    const oggi = new Date();// ora a data esatta in questo mento
    const meseCorr = oggi.getMonth();
    const annoCorr = oggi.getFullYear();
    let entrate = 0, uscite = 0;
    spese.forEach(s => {
      const d = new Date(s.data); //prende la data della spesa ricevuta dal db e la trasforma in oggetto data
      if (d.getMonth() === meseCorr && d.getFullYear() === annoCorr) {
        const val = parseFloat(s.importo);//trasforma l'importo da stringa json a numero
        s.tipo === 'entrata' ? entrate += val : uscite += val;
      }
    });
    const saldo = entrate - uscite;
    animazioneTesto('entrateHome', `+€${entrate.toFixed(2)}`);// toFixed(2) per mostrare 2 cifre decimali
    animazioneTesto('usciteHome', `-€${uscite.toFixed(2)}`);
    const elSaldo = document.getElementById('saldoHome');
    if (elSaldo) {
      animazioneTesto('saldoHome', `${saldo >= 0 ? '+' : ''}€${saldo.toFixed(2)}`);
      elSaldo.style.color = saldo >= 0 ? '#2ecc71' : '#e74c3c';
    }
  } catch (err) { console.error(err); }
}

async function aggiornaRiepilogoTask(utenteId) {
  try {
    const res = await fetch(`/api/task/${utenteId}`);
    if (!res.ok) throw new Error('Errore API task');
    const tasks = await res.json();
    const oggiStart = new Date().setHours(0,0,0,0);
    const oggiEnd = new Date().setHours(23,59,59,999);
    let urgenti = 0, perOggi = 0, completati = 0;
    tasks.forEach(t => {
      if (t.completato) {
        completati++;
        return;
      }
      const scadenza = new Date(t.data_scadenza).getTime();
      if (scadenza >= oggiStart && scadenza <= oggiEnd) {
        perOggi++;
        if (t.priorita === 'alta') urgenti++;
      }
      // Scaduti o futuri urgenti
      else if (t.priorita === 'alta' && !t.completato) {
        urgenti++;
      }
    });

    animazioneNumero('taskUrgenti', urgenti);
    animazioneNumero('taskOggi', perOggi);
    animazioneNumero('taskCompletati', completati);
    const indicatore = document.querySelector('.status-indicator');
    if (indicatore) {
      indicatore.style.background = urgenti > 0 ? '#e74c3c' : (perOggi > 0 ? '#f39c12' : '#2ecc71');
    }

  } catch (err) { console.error(err); }
}

//gestione calendario
function inizializzaCalendario() {
  const container = document.getElementById('calendario');
  if (!container) return;
  //listener sui pulsanti
  document.getElementById('btnIndietro')?.addEventListener('click', () => cambiaMese(-1));// trova il btn, con ? se eseiste aggiunge l'evento listenere per cambiare mese se si clicca il btn, se non esiste non fa nulla
  document.getElementById('btnAvanti')?.addEventListener('click', () => cambiaMese(1));
  document.getElementById('btnOggi')?.addEventListener('click', () => {
    const oggi = new Date();
    calendarioAnno = oggi.getFullYear();
    calendarioMese = oggi.getMonth();
    renderCalendario();
  });
  //event per click sulle celle
  container.addEventListener('click', (e) => {
    const cella = e.target.closest('.cella-numero');//controlla che la cosa cliccata dall'utente sia con classe .cella-numero se non lo è cerca il genitore piu vicino con quella classe
    if (cella && cella.dataset.data) {
      const dataIso = cella.dataset.data + 'T12:00'; 
      localStorage.setItem('dataSelezionataCalendario', dataIso);// passa la data da aggiungere direttamnete dopo che si è cliccato sul giono alla paggina aggiungi.html
      window.location.href = 'aggiungi.html';
    }
  });
  renderCalendario();
}

function cambiaMese(delta) {
  calendarioMese += delta;
  if (calendarioMese < 0) { calendarioMese = 11; calendarioAnno--; }
  else if (calendarioMese > 11) { calendarioMese = 0; calendarioAnno++; }
  renderCalendario();
}

async function renderCalendario() {
  const container = document.getElementById('calendario');
  const titolo = document.getElementById('calendarioIntestazione');
  const nomiMesi = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno','Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  if(titolo) titolo.textContent = `${nomiMesi[calendarioMese]} ${calendarioAnno}`;
  await recuperaEventi(calendarioAnno, calendarioMese);// aspetta che gli eventi vengano caricati prima di continuare
  container.innerHTML = '';
  ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].forEach(g => {
    container.insertAdjacentHTML('beforeend', `<div class="cella-giorno">${g}</div>`);// simile a innerHTML ma non elimina quello che c'è gia ma con beforeend lo aggiunge alla fine del contenuto esistente
  });
  //calcoli date
  const primoGiornoIdx = new Date(calendarioAnno, calendarioMese, 1).getDay(); // crea la prima data del mese attuale o quello richiesto quindi il giono 1 del mese e anno chiesto e con .getday() prende il vero giorno che equivale al primoo giorno del mese
  const offset = (primoGiornoIdx + 6) % 7; 
  const giorniNelMese = new Date(calendarioAnno, calendarioMese + 1, 0).getDate();// restituisce i giorni totali nel mese
  //celle vuote iniziali
  for (let i = 0; i < offset; i++) {
    container.insertAdjacentHTML('beforeend', `<div class="cella-numero vuota" style="background:#f8f9fa;"></div>`);
  }
  //celle giorno
  const oggi = new Date();
  for (let i = 1; i <= giorniNelMese; i++) {
    const isOggi = (i === oggi.getDate() && calendarioMese === oggi.getMonth() && calendarioAnno === oggi.getFullYear());
    const eventiGiorno = eventiCalendario.filter(e => e.data.getDate() === i);// filtra gli eventi per il giorno i
    // HTML degli eventi
    let htmlEventi = `<div class="container-Eventi">`;
    eventiGiorno.slice(0, 2).forEach(ev => {//quando ottenuto arry con eventi dividilo ed crea nel calendario i conteiner degli eventi che vanno da 0 a 1
      const bg = ev.tipo === 'spesa' 
        ? (ev.dettaglio.tipo === 'entrata' ? '#2ecc71' : '#e74c3c') 
        : (ev.dettaglio.completato ? '#2ecc71' : '#f39c12');
      const testo = ev.tipo === 'spesa' ? `€${ev.dettaglio.importo}` : ev.titolo;
      htmlEventi += `<div class="evento" style="background:${bg}; color:white;">${testo}</div>`;
    });
    if (eventiGiorno.length > 2) {
      htmlEventi += `<div style="font-size:0.6rem; text-align:center; color:#777">+${eventiGiorno.length - 2} altri</div>`;
    }
    htmlEventi += `</div>`;
    //cella
    const dataString = `${calendarioAnno}-${String(calendarioMese+1).padStart(2,'0')}-${String(i).padStart(2,'0')}`;//formatta la data in YYYY-MM-DD e non in YYYY-M-D
    const htmlCella = `
      <div class="cella-numero" data-data="${dataString}">
        <div class="numero-giorno" style="${isOggi ? 'background:#3498db; color:white; border-radius:50%; width:24px; text-align:center;' : ''}">
          ${i}
        </div>
        ${htmlEventi}
      </div>
    `;
    container.insertAdjacentHTML('beforeend', htmlCella);
  }
}

async function recuperaEventi(anno, mese) {
  eventiCalendario = [];
  const utenteId = await verificaLogin();
  if (!utenteId) return;
  try {
    const [resSpese, resTask] = await Promise.all([
      fetch(`/api/spese/${utenteId}`),
      fetch(`/api/task/${utenteId}`)
    ]);
    if (resSpese.ok) {
      const spese = await resSpese.json();
      spese.forEach(s => {
        const d = new Date(s.data);
        if (d.getFullYear() === anno && d.getMonth() === mese) {// se la spesa è nel mese e anno selezionato viene aggiunta all'array degli eventi
          eventiCalendario.push({ tipo: 'spesa', data: d, titolo: s.categoria, dettaglio: s });
        }
      });
    }
    if (resTask.ok) {
      const task = await resTask.json();
      task.forEach(t => {
        const d = new Date(t.data_scadenza);
        if (d.getFullYear() === anno && d.getMonth() === mese) {
          eventiCalendario.push({ tipo: 'task', data: d, titolo: t.titolo, dettaglio: t });
        }
      });
    }
  } catch (e) { console.error('Err eventi', e); }
}

//gestione note
function inizializzaNote() {
  const container = document.getElementById('listaNote');
  const btnAdd = document.getElementById('aggiungiNotaBtn');
  const input = document.getElementById('nuovaNota');
  if (!container || !btnAdd) return;
  renderNote();
  const salva = () => {
    const testo = input.value.trim();// trim() rimuove gli spazi vuoti all'inizio e alla fine
    if (!testo) return;
    const note = getNoteLS();// prende le note dal local storage
    note.push({ id: Date.now(), testo, data: new Date() });//crea una nuova nota con id la data attuale in millisecondi dal 1970
    setNoteLS(note);// salva le note aggiornate nel local storage
    input.value = '';
    renderNote();
  };
  btnAdd.addEventListener('click', salva);
  input.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'Enter') salva(); });
  //modifica o elimina nota
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('button');// trova il bottone piu vicino a quello cliccato
    if (!btn) return;
    const id = parseInt(btn.dataset.id);// prende l'id della nota dal data-id del bottone
    if (btn.classList.contains('btn-del-nota')) {
      if(confirm('Eliminare nota?')) {
        const note = getNoteLS().filter(n => n.id !== id);//filtra tutte le note e prende solo quelle che non hanno l'id della nota da eliminare
        setNoteLS(note);// salva le note aggiornate nel local storage
        renderNote();
      }
    } else if (btn.classList.contains('btn-mod-nota')) {
      const note = getNoteLS();
      const nota = note.find(n => n.id === id);// trova la nota con l'id corrispondente
      if(nota) {
        const nuovo = prompt('Modifica:', nota.testo);
        if(nuovo) {
          nota.testo = nuovo.trim();
          setNoteLS(note);
          renderNote();
        }
      }
    }
  });
}

function renderNote() {
  const container = document.getElementById('listaNote');
  const note = getNoteLS().reverse(); // mostra le note piu recenti in cima
  if (note.length === 0) {
    container.innerHTML = '<p style="color:#999; text-align:center; padding:10px;">Nessuna nota</p>';
    return;
  }
  container.innerHTML = note.map(n => `
    <div class="nota">
      <div style="font-size:0.75rem; color:#666; margin-bottom:4px;">
        ${new Date(n.data).toLocaleString()}
      </div>
      <div style="white-space:pre-wrap; margin-bottom:8px;">${n.testo}</div>
      <div style="display:flex; gap:8px;">
        <button class="btn-mod-nota" data-id="${n.id}" style="font-size:0.8rem; padding:4px 8px; border:none; background:#3498db; color:white; border-radius:4px; cursor:pointer;">✏️</button>
        <button class="btn-del-nota" data-id="${n.id}" style="font-size:0.8rem; padding:4px 8px; border:none; background:#e74c3c; color:white; border-radius:4px; cursor:pointer;">🗑️</button>
      </div>
    </div>
  `).join('');//trasforma l'array di stringhe in una singola stringa senza separatori
}

const getNoteLS = () => JSON.parse(localStorage.getItem('notePersonali') || '[]');
const setNoteLS = (n) => localStorage.setItem('notePersonali', JSON.stringify(n));// trasforma l'array di note in stringa per salvarlo nel local storage

//genera profilo
function inizializzaProfilo() {
  const section = document.getElementById('profiloSection');
  const dash = document.querySelector('.dashboard-principale');
  //apertura profilo
  document.getElementById('profiloBtn')?.addEventListener('click', async () => {
    dash.style.display = 'none';
    section.style.display = 'block';
    //carica dati
    const uid = await verificaLogin();
    try {
      const res = await fetch(`/api/utente/${uid}`);
      const user = await res.json();
      document.getElementById('nomeUtente').textContent = user.nome;
      document.getElementById('emailUtente').textContent = user.email;
      document.getElementById('dataRegistrazione').textContent = new Date(user.created_at).toLocaleDateString();
      document.getElementById('nuovoNome').value = user.nome;
    } catch(e) { alert('Errore caricamento profilo'); }
  });
  //chiusura profilo
  document.getElementById('chiudiProfiloBtn')?.addEventListener('click', () => {
    section.style.display = 'none';
    dash.style.display = 'flex'; 
  });
  //modifica nome
  document.getElementById('formModificaNome')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('nuovoNome').value;
    const uid = await verificaLogin();
    await fetch(`/api/utente/${uid}/nome`, {
      method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({nome})
    });
    alert('Nome aggiornato!');
    document.getElementById('nomeUtente').textContent = nome;
  });
  //modifica password
  document.getElementById('formModificaPassword')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passwordAttuale = document.getElementById('passwordAttuale').value;
    const nuovaPassword = document.getElementById('nuovaPassword').value;
    const confermaPassword = document.getElementById('confermaNuovaPassword').value;
    if (nuovaPassword !== confermaPassword) return alert('Le password non coincidono!');
    if (nuovaPassword.length < 8) return alert('Minimo 8 caratteri!');
    if (!/[A-Z]/.test(nuovaPassword)) return alert('Serve una maiuscola!');
    if (!/[0-9]/.test(nuovaPassword)) return alert('Serve un numero!');
    if (nuovaPassword === passwordAttuale) return alert('La nuova password deve essere diversa!');
    const uid = await verificaLogin();
    try {
      const res = await fetch(`/api/utente/${uid}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passwordAttuale, nuovaPassword })
      });
      const result = await res.json();
      if (res.ok) {
        alert('Password aggiornata!');
        e.target.reset();
      } else {
        alert(result.message || 'Errore aggiornamento');
      }
    } catch (err) { alert('Errore di connessione'); }
  });
  //elimina account
  document.getElementById('eliminaAccountBtn')?.addEventListener('click', async () => {
    if (!confirm('⚠️ ATTENZIONE: Azione irreversibile!\nVuoi davvero eliminare il tuo account?')) return;
    const password = prompt('Inserisci la password per confermare:');
    if (!password) return;
    const uid = await verificaLogin();
    try {
      const res = await fetch(`/api/utente/${uid}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      if (res.ok) {
        alert('Account eliminato. Arrivederci!');
        window.location.href = 'login.html';
      } else {
        const result = await res.json();
        alert(result.message || 'Errore eliminazione');
      }
    } catch (err) { alert('Errore di connessione'); }
  });
}

function animazioneTesto(id, testo) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.opacity = '0';
  setTimeout(() => {
    el.textContent = testo;
    el.style.opacity = '1';
    el.style.transition = 'opacity 0.3s ease';
  }, 200);
}

function animazioneNumero(id, finale) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = finale;
  el.style.transform = 'scale(1.3)';
  el.style.transition = 'transform 0.2s';
  setTimeout(() => el.style.transform = 'scale(1)', 200);
}