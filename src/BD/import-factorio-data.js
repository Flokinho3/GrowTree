import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { getFactorioScriptOutputPath, getFactorioUserDataPath, openDatabase } from './database.js'

const itemPrototypeTypes = new Set([
  'ammo',
  'armor',
  'blueprint',
  'blueprint-book',
  'capsule',
  'copy-paste-tool',
  'deconstruction-item',
  'gun',
  'item-with-entity-data',
  'module',
  'repair-tool',
  'rail-planner',
  'selection-tool',
  'space-platform-starter-pack',
  'spidertron-remote',
  'upgrade-item',
])

function readJson(filePath, description) {
  if (!existsSync(filePath)) {
    throw new Error(`Missing ${description}: ${filePath}`)
  }

  return JSON.parse(readFileSync(filePath, 'utf8'))
}

function collectPngFiles(directory, relativeDirectory = '') {
  const files = []

  for (const entry of readdirSync(path.join(directory, relativeDirectory), { withFileTypes: true })) {
    const relativePath = path.join(relativeDirectory, entry.name)

    if (entry.isDirectory()) {
      files.push(...collectPngFiles(directory, relativePath))
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.png')) {
      files.push(relativePath.split(path.sep).join('/'))
    }
  }

  return files
}

function getIconSources(prototype) {
  const icons = [prototype.icon, ...(Array.isArray(prototype.icons) ? prototype.icons : [])]
  return icons
    .map((icon) => {
      if (typeof icon === 'string') return icon
      if (icon && typeof icon === 'object') return icon.filename || icon.icon || null
      return null
    })
    .filter(Boolean)
}

function getIconPath(prototypeType, prototypeName, prototype, filesByName) {
  const iconSources = getIconSources(prototype)
  if (iconSources.length === 0) return null

  const groups = [prototypeType]
  if (prototypeType.endsWith('-achievement')) groups.push('achievement')
  if (prototypeType === 'planet') groups.push('space-location')
  if (itemPrototypeTypes.has(prototypeType)) groups.push('item')
  groups.push('entity', 'item')

  const names = [
    prototypeName,
    ...iconSources.map((icon) => path.posix.basename(icon, path.posix.extname(icon))),
  ]

  for (const name of names) {
    const matches = filesByName.get(name.toLowerCase()) || []
    const match = matches.find((file) => groups.includes(file.split('/')[0]))
    if (match) return match
  }

  return null
}

function getLocaleGroups(type, availableGroups) {
  const groups = [type]
  if (type.endsWith('-achievement')) groups.push('achievement')
  if (type === 'planet') groups.push('space-location')
  if (itemPrototypeTypes.has(type)) groups.push('item')
  if (availableGroups.has('entity')) groups.push('entity')
  return [...new Set(groups)]
}

function getLocaleValue(localeGroups, type, name, property) {
  for (const group of getLocaleGroups(type, localeGroups)) {
    const value = localeGroups.get(group)?.[property]?.[name]
    if (typeof value === 'string' && value) return value
  }

  for (const locale of localeGroups.values()) {
    const value = locale[property]?.[name]
    if (typeof value === 'string' && value) return value
  }

  return null
}

function readLocaleGroups(outputPath) {
  const files = readdirSync(outputPath).filter((file) => file.endsWith('-locale.json'))
  const groups = new Map()

  for (const file of files) {
    const group = file.slice(0, -'-locale.json'.length)
    groups.set(group, readJson(path.join(outputPath, file), 'prototype locale dump'))
  }

  if (groups.size === 0) {
    throw new Error(`No prototype locale files found in ${outputPath}. Run Factorio with --dump-prototype-locale first.`)
  }

  return groups
}

function readEnabledMods(userDataPath) {
  const modListPath = path.join(userDataPath, 'mods', 'mod-list.json')
  if (!existsSync(modListPath)) return []

  const modList = readJson(modListPath, 'Factorio mod list')
  const modDirectory = path.dirname(modListPath)
  const installedFiles = readdirSync(modDirectory)

  return (modList.mods || []).map((mod) => {
    const prefix = `${mod.name}_`
    const archive = installedFiles.find(
      (file) => file.toLowerCase().startsWith(prefix.toLowerCase()) && file.toLowerCase().endsWith('.zip'),
    )
    const version = archive ? archive.slice(prefix.length, -'.zip'.length) : null

    return {
      name: mod.name,
      enabled: Boolean(mod.enabled),
      version,
    }
  })
}

