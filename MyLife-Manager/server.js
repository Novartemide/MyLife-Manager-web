const express = require('express');
const mysql = require('mysql');
const bcrypt = require('bcrypt');
const cors = require('cors');
const path = require('path');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
require('dotenv').config();
const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.json());
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => res.sendStatus(404));
app.get('/favicon.ico', (req, res) => res.status(204).end());

//database pool per connessioni multiple
const pool = mysql.createPool({
  connectionLimit: 10,
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME
});

function dbQuery(sql, params) {
  return new Promise((resolve, reject) => {//esegue un lavoro, se ok resolve, altrimenti reject
    pool.query(sql, params, (error, results) => {//esegue query al DB
      if (error) return reject(error);//se errore, reject e nel client va in catch
      resolve(results);//se ok, resolve con i risultati
    });
  });
}

//test connessione avvio
pool.getConnection((err, connection) => {
  if (err) console.error('❌ Errore connessione DB:', err.message);
  else {
    console.log('✅ Connesso al database MySQL (Pool)');
    connection.release();//rilascia connessione
  }
});

//protegge tutte le rotte /api tranne quelle pubbliche
app.use('/api', async (req, res, next) => {
  const pubblici = ['/login', '/register', '/check-auth', '/check-email'];
  if (pubblici.includes(req.path)) return next();//chede se l'utente chiama una rotta pubblica se si va avanti senza controlli
  const utenteId = req.cookies?.utenteId;//prende id utente dai cookie
  if (!utenteId || isNaN(parseInt(utenteId))) {//se non c'è o non è un numero
    return res.status(401).json({ message: 'Non autenticato' });
  }
  try {
    const results = await dbQuery('SELECT id FROM utenti WHERE id = ?', [parseInt(utenteId)]);//controlla se l'utente esiste
    if (results.length === 0) {
      return res.status(401).json({ message: 'Utente non valido' });
    }
    req.utenteId = parseInt(utenteId); // Salva l'ID per le rotte successive
    next();
  } catch (err) {
    return res.status(500).json({ message: 'Errore server auth' });
  }
});

//login
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const results = await dbQuery('SELECT * FROM utenti WHERE email = ?', [email]);
    if (results.length === 0) return res.status(401).json({ message: 'Credenziali non valide' });
    const utente = results[0];
    const valido = await bcrypt.compare(password, utente.password_hash);//confronta password prende password inderita dall'uente la trsforma in hash e la confronta con quella salvata nel db
    if (!valido) return res.status(401).json({ message: 'Password errata' });
    res.cookie('utenteId', utente.id, { httpOnly: true, maxAge: 3600000 }); // 1 ora
    res.json({ message: 'Login effettuato' });
  } catch (e) {
    res.status(500).json({ message: 'Errore login' });
  }
});

//registrazione
app.post('/api/register', async (req, res) => {
  try {
    const { nome, email, password } = req.body;
    const hash = await bcrypt.hash(password, 10);//genera hash della password con 10 cicli di salting
    await dbQuery('INSERT INTO utenti (nome, email, password_hash) VALUES (?, ?, ?)', [nome, email, hash]);
    res.json({ message: 'Registrazione completata' });
  } catch (e) {
    res.status(500).json({ message: 'Errore registrazione (email forse già in uso)' });
  }
});

//verifica Email
app.post('/api/check-email', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const results = await dbQuery('SELECT COUNT(*) AS cnt FROM utenti WHERE LOWER(email) = ?', [email]);
    res.json({ exists: results[0].cnt > 0 });
  } catch (e) {
    res.status(500).json({ error: 'Errore verifica' });
  }
});

//check autenticaione
app.get('/api/check-auth', (req, res) => {
  const uid = req.cookies.utenteId;
  if (!uid || isNaN(parseInt(uid))) return res.status(401).json({ message: 'Non autenticato' });
  res.json({ message: 'Autenticato', utenteId: parseInt(uid) });
});

//logout
app.post('/api/logout', (req, res) => {
  res.clearCookie('utenteId');
  res.json({ message: 'Logout effettuato' });
});

