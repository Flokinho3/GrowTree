import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { getFactorioScriptOutputPath, openDatabase } from './database.js'

const database = openDatabase()
const scriptOutputPath = path.resolve(getFactorioScriptOutputPath())
const port = Number(process.env.API_PORT || 3001)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('API_PORT must be an integer between 1 and 65535.')
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(value))
}

function readMetadata() {
  return Object.fromEntries(
    database.prepare('SELECT key, value FROM import_metadata').all().map(({ key, value }) => [key, value]),
  )
}

function serializePrototype(row) {
  return {
    type: row.type,
    name: row.name,
    localizedName: row.localized_name,
    localizedDescription: row.localized_description,
    iconPath: row.icon_path,
    iconUrl: row.icon_file
      ? `/api/icons/${encodeURIComponent(row.type)}/${encodeURIComponent(row.name)}`
      : null,
    iconNamespace: row.icon_namespace,
    data: JSON.parse(row.prototype_json),
  }
}

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

function handleIconRequest(response, type, name) {
  const prototype = database
    .prepare('SELECT icon_file FROM prototypes WHERE type = ? AND name = ?')
    .get(type, name)

  if (!prototype?.icon_file) {
    sendJson(response, 404, { error: 'Icon not found for this prototype.' })
    return
  }

  const iconPath = path.resolve(scriptOutputPath, ...prototype.icon_file.split('/'))
  if (!iconPath.startsWith(`${scriptOutputPath}${path.sep}`) || !existsSync(iconPath)) {
    sendJson(response, 404, { error: 'Exported icon file is missing. Run the Factorio dump again.' })
    return
  }

  response.writeHead(200, {
    'content-type': 'image/png',
    'content-length': statSync(iconPath).size,
    'cache-control': 'public, max-age=60',
  })
  createReadStream(iconPath).pipe(response)
}

function handleRequest(request, response) {
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Only GET requests are supported.' })
    return
  }

  const url = new URL(request.url, 'http://127.0.0.1')
  const segments = url.pathname.split('/').filter(Boolean)

  if (url.pathname === '/api/health') {
    const metadata = readMetadata()
    const count = database.prepare('SELECT COUNT(*) AS count FROM prototypes').get().count
    sendJson(response, 200, {
      status: 'ok',
      imported: count > 0,
      prototypes: count,
      importedAt: metadata.imported_at || null,
      factorioVersion: metadata.factorio_version || null,
      locale: metadata.locale || null,
    })
    return
  }

  if (url.pathname === '/api/types') {
    const types = database
      .prepare('SELECT type, COUNT(*) AS count FROM prototypes GROUP BY type ORDER BY type')
      .all()
    sendJson(response, 200, { types })
    return
  }

  if (url.pathname === '/api/mods') {
    const mods = database
      .prepare('SELECT name, enabled, version FROM mods ORDER BY name')
      .all()
      .map((mod) => ({ ...mod, enabled: Boolean(mod.enabled) }))
    sendJson(response, 200, { mods })
    return
  }

  if (url.pathname === '/api/prototypes') {
    const type = url.searchParams.get('type')
    const search = url.searchParams.get('q')?.trim()
    const limit = Number(url.searchParams.get('limit') || 50)
    const offset = Number(url.searchParams.get('offset') || 0)

    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      sendJson(response, 400, { error: 'limit must be an integer between 1 and 200.' })
      return
    }
    if (!Number.isInteger(offset) || offset < 0) {
      sendJson(response, 400, { error: 'offset must be a non-negative integer.' })
      return
    }

    const filters = []
    const parameters = []
    if (type) {
      filters.push('type = ?')
      parameters.push(type)
    }
    if (search) {
      filters.push('(name LIKE ? COLLATE NOCASE OR localized_name LIKE ? COLLATE NOCASE)')
      parameters.push(`%${search}%`, `%${search}%`)
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : ''
    const total = database
      .prepare(`SELECT COUNT(*) AS count FROM prototypes ${where}`)
      .get(...parameters).count
    const rows = database
      .prepare(`
        SELECT type, name, localized_name, localized_description,
          icon_path, icon_file, icon_namespace, prototype_json
        FROM prototypes ${where}
        ORDER BY localized_name COLLATE NOCASE, name
        LIMIT ? OFFSET ?
      `)
      .all(...parameters, limit, offset)

    sendJson(response, 200, {
      total,
      limit,
      offset,
      prototypes: rows.map(serializePrototype),
    })
    return
  }

  if (segments[0] === 'api' && segments[1] === 'prototypes' && segments.length === 4) {
    const type = decodeSegment(segments[2])
    const name = decodeSegment(segments[3])
    if (type === null || name === null) {
      sendJson(response, 400, { error: 'Prototype path contains invalid encoding.' })
      return
    }

    const row = database
      .prepare(`
        SELECT type, name, localized_name, localized_description,
          icon_path, icon_file, icon_namespace, prototype_json
        FROM prototypes WHERE type = ? AND name = ?
      `)
      .get(type, name)

    if (!row) {
      sendJson(response, 404, { error: 'Prototype not found.' })
      return
    }

    sendJson(response, 200, { prototype: serializePrototype(row) })
    return
  }

  if (segments[0] === 'api' && segments[1] === 'icons' && segments.length === 4) {
    const type = decodeSegment(segments[2])
    const name = decodeSegment(segments[3])
    if (type === null || name === null) {
      sendJson(response, 400, { error: 'Icon path contains invalid encoding.' })
      return
    }

    handleIconRequest(response, type, name)
    return
  }

  sendJson(response, 404, { error: 'API route not found.' })
}

const server = createServer((request, response) => {
  try {
    handleRequest(request, response)
  } catch (error) {
    console.error('API request failed:', error)
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'Internal API error.' })
    } else {
      response.destroy(error)
    }
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Factorio SQLite API listening at http://127.0.0.1:${port}`)
})
