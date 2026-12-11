import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const migrations = ['./schema.sql', './migrations/002-account-mail.sql', './migrations/003-integrations.sql',
  './migrations/004-roster-members.sql', './migrations/005-management-material-scores.sql', './migrations/006-event-roll-call.sql', './migrations/007-instrument-voices.sql', './migrations/008-material-requests.sql', './migrations/009-material-quantity.sql', './migrations/010-event-audiences-and-roles.sql',
  './migrations/011-band-roles.sql', './migrations/012-secondary-voice.sql', './migrations/013-recordings-and-event-repertoire.sql',
  './migrations/014-event-itineraries.sql', './migrations/015-notice-polls.sql', './migrations/016-score-audio.sql',
  './migrations/017-personal-profile.sql', './migrations/018-access-request-notices.sql', './migrations/019-catalog-references.sql'];

export function openDatabase(filename = process.env.CALVARIO_DB || 'data/calvario.sqlite') {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    // SQLite necesita desactivar las claves externas para reconstruir una tabla referenciada.
    db.exec('PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL');
    transaction(db, () => {
      const { user_version: version } = db.prepare('PRAGMA user_version').get();
      if (version > migrations.length) throw new Error('La base de datos pertenece a una versión posterior.');
      for (let index = version; index < migrations.length; index++) {
        db.exec(readFileSync(new URL(migrations[index], import.meta.url), 'utf8'));
        db.exec('PRAGMA user_version = ' + (index + 1));
      }
      if (version < migrations.length && db.prepare('PRAGMA foreign_key_check').get()) {
        throw new Error('La migración dejó relaciones no válidas.');
      }
    });
    db.exec('PRAGMA foreign_keys = ON');
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export function transaction(db, action) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = action();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