//lista spese
app.get('/api/spese/:utenteId', async (req, res) => {
  try {
    if (parseInt(req.params.utenteId) !== req.utenteId) return res.status(403).json({message: 'Vietato'});
    const sql = `SELECT id, tipo, importo, categoria, data, descrizione, ricorrente FROM spese WHERE utente_id = ? ORDER BY data DESC LIMIT 2000`;
    const results = await dbQuery(sql, [req.utenteId]);
    res.json(results);
  } catch (e) { res.status(500).json({ message: 'Errore recupero spese' }); }
});

//aggiungi spesa
app.post('/api/spese', async (req, res) => {
  try {
    const { tipo, importo, categoria, data_scadenza, descrizione, ricorrente } = req.body;
    const dataFmt = data_scadenza ? data_scadenza.split('T')[0] : null;
    const sql = 'INSERT INTO spese (tipo, importo, categoria, data, descrizione, utente_id, ricorrente) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const result = await dbQuery(sql, [tipo, importo, categoria, dataFmt, descrizione, req.utenteId, ricorrente || 'no']);
    res.json({ message: 'Aggiunto con successo', id: result.insertId });
  } catch (e) { res.status(500).json({ message: 'Errore inserimento' }); }
});

// Modifica Spesa
app.put('/api/spese/:id', async (req, res) => {
  try {
    const { tipo, importo, categoria, data, descrizione, ricorrente } = req.body;
    const dataFmt = data.split('T')[0]; 
    await dbQuery(
      'UPDATE spese SET tipo=?, importo=?, categoria=?, data=?, descrizione=?, ricorrente=? WHERE id=? AND utente_id=?',
      [tipo, importo, categoria, dataFmt, descrizione, ricorrente || 'no', req.params.id, req.utenteId]
    );
    res.json({ message: 'Aggiornato' });
  } catch (e) { res.status(500).json({ message: 'Errore modifica' }); }
});

//elimina spesa
app.delete('/api/spese/:id', async (req, res) => {
  try {
    await dbQuery('DELETE FROM spese WHERE id=? AND utente_id=?', [req.params.id, req.utenteId]);
    res.json({ message: 'Eliminato' });
  } catch (e) { res.status(500).json({ message: 'Errore eliminazione' }); }
});

//lista task
app.get('/api/task/:utenteId', async (req, res) => {
  try {
    if (parseInt(req.params.utenteId) !== req.utenteId) return res.status(403).json({message: 'Vietato'});
    const sql = `SELECT * FROM task WHERE utente_id = ? ORDER BY data_scadenza ASC LIMIT 1000`;
    const results = await dbQuery(sql, [req.utenteId]);
    const tasks = results.map(t => ({...t, completato: Boolean(t.completato)}));
    res.json(tasks);
  } catch (e) { res.status(500).json({ message: 'Errore recupero task' }); }
});

//aggiungi task
app.post('/api/task', async (req, res) => {
  try {
    const { titolo, descrizione, data_scadenza, priorita, ricorrente } = req.body;
    const sql = 'INSERT INTO task (titolo, descrizione, data_scadenza, priorita, utente_id, completato, ricorrente) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const result = await dbQuery(sql, [titolo, descrizione, data_scadenza, priorita || 'media', req.utenteId, false, ricorrente || 'no']);
    res.json({ message: 'Task aggiunto', id: result.insertId });
  } catch (e) { res.status(500).json({ message: 'Errore inserimento task' }); }
});

//modifica task
app.put('/api/task/:id', async (req, res) => {
  try {
    const { titolo, descrizione, data_scadenza, priorita, ricorrente } = req.body;
    const sql = 'UPDATE task SET titolo=?, descrizione=?, data_scadenza=?, priorita=?, ricorrente=? WHERE id=? AND utente_id=?';
    await dbQuery(sql, [titolo, descrizione, data_scadenza, priorita, ricorrente, req.params.id, req.utenteId]);
    res.json({ message: 'Task aggiornato' });
  } catch (e) { res.status(500).json({ message: 'Errore modifica task' }); }
});

// completa task
app.patch('/api/task/:id/completa', async (req, res) => {
  try {
    await dbQuery('UPDATE task SET completato=true WHERE id=? AND utente_id=?', [req.params.id, req.utenteId]);
    res.json({ message: 'Task completato' });
  } catch (e) { res.status(500).json({ message: 'Errore' }); }
});

