const paginaInicial = 0
const limite = 50
let tipoAtual = ''
let buscaAtual = ''
let deslocamento = paginaInicial
let total = 0
let prototipos = []
let sequenciaTabela = 0
let temporizadorBusca
let temporizadorCabecalho

const elemento = (seletor) => document.querySelector(seletor)

async function consultarApi(url) {
  const resposta = await fetch(url)
  const resultado = await resposta.json()
  if (!resposta.ok) throw new Error(resultado.error || `Falha HTTP ${resposta.status}`)
  return resultado
}

function adicionarIcone(conteudo, prototype, classe = 'icone-jogo') {
  if (!prototype.iconUrl) return

  const imagem = document.createElement('img')
  imagem.className = classe
  imagem.src = prototype.iconUrl
  imagem.alt = ''
  imagem.loading = 'lazy'
  conteudo.append(imagem)
}

function mostrarDetalhe(prototype) {
  const detalhe = elemento('#detalhe')
  detalhe.replaceChildren()

  const cabecalho = document.createElement('div')
  cabecalho.className = 'cabeca'
  const slot = document.createElement('span')
  slot.className = 'slot'
  adicionarIcone(slot, prototype)
  const titulo = document.createElement('div')
  const nome = document.createElement('h2')
  nome.textContent = prototype.localizedName || prototype.name
  const tipo = document.createElement('small')
  tipo.textContent = `${prototype.type} · ${prototype.name}`
  titulo.append(nome, tipo)
  cabecalho.append(slot, titulo)
  detalhe.append(cabecalho)

  if (prototype.localizedDescription) {
    const descricao = document.createElement('p')
    descricao.className = 'nota'
    descricao.textContent = prototype.localizedDescription
    detalhe.append(descricao)
  }

  const origem = document.createElement('p')
  origem.className = 'nota'
  origem.style.marginTop = '10px'
  origem.textContent = `Ícone do jogo: ${prototype.iconNamespace || 'não informado'}`
  detalhe.append(origem)

  const tituloDados = document.createElement('h3')
  tituloDados.textContent = 'Protótipo completo'
  const dados = document.createElement('pre')
  dados.className = 'furo'
  dados.textContent = JSON.stringify(prototype.data, null, 2)
  detalhe.append(tituloDados, dados)
}

function criarLinha(prototype) {
  const linha = document.createElement('tr')
  linha.dataset.type = prototype.type
  linha.dataset.name = prototype.name

  const imagemCelula = document.createElement('td')
  const slot = document.createElement('span')
  slot.className = 'slot'
  adicionarIcone(slot, prototype, 'icone-jogo')
  imagemCelula.append(slot)

  const nomeCelula = document.createElement('td')
  const botao = document.createElement('button')
  botao.type = 'button'
  botao.textContent = prototype.localizedName || prototype.name
  nomeCelula.append(botao)

  const idCelula = document.createElement('td')
  idCelula.className = 'c-id'
  const codigo = document.createElement('code')
  codigo.textContent = prototype.name
  idCelula.append(codigo)

  const tipoCelula = document.createElement('td')
  tipoCelula.className = 'c-tipo'
  tipoCelula.textContent = prototype.type

  const iconeCelula = document.createElement('td')
  iconeCelula.className = 'c-icone'
  iconeCelula.textContent = prototype.iconNamespace || '—'

  linha.append(imagemCelula, nomeCelula, idCelula, tipoCelula, iconeCelula)
  return linha
}

function desenharPaginacao() {
  const inicio = total === 0 ? 0 : deslocamento + 1
  const fim = Math.min(deslocamento + limite, total)
  elemento('#pagina').textContent = `${inicio}–${fim} de ${total}`
  elemento('#anterior').disabled = deslocamento === 0
  elemento('#proximo').disabled = fim >= total
}

async function carregarPrototipos() {
  const requisicao = ++sequenciaTabela
  const parametros = new URLSearchParams({ limit: String(limite), offset: String(deslocamento) })
  if (tipoAtual) parametros.set('type', tipoAtual)
  if (buscaAtual) parametros.set('q', buscaAtual)

  const resultado = await consultarApi(`/api/prototypes?${parametros}`)
  if (requisicao !== sequenciaTabela) return

  total = resultado.total
  prototipos = resultado.prototypes
  const corpo = elemento('#corpo')
  corpo.replaceChildren(...prototipos.map(criarLinha))
  elemento('#conta').textContent = `${total.toLocaleString('pt-BR')} protótipos no SQLite.`
  desenharPaginacao()

  if (prototipos.length > 0) mostrarDetalhe(prototipos[0])
  else elemento('#detalhe').textContent = 'Nenhum protótipo encontrado.'
}

