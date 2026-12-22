import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const databasePath = path.join(projectRoot, 'data', 'factorio.sqlite')

export function getFactorioUserDataPath() {
  if (!process.env.APPDATA) {
    throw new Error('The current user AppData folder could not be determined.')
  }

  return path.join(process.env.APPDATA, 'Factorio')
}

export function getFactorioScriptOutputPath() {
  return path.join(getFactorioUserDataPath(), 'script-output')
}

export function openDatabase() {
  mkdirSync(path.dirname(databasePath), { recursive: true })

  const database = new DatabaseSync(databasePath)
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS prototypes (
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      localized_name TEXT,
      localized_description TEXT,
      icon_path TEXT,
      icon_file TEXT,
      icon_namespace TEXT,
      prototype_json TEXT NOT NULL,
      PRIMARY KEY (type, name)
    );

    CREATE INDEX IF NOT EXISTS idx_prototypes_name
      ON prototypes (name, localized_name);

    CREATE TABLE IF NOT EXISTS mods (
      name TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL,
      version TEXT
    );

    CREATE TABLE IF NOT EXISTS import_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS nomes_locais (
      locale TEXT NOT NULL,
      secao TEXT NOT NULL,
      nome TEXT NOT NULL,
      valor TEXT NOT NULL,
      PRIMARY KEY (locale, secao, nome)
    );
  `)

  return database
}