//elimina task
app.delete('/api/task/:id', async (req, res) => {
  try {
    await dbQuery('DELETE FROM task WHERE id=? AND utente_id=?', [req.params.id, req.utenteId]);
    res.json({ message: 'Task eliminato' });
  } catch (e) { res.status(500).json({ message: 'Errore' }); }
});

// dati profilo
app.get('/api/utente/:id', async (req, res) => {
  try {
    if (parseInt(req.params.id) !== req.utenteId) return res.status(403).json({ message: 'Accesso negato' });
    const results = await dbQuery('SELECT id, nome, email, created_at FROM utenti WHERE id = ?', [req.utenteId]);
    if (results.length === 0) return res.status(404).json({ message: 'Utente non trovato' });
    res.json(results[0]);
  } catch (e) { res.status(500).json({ message: 'Errore profilo' }); }
});

//aggiorna nome
app.put('/api/utente/:id/nome', async (req, res) => {
  try {
    if (parseInt(req.params.id) !== req.utenteId) return res.status(403).json({ message: 'Vietato' });
    await dbQuery('UPDATE utenti SET nome = ? WHERE id = ?', [req.body.nome.trim(), req.utenteId]);
    res.json({ message: 'Nome aggiornato' });
  } catch (e) { res.status(500).json({ message: 'Errore aggiornamento nome' }); }
});

//aggiorna password
app.put('/api/utente/:id/password', async (req, res) => {
  try {
    if (parseInt(req.params.id) !== req.utenteId) return res.status(403).json({ message: 'Vietato' });
    const { passwordAttuale, nuovaPassword } = req.body;
    const results = await dbQuery('SELECT password_hash FROM utenti WHERE id = ?', [req.utenteId]);
    const match = await bcrypt.compare(passwordAttuale, results[0].password_hash);
    if (!match) return res.status(401).json({ message: 'Password attuale errata' });
    const hash = await bcrypt.hash(nuovaPassword, 10);
    await dbQuery('UPDATE utenti SET password_hash = ? WHERE id = ?', [hash, req.utenteId]);
    res.json({ message: 'Password aggiornata' });
  } catch (e) { res.status(500).json({ message: 'Errore server' }); }
});

//elimina account
app.delete('/api/utente/:id', async (req, res) => {
  try {
    if (parseInt(req.params.id) !== req.utenteId) return res.status(403).json({ message: 'Vietato' });
    const { password } = req.body;
    const results = await dbQuery('SELECT password_hash FROM utenti WHERE id = ?', [req.utenteId]);
    const match = await bcrypt.compare(password, results[0].password_hash);
    if (!match) return res.status(401).json({ message: 'Password errata' });
    await dbQuery('DELETE FROM utenti WHERE id = ?', [req.utenteId]);
    res.clearCookie('utenteId');
    res.json({ message: 'Account eliminato' });
  } catch (e) { res.status(500).json({ message: 'Errore eliminazione' }); }
});

