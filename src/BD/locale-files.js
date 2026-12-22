import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

// Lê os arquivos de tradução que o próprio jogo instala (data/<mod>/locale/<idioma>/*.cfg).
// Retorna { idioma: { 'item-name': { 'iron-plate': 'Placa de ferro' }, ... } } só com as seções "-name".
export function lerLocalesDoJogo(instalacao) {
  const dados = path.join(instalacao, 'data')
  const locales = {}
  if (!existsSync(dados)) return locales

  for (const mod of readdirSync(dados)) {
    const raiz = path.join(dados, mod, 'locale')
    if (!existsSync(raiz) || !statSync(raiz).isDirectory()) continue

    for (const idioma of readdirSync(raiz)) {
      const pasta = path.join(raiz, idioma)
      if (!statSync(pasta).isDirectory()) continue
      const alvo = (locales[idioma] ||= {})

      for (const arquivo of readdirSync(pasta).filter(f => f.endsWith('.cfg'))) {
        let secao = null
        for (const linha of readFileSync(path.join(pasta, arquivo), 'utf8').split(/\r?\n/)) {
          const t = linha.trim()
          if (!t || t.startsWith(';') || t.startsWith('#')) continue
          const cab = t.match(/^\[(.+)\]$/)
          if (cab) { secao = cab[1].endsWith('-name') ? cab[1] : null; continue }
          if (!secao) continue
          const i = t.indexOf('=')
          if (i < 1) continue
          const chave = t.slice(0, i).trim(), valor = t.slice(i + 1).trim()
          ;(alvo[secao] ||= {})[chave] = valor // um mod posterior pode sobrescrever o nome
        }
      }
    }
  }
  return locales
}
