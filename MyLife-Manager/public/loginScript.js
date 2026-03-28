document.addEventListener('DOMContentLoaded', () => {
  //gestione login
  const formLogin = document.getElementById('formLogin');
  if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault(); // evita che ricarichi la paggina a vuoto dopo il submit
      const btn = formLogin.querySelectorAll('button');
      const testoOriginale = btn[1].innerHTML;
      btn[1].disabled = true;
      btn[1].innerHTML = '⏳ Accesso...';
      const formData = new FormData(formLogin);// raccoglie i valori inesriti e li salva con il nome della variabile : valore ex emali: @gmail.com
      const dati = Object.fromEntries(formData); // converte in oggetto json l'oggetto formData
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dati)
        });
        const result = await res.json();
        if (res.ok) {
          window.location.href = 'index.html'; 
        } else {
          alert('❌ ' + (result.message || 'Errore login'));
        }
      } catch (error) {
        console.error('Errore:', error);
        alert('Errore di connessione');
      } finally {
        btn.disabled = false;
        btn.innerHTML = testoOriginale;
      }
    });
  }
  //gestione registrazione
  const formRegister = document.getElementById('formRegister');
  if (formRegister) {
    formRegister.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = formRegister.querySelector('input[name="nome"]').value.trim();
      //convertiamo l'email in minuscolo per evitare errori
      const email = formRegister.querySelector('input[name="email"]').value.trim().toLowerCase();
      const emailConf = formRegister.querySelector('input[name="emailConferma"]').value.trim().toLowerCase();
      const pass = document.getElementById('passwordRegister').value;
      const passConf = document.getElementById('passwordConferma').value;
      if (email !== emailConf) {
        alert('⚠️ Le email inserite non coincidono.');
        return;
      }
      const dominiAccettati = [
        '@gmail.com', 
        '@libero.it', 
        '@studenti.unipg.it', 
        '@unipg.it'
      ];
      //controllo se l'email finisce con uno di questi
      const dominioValido = dominiAccettati.some(dominio => email.endsWith(dominio));
      if (!dominioValido) {
        alert(`⚠️ Email non consentita.\nAccettiamo solo email:\n- gmail.com\n- libero.it\n- studenti.unipg.it\n- unipg.it`);
        return;
      }
      if (pass !== passConf) {
        alert('⚠️ Le password non coincidono.');
        return;
      }
      if (pass.length < 8) {
        alert('⚠️ La password deve avere almeno 8 caratteri.');
        return;
      }
      //preparazione invio
      const btn = formRegister.querySelectorAll('button');
      const testoOriginale = btn[2].innerHTML;
      btn[2].disabled = true;
      btn[2].innerHTML = '⏳ Registrazione...';
      try {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome, email, password: pass })
        });
        const result = await res.json();
        if (res.ok) {
          alert('✅ Registrazione completata! Ora puoi accedere.');
          formRegister.reset();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          alert('❌ ' + (result.message || 'Errore registrazione'));
        }
      } catch (error) {
        console.error('Errore:', error);
        alert('Errore di connessione');
      } finally {
        btn.disabled = false;
        btn.innerHTML = testoOriginale;
      }
    });
  }
});