-- Database
CREATE DATABASE IF NOT EXISTS mylife_manager
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE mylife_manager;

-- tabella utenti
CREATE TABLE utenti (
  id INT PRIMARY KEY AUTO_INCREMENT,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- tabella spese / entrate
CREATE TABLE spese (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tipo ENUM('spesa', 'entrata') NOT NULL,
  importo DECIMAL(10,2) NOT NULL,
  categoria VARCHAR(100),
  data DATE NOT NULL,
  descrizione VARCHAR(255),
  ricorrente ENUM('no','giornaliero','settimanale','mensile','annuale') DEFAULT 'no',
  utente_id INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utente_id) REFERENCES utenti(id) ON DELETE CASCADE
);

-- tabella task
CREATE TABLE task (
  id INT PRIMARY KEY AUTO_INCREMENT,
  titolo VARCHAR(255) NOT NULL,
  descrizione VARCHAR(255),
  data_scadenza DATETIME NOT NULL,
  priorita ENUM('bassa','media','alta') DEFAULT 'media',
  utente_id INT NOT NULL,
  completato TINYINT(1) NOT NULL DEFAULT 0,
  ricorrente ENUM('no','giornaliero','settimanale','mensile','annuale') DEFAULT 'no',
  data_creazione DATETIME,
  data_modifica DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utente_id) REFERENCES utenti(id) ON DELETE CASCADE
);

-- tabella ricorrenze_generate
CREATE TABLE ricorrenze_generate (
  id INT PRIMARY KEY AUTO_INCREMENT,
  spesa_id INT DEFAULT NULL,
  task_id INT DEFAULT NULL,
  ultima_generazione DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (spesa_id) REFERENCES spese(id) ON DELETE CASCADE,
  FOREIGN KEY (task_id) REFERENCES task(id) ON DELETE CASCADE,
  CHECK (
    (spesa_id IS NOT NULL AND task_id IS NULL) OR 
    (spesa_id IS NULL AND task_id IS NOT NULL)
  )
);