async function carregarTipos() {
  const { types } = await consultarApi('/api/types')
  const select = document.createElement('select')
  select.id = 'filtro-tipo'
  select.setAttribute('aria-label', 'Filtrar por tipo de protótipo')

  const todos = document.createElement('option')
  todos.value = ''
  todos.textContent = 'Todos os tipos'
  select.append(todos)

  for (const type of types) {
    const option = document.createElement('option')
    option.value = type.type
    option.textContent = `${type.type} (${type.count})`
    select.append(option)
  }

  const busca = document.createElement('input')
  busca.id = 'filtro-busca'
  busca.type = 'search'
  busca.placeholder = 'Filtrar por nome ou ID'
  busca.setAttribute('aria-label', 'Filtrar protótipos')
  elemento('#filtros').replaceChildren(busca, select)

  select.addEventListener('change', () => {
    tipoAtual = select.value
    deslocamento = paginaInicial
    carregarPrototipos().catch(mostrarErro)
  })
  busca.addEventListener('input', () => {
    clearTimeout(temporizadorBusca)
    temporizadorBusca = setTimeout(() => {
      buscaAtual = busca.value.trim()
      deslocamento = paginaInicial
      carregarPrototipos().catch(mostrarErro)
    }, 250)
  })
}

async function pesquisarCabecalho() {
  const campo = elemento('#busca')
  const resultados = elemento('#resultados')
  const termo = campo.value.trim()
  if (!termo) {
    resultados.hidden = true
    resultados.replaceChildren()
    return
  }

  const { prototypes } = await consultarApi(
    `/api/prototypes?${new URLSearchParams({ q: termo, limit: '7' })}`,
  )
  resultados.replaceChildren()

  if (prototypes.length === 0) {
    const aviso = document.createElement('p')
    aviso.textContent = 'Nenhum protótipo encontrado.'
    resultados.append(aviso)
  } else {
    for (const prototype of prototypes) {
      const link = document.createElement('a')
      link.href = '#'
      adicionarIcone(link, prototype)
      const texto = document.createElement('span')
      const nome = document.createElement('b')
      nome.textContent = prototype.localizedName || prototype.name
      const identificador = document.createElement('small')
      identificador.textContent = `${prototype.type} · ${prototype.name}`
      texto.append(nome, identificador)
      link.append(texto)
      link.addEventListener('click', (event) => {
        event.preventDefault()
        mostrarDetalhe(prototype)
        campo.value = ''
        resultados.hidden = true
      })
      resultados.append(link)
    }
  }

  resultados.hidden = false
}

function mostrarErro(error) {
  elemento('#conta').textContent = `Falha ao carregar o SQLite: ${error.message}`
  elemento('#corpo').replaceChildren()
  elemento('#detalhe').textContent = 'Inicie a API local com npm.cmd run api e tente novamente.'
}

elemento('#anterior').addEventListener('click', () => {
  deslocamento = Math.max(0, deslocamento - limite)
  carregarPrototipos().catch(mostrarErro)
})
elemento('#proximo').addEventListener('click', () => {
  if (deslocamento + limite < total) {
    deslocamento += limite
    carregarPrototipos().catch(mostrarErro)
  }
})
elemento('#corpo').addEventListener('click', (event) => {
  const linha = event.target.closest('tr[data-name]')
  if (!linha) return

  const prototype = prototipos.find(
    (item) => item.type === linha.dataset.type && item.name === linha.dataset.name,
  )
  if (!prototype) return

  elemento('#corpo').querySelectorAll('tr').forEach((row) => row.classList.toggle('sel', row === linha))
  mostrarDetalhe(prototype)
  if (innerWidth <= 900) elemento('#detalhe').scrollIntoView()
})
elemento('#busca').addEventListener('input', () => {
  clearTimeout(temporizadorCabecalho)
  temporizadorCabecalho = setTimeout(() => pesquisarCabecalho().catch(mostrarErro), 200)
})
document.addEventListener('click', (event) => {
  if (!event.target.closest('.busca')) elemento('#resultados').hidden = true
})

Promise.all([carregarTipos(), carregarPrototipos()]).catch(mostrarErro)
