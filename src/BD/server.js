import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { getFactorioScriptOutputPath, getFactorioUserDataPath, openDatabase } from './database.js'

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

// Monta, a partir do BD, o que a fábrica precisa: máquinas, recursos extraíveis e receitas.
// Cada resultado de uma receita vira uma opção separada, para o jogador escolher só um.
const MAQUINAS_EXTRACAO = ['mining-drill', 'offshore-pump']
const MAQUINAS_FABRICACAO = ['assembling-machine', 'furnace']
const quantia = x => x.amount ?? (x.amount_min != null && x.amount_max != null ? (x.amount_min + x.amount_max) / 2 : 1)
// Listas vazias chegam do Lua como {} em vez de []
const normaliza = (lista, tipoPadrao = 'item') => (Array.isArray(lista) ? lista : []).map(x => ({
  nome: x.name, tipo: x.type || tipoPadrao, quantia: quantia(x) * (x.probability ?? 1),
}))

// Idioma: o do jogo primeiro (os nomes são do jogo); se o jogo não tiver tradução, o do navegador; senão inglês.
function idiomaDoJogo() {
  const cfg = path.join(getFactorioUserDataPath(), 'config', 'config.ini')
  let valor = existsSync(cfg) ? readFileSync(cfg, 'utf8').match(/^\s*locale\s*=\s*([^\r\n;]+)/mi)?.[1]?.trim() : null
  if (!valor || valor.toLowerCase() === 'auto') valor = Intl.DateTimeFormat().resolvedOptions().locale // "auto" segue o sistema
  return valor
}
function escolherIdioma(pedidoNavegador) {
  const disponiveis = database.prepare('SELECT DISTINCT locale FROM nomes_locais').all().map(r => r.locale)
  const achar = tag => {
    if (!tag) return null
    const t = tag.toLowerCase(), lingua = t.split('-')[0]
    return disponiveis.find(d => d.toLowerCase() === t) || disponiveis.find(d => d.toLowerCase().split('-')[0] === lingua) || null
  }
  return achar(idiomaDoJogo()) || achar(pedidoNavegador) || 'en'
}
const cacheNomes = new Map()
function nomesDoIdioma(idioma) {
  if (!cacheNomes.has(idioma)) {
    const mapa = new Map()
    for (const r of database.prepare('SELECT secao, nome, valor FROM nomes_locais WHERE locale = ?').all(idioma)) mapa.set(`${r.secao}|${r.nome}`, r.valor)
    cacheNomes.set(idioma, mapa)
  }
  return cacheNomes.get(idioma)
}

const cacheFabrica = new Map()
function buildFabrica(pedidoNavegador) {
  const idioma = escolherIdioma(pedidoNavegador)
  if (cacheFabrica.has(idioma)) return cacheFabrica.get(idioma)
  const loc = nomesDoIdioma(idioma)
  const nomeLocal = (nome, secoes) => {
    for (const s of secoes) { const v = loc.get(`${s}|${nome}`); if (v) return v }
    return null
  }
  const json = row => JSON.parse(row.prototype_json)
  const nomesItens = new Map()
  const itemPorNome = database.prepare("SELECT type, localized_name FROM prototypes WHERE type IN ('item', 'fluid') AND name = ?")
  const referencia = nome => {
    if (!nomesItens.has(nome)) {
      const r = itemPorNome.get(nome)
      const fluido = r?.type === 'fluid'
      const secoes = fluido ? ['fluid-name', 'item-name'] : ['item-name', 'entity-name', 'fluid-name']
      nomesItens.set(nome, { nome: nomeLocal(nome, secoes) || r?.localized_name || nome, tipo: fluido ? 'fluid' : 'item' })
    }
    return nomesItens.get(nome)
  }

  const maquinas = database
    .prepare(`SELECT type, name, localized_name, prototype_json FROM prototypes WHERE type IN (${[...MAQUINAS_EXTRACAO, ...MAQUINAS_FABRICACAO].map(() => '?').join(',')})`)
    .all(...MAQUINAS_EXTRACAO, ...MAQUINAS_FABRICACAO)
    .map(r => {
      const d = json(r)
      const extracao = MAQUINAS_EXTRACAO.includes(r.type)
      const vel = r.type === 'offshore-pump' ? 1 : extracao ? d.mining_speed ?? 1 : d.crafting_speed ?? 1
      const categorias = r.type === 'offshore-pump' ? ['water'] : extracao ? d.resource_categories || [] : d.crafting_categories || []
      return { chave: r.name, nome: nomeLocal(r.name, ['entity-name', 'item-name']) || r.localized_name || r.name, extracao, vel, categorias, ico: r.name, pumping: d.pumping_speed }
    })
    // Espectadores de capturas não são máquinas de fábrica
    // Reciclagem e capturas não são rotas de produção da fábrica
    .filter(m => !m.categorias.some(c => ['captive-spawner-process', 'recycling'].includes(c)))

  // Recursos extraíveis; a bomba costeira entrega água como um recurso à parte
  const recursos = database.prepare("SELECT name, localized_name, prototype_json FROM prototypes WHERE type = 'resource'").all().map(r => {
    const d = json(r), m = d.minable || {}
    const produtos = m.results ? normaliza(m.results, 'item') : [{ nome: m.result || r.name, tipo: 'item', quantia: m.count ?? 1 }]
    return { nome: r.name, categoria: d.category || 'basic-solid', tempo: m.mining_time ?? 1, produtos }
  })
  const bomba = maquinas.find(m => m.chave === 'offshore-pump')
  if (bomba?.pumping) recursos.push({ nome: 'water', categoria: 'water', tempo: 1, produtos: [{ nome: 'water', tipo: 'fluid', quantia: bomba.pumping * 60 }] })

  // Factorio 2.0 usa "categories" (lista); receitas sem o campo são de "crafting"
  const receitas = database.prepare("SELECT name, localized_name, prototype_json FROM prototypes WHERE type = 'recipe'").all()
    .map(r => ({ r, d: json(r) }))
    .filter(({ d }) => d.hidden !== true)
    .map(({ r, d }) => {
      const resultados = d.results ? normaliza(d.results) : d.result ? [{ nome: d.result, tipo: 'item', quantia: d.result_count ?? 1 }] : []
      return {
        nome: r.name, nomeLocal: nomeLocal(r.name, ['recipe-name', 'item-name']) || r.localized_name || r.name,
        categorias: d.categories ?? (d.category ? [d.category] : ['crafting']),
        energia: d.energy_required ?? 0.5, ingredientes: normaliza(d.ingredients), resultados,
      }
    })

  for (const x of [...recursos.flatMap(r => r.produtos), ...receitas.flatMap(r => [...r.ingredientes, ...r.resultados])]) referencia(x.nome)
  for (const r of recursos) referencia(r.nome)
  for (const m of maquinas) referencia(m.chave)

  const pronto = { idioma, idiomaDoJogo: idiomaDoJogo(), maquinas, recursos, receitas, itens: Object.fromEntries(nomesItens) }
  cacheFabrica.set(idioma, pronto)
  return pronto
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

  if (url.pathname === '/api/fabrica') {
    sendJson(response, 200, buildFabrica(url.searchParams.get('idioma')))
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
