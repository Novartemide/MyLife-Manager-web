//gestisce la visibilità della password nei form
function visibilitaPassword(input, btn) {
  if (!input) return;
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  if(btn) btn.classList.toggle('visible', isPassword);//toggle se true aggiunge visibile anche se esiste, se false la rimuove
}

//autenticazione
async function verificaLogin() {
  try {
    const res = await fetch('/api/check-auth', {
      method: 'GET',
      credentials: 'include'
    });
    if (!res.ok) {
      if (res.status === 401) {
        console.warn('Utente non autenticato');
      } else {
        console.error(`Errore verifica login: ${res.status}`);
      }
      throw new Error('Non autenticato');
    }
    const result = await res.json();
    return result.utenteId;
  } catch (err) {
    console.error('Errore verifica login:', err);
    if (!window.location.pathname.includes('login.html')) {
      alert('Sessione scaduta. Effettua il login.');
      window.location.href = 'login.html';
    }
    return null;
  }
}

//effettua il logout
async function logout() {
  try {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = 'login.html';
  } catch (err) {
    console.error('Errore durante il logout:', err);
    alert('Errore durante il logout');
  }
}

//gestione ricorenze
async function generaRicorrenzeSeNecessario(utenteId) {
  try {
    const oggi = new Date();
    const anno = oggi.getFullYear();
    const mese = String(oggi.getMonth() + 1).padStart(2, '0');
    const giorno = String(oggi.getDate()).padStart(2, '0');
    const dataLimiteLocale = `${anno}-${mese}-${giorno}`;
    const res = await fetch(`/api/genera-ricorrenze/${utenteId}`, { 
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      credentials: 'include',
      body: JSON.stringify({
        forza_generazione: false,
        data_limite: dataLimiteLocale
      })
    });
    if (res.ok) {
      const result = await res.json();
      console.log('Ricorrenze:', result.message || 'Check completato');
    }
  } catch (error) {
    console.error('Errore silenzioso generazione ricorrenze:', error);
  }
}

//gestione menu
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-btn') && !e.target.closest('.dropdown-menu')) {
    document.querySelectorAll('.dropdown-menu').forEach(menu => {
      menu.style.display = 'none';
    });
    document.querySelectorAll('.task-item').forEach(task => {
      task.style.zIndex = '';
    });
  }
});

document.addEventListener('DOMContentLoaded', () => {
  const hamburger = document.querySelector('.menu-hamburger');
  const menu = document.querySelector('.mobile-menu');
  if (hamburger && menu) {
    //click sul bottone hamburger
    hamburger.addEventListener('click', (e) => {
      e.stopPropagation(); //evita che il click si propaghi al document
      hamburger.classList.toggle('open');
      menu.classList.toggle('open');
    });
    //chiudi il menu se si clicca su un link interno
    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.classList.remove('open');
        menu.classList.remove('open');
      });
    });
    //chiudi il menu se si clicca fuori
    document.addEventListener('click', (e) => {
      if (menu.classList.contains('open') && !menu.contains(e.target) && !hamburger.contains(e.target)) {
        hamburger.classList.remove('open');
        menu.classList.remove('open');
      }
    });
  }
});

window.verificaLogin = verificaLogin;
window.logout = logout;
window.generaRicorrenzeSeNecessario = generaRicorrenzeSeNecessario;
window.visibilitaPassword = visibilitaPassword;