function readFactorioVersion(userDataPath) {
  const logPath = path.join(userDataPath, 'factorio-current.log')
  if (!existsSync(logPath)) return null

  const log = readFileSync(logPath, 'utf8')
  const version = log.match(/Factorio ([\d.]+) \(build (\d+)/)
  return version ? `${version[1]} (build ${version[2]})` : null
}

function readConfiguredLocale(userDataPath) {
  const configPath = path.join(userDataPath, 'config', 'config.ini')
  if (!existsSync(configPath)) return null

  const config = readFileSync(configPath, 'utf8')
  return config.match(/^\s*locale\s*=\s*([^\r\n;]+)/mi)?.[1]?.trim() || null
}

function findIconNamespace(iconPath) {
  return iconPath?.match(/^__([^/]+)__\//)?.[1] || null
}

// Guarda o nome de cada protótipo em cada idioma do jogo (tabela nomes_locais)
function importarNomesLocais(database, outputPath) {
  const arquivo = path.join(outputPath, 'locales.json')
  if (!existsSync(arquivo)) {
    console.warn('locales.json não encontrado: rode npm run dump:factorio para gerar as traduções.')
    return
  }
  const locales = readJson(arquivo, 'Factorio locales dump')
  const insere = database.prepare('INSERT OR REPLACE INTO nomes_locais (locale, secao, nome, valor) VALUES (?, ?, ?, ?)')
  database.exec('BEGIN')
  database.exec('DELETE FROM nomes_locais')
  let total = 0
  for (const [locale, secoes] of Object.entries(locales)) {
    for (const [secao, nomes] of Object.entries(secoes)) {
      for (const [nome, valor] of Object.entries(nomes)) {
        insere.run(locale, secao, nome, valor)
        total++
      }
    }
  }
  database.exec('COMMIT')
  console.log(`Nomes em ${Object.keys(locales).length} idiomas: ${total} registros.`)
}

function importFactorioData() {
  const userDataPath = getFactorioUserDataPath()
  const outputPath = getFactorioScriptOutputPath()
  const rawDataPath = path.join(outputPath, 'data-raw-dump.json')
  const rawData = readJson(rawDataPath, 'Factorio data dump')
  const localeGroups = readLocaleGroups(outputPath)
  const iconFiles = collectPngFiles(outputPath)
  const filesByName = new Map()

  for (const file of iconFiles) {
    const name = path.posix.basename(file, '.png').toLowerCase()
    const matches = filesByName.get(name) || []
    matches.push(file)
    filesByName.set(name, matches)
  }

  const mods = readEnabledMods(userDataPath)
  const factorioVersion = readFactorioVersion(userDataPath)
  const configuredLocale = readConfiguredLocale(userDataPath)
  const database = openDatabase()
  let prototypeCount = 0
  let iconCount = 0

  try {
    database.exec('BEGIN IMMEDIATE')
    database.exec('DELETE FROM prototypes; DELETE FROM mods; DELETE FROM import_metadata;')

    const insertPrototype = database.prepare(`
      INSERT INTO prototypes (
        type, name, localized_name, localized_description,
        icon_path, icon_file, icon_namespace, prototype_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertMod = database.prepare(
      'INSERT INTO mods (name, enabled, version) VALUES (?, ?, ?)',
    )

    for (const [type, prototypes] of Object.entries(rawData)) {
      if (!prototypes || typeof prototypes !== 'object' || Array.isArray(prototypes)) continue

      for (const [name, prototype] of Object.entries(prototypes)) {
        if (!prototype || typeof prototype !== 'object' || Array.isArray(prototype)) continue

        const iconPath = getIconSources(prototype)[0] || null
        const iconFile = getIconPath(type, name, prototype, filesByName)
        const localizedName = getLocaleValue(localeGroups, type, name, 'names')
        const localizedDescription = getLocaleValue(localeGroups, type, name, 'descriptions')

        insertPrototype.run(
          type,
          name,
          localizedName,
          localizedDescription,
          iconPath,
          iconFile,
          findIconNamespace(iconPath),
          JSON.stringify(prototype),
        )

        prototypeCount += 1
        if (iconFile) iconCount += 1
      }
    }

    for (const mod of mods) {
      insertMod.run(mod.name, mod.enabled ? 1 : 0, mod.version)
    }

    const metadata = {
      imported_at: new Date().toISOString(),
      factorio_version: factorioVersion || '',
      locale: configuredLocale || '',
      prototype_count: String(prototypeCount),
      icon_count: String(iconCount),
      mods: JSON.stringify(mods),
    }
    const insertMetadata = database.prepare(
      'INSERT INTO import_metadata (key, value) VALUES (?, ?)',
    )

    for (const [key, value] of Object.entries(metadata)) {
      insertMetadata.run(key, value)
    }

    database.exec('COMMIT')
    importarNomesLocais(database, outputPath)
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  } finally {
    database.close()
  }

  console.log(
    `Imported ${prototypeCount} prototypes and ${iconCount} icons from ${mods.filter((mod) => mod.enabled).length} enabled mods into data/factorio.sqlite.`,
  )
}

importFactorioData()