//genera ricorrenze
app.post('/api/genera-ricorrenze/:utenteId', async (req, res) => {
  const uid = parseInt(req.params.utenteId);
  if (uid !== req.utenteId) return res.status(403).json({ message: 'Vietato' });
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  let create = 0;
  try {
    const speseRicorrenti = await dbQuery(`
      SELECT s.*, rg.ultima_generazione 
      FROM spese s
      LEFT JOIN ricorrenze_generate rg ON rg.id_originale = s.id AND rg.tipo = 'spesa'
      WHERE s.utente_id = ? AND s.ricorrente != 'no'
    `, [uid]);
    for (const item of speseRicorrenti) {
      const dateDaCreare = calcolaDateMancanti(item.data, item.ricorrente, item.ultima_generazione, oggi);
      let lastDate = item.ultima_generazione ? new Date(item.ultima_generazione) : null;
      for (const d of dateDaCreare) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const dataStr = `${year}-${month}-${day}`;
        // Check duplicato
        const check = await dbQuery(
          'SELECT id FROM spese WHERE utente_id=? AND tipo=? AND categoria=? AND importo=? AND data=?',
          [uid, item.tipo, item.categoria, item.importo, dataStr]
        );
        if (check.length === 0) {
          const desc = item.descrizione ? `${item.descrizione} (Ricorrente)` : `Ricorrente ${item.ricorrente}`;
          await dbQuery(
            'INSERT INTO spese (tipo, importo, categoria, data, descrizione, utente_id, ricorrente) VALUES (?,?,?,?,?,?,?)',
            [item.tipo, item.importo, item.categoria, dataStr, desc, uid, 'no']
          );
          create++;
        }
        lastDate = d;
      }
      if (lastDate) {
        const year = lastDate.getFullYear();
        const month = String(lastDate.getMonth() + 1).padStart(2, '0');
        const day = String(lastDate.getDate()).padStart(2, '0');
        const dStr = `${year}-${month}-${day}`;
        await dbQuery(
          `INSERT INTO ricorrenze_generate (tipo, id_originale, ultima_generazione) VALUES ('spesa', ?, ?) 
           ON DUPLICATE KEY UPDATE ultima_generazione = ?`,
          [item.id, dStr, dStr]
        );
      }
    }
    const taskRicorrenti = await dbQuery(`
      SELECT t.*, rg.ultima_generazione 
      FROM task t
      LEFT JOIN ricorrenze_generate rg ON rg.id_originale = t.id AND rg.tipo = 'task'
      WHERE t.utente_id = ? AND t.ricorrente != 'no' AND t.completato = 0
    `, [uid]);
    for (const item of taskRicorrenti) {
      const dateDaCreare = calcolaDateMancanti(item.data_scadenza, item.ricorrente, item.ultima_generazione, oggi);
      let lastDate = item.ultima_generazione ? new Date(item.ultima_generazione) : null;
      for (const d of dateDaCreare) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const dataIso = `${year}-${month}-${day} 23:00:00`;
        const check = await dbQuery('SELECT id FROM task WHERE utente_id=? AND titolo=? AND data_scadenza=?', [uid, item.titolo, dataIso]);
        if (check.length === 0) {
          const desc = item.descrizione ? `${item.descrizione} (Ricorrente)` : `Ricorrente ${item.ricorrente}`;
          await dbQuery(
            'INSERT INTO task (titolo, descrizione, data_scadenza, priorita, utente_id, completato, ricorrente) VALUES (?,?,?,?,?,?,?)',
            [item.titolo, desc, dataIso, item.priorita, uid, false, 'no']
          );
          create++;
        }
        lastDate = d;
      }
      if (lastDate) {
        const year = lastDate.getFullYear();
        const month = String(lastDate.getMonth() + 1).padStart(2, '0');
        const day = String(lastDate.getDate()).padStart(2, '0');
        const dStr = `${year}-${month}-${day}`;
        await dbQuery(
          `INSERT INTO ricorrenze_generate (tipo, id_originale, ultima_generazione) VALUES ('task', ?, ?) 
           ON DUPLICATE KEY UPDATE ultima_generazione = ?`,
          [item.id, dStr, dStr]
        );
      }
    }
    res.json({ success: true, create });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Errore ricorrenze' });
  }
});

function calcolaDateMancanti(dataOrig, tipo, ultimaGen, oggi) {
  let cursore = ultimaGen ? new Date(ultimaGen) : new Date(dataOrig);
  cursore.setHours(0,0,0,0);
  const date = [];
  for(let i=0; i<100; i++) {
    const next = new Date(cursore);
    if (tipo === 'giornaliero') next.setDate(next.getDate() + 1);
    else if (tipo === 'settimanale') next.setDate(next.getDate() + 7);
    else if (tipo === 'mensile') next.setMonth(next.getMonth() + 1);
    else if (tipo === 'annuale') next.setFullYear(next.getFullYear() + 1);
    else break;
    if (next <= oggi) {
      date.push(next);
      cursore = next;
    } else {
      break; 
    }
  }
  return date;
}

//monitoraggio richieste lente (>1s)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const dur = Date.now() - start;
    if (dur > 1000) console.log(`⚠️ LENTA: ${req.method} ${req.url} - ${dur}ms`);
  });
  next();
});

//gestione errori globale
app.use((err, req, res, next) => {
  console.error('Errore Server:', err);
  res.status(500).json({ message: 'Errore interno del server' });
});

//404
app.use((req, res) => res.status(404).json({ message: 'Endpoint non trovato' }));

//avvio
app.listen(port, '0.0.0.0', () => {
  console.log(`Server attivo su http://localhost:${port}`);
});