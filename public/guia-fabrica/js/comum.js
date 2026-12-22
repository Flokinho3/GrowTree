// Funções usadas por todas as páginas: ícones, busca, cálculo e desenho da tree.
const POR_ID = Object.fromEntries(ITENS.map(i => [i.id, i]));
const $ = s => document.querySelector(s);
const fmt = n => n > 0 && n < 0.01 ? '<0,01' : n.toLocaleString('pt-BR', { maximumFractionDigits: n >= 10 ? 1 : 2 });
const fmtTempo = s => s >= 90 ? fmt(s / 60) + ' min' : fmt(s) + ' s';
// Segundos para 1 unidade em uma única máquina
const tempoUnidade = i => i.tempo / PRODUTORES[i.maq].vel / (i.rende || 1);
const ehFluido = i => i.img[0] === 'fluido';
const usadoEm = id => ITENS.filter(i => i.receita && id in i.receita);

function guardar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {} }
function ler(chave) { try { return JSON.parse(localStorage.getItem(chave)); } catch { return null; } }

const FORMAS = {
  minerio: c => `<path fill="${c}" d="M5 24l3-9 7-3 5 5-1 8zM17 14l5-7 6 4 1 9-8 4z"/><path fill="#fff" opacity=".3" d="M8 15l7-3 2 3-6 2zM22 7l6 4-5 2z"/>`,
  fluido: c => `<path fill="${c}" d="M16 3c5 8 9 12 9 17a9 9 0 0 1-18 0c0-5 4-9 9-17z"/><path fill="none" stroke="#fff" stroke-width="2" opacity=".5" d="M11 20a5 5 0 0 0 4 5"/>`,
  placa: c => `<path fill="#0005" d="M3 22l8-10h18l-8 13H3z"/><path fill="${c}" d="M3 19L11 8h18l-8 11z"/><path fill="${c}" d="M3 19h18v4H3z" style="filter:brightness(.7)"/><path fill="#fff" opacity=".35" d="M8 16l5-6h6l-5 6z"/>`,
  bloco: c => `<path fill="${c}" d="M16 4l11 6-11 6L5 10z"/><path fill="${c}" style="filter:brightness(.75)" d="M5 10l11 6v12L5 22z"/><path fill="${c}" style="filter:brightness(.55)" d="M27 10l-11 6v12l11-6z"/>`,
  engrenagem: c => `<g fill="${c}">${[0, 45, 90, 135].map(a => `<rect x="13" y="3" width="6" height="26" rx="1" transform="rotate(${a} 16 16)"/>`).join('')}<circle cx="16" cy="16" r="9.5"/></g><circle cx="16" cy="16" r="4" fill="#2b2a2b"/>`,
  cano: c => `<path fill="none" stroke="${c}" stroke-width="8" d="M4 11h11a6 6 0 0 1 6 6v11"/><path fill="none" stroke="#fff" stroke-width="2" opacity=".4" d="M4 9h12a7 7 0 0 1 7 7v12"/>`,
  fio: c => `<g fill="none" stroke="${c}" stroke-width="3"><ellipse cx="16" cy="10" rx="10" ry="4"/><ellipse cx="16" cy="16" rx="10" ry="4"/><ellipse cx="16" cy="22" rx="10" ry="4"/></g>`,
  circuito: c => `<rect x="4" y="6" width="24" height="20" rx="2" fill="${c}"/><rect x="11" y="11" width="10" height="9" fill="#262526"/><path stroke="#f2dd9a" stroke-width="1.6" fill="none" d="M4 12h7M4 19h7M21 13h7M21 18h4v8M14 20v6M17 11V6"/>`,
  motor: c => `<rect x="5" y="12" width="20" height="13" rx="2" fill="${c}"/><rect x="8" y="6" width="5" height="7" fill="#aeb6ba"/><rect x="16" y="6" width="5" height="7" fill="#aeb6ba"/><rect x="25" y="16" width="4" height="5" fill="#aeb6ba"/>`,
  frasco: c => `<path fill="#dfe8ea" opacity=".45" d="M12 3h8v8l7 14a3 3 0 0 1-3 4H8a3 3 0 0 1-3-4l7-14z"/><path fill="${c}" d="M9.5 17h13l4 8a3 3 0 0 1-3 4h-15a3 3 0 0 1-3-4z"/><rect x="11" y="2" width="10" height="3" fill="#aeb6ba"/>`,
  esteira: c => `<rect x="3" y="8" width="26" height="16" fill="#4c4b4c"/><path fill="none" stroke="${c}" stroke-width="3" d="M7 11l5 5-5 5M14 11l5 5-5 5M21 11l5 5-5 5"/>`,
  braco: c => `<rect x="9" y="23" width="14" height="6" fill="#77797a"/><path fill="none" stroke="${c}" stroke-width="4" d="M16 23l-7-10 14-6"/><path fill="none" stroke="#ccc" stroke-width="2" d="M23 3v8h5"/>`,
  maquina: c => `<rect x="4" y="7" width="24" height="21" rx="2" fill="${c}"/><rect x="4" y="22" width="24" height="6" fill="#0004"/><circle cx="16" cy="16" r="6" fill="#2b2a2b"/><circle cx="16" cy="16" r="3" fill="${c}"/><rect x="7" y="3" width="5" height="5" fill="#88908f"/>`,
};
document.addEventListener('error', e => {
  if (!e.target.matches?.('img.icone-jogo')) return;
  e.target.hidden = true;
  if (e.target.nextElementSibling) e.target.nextElementSibling.hidden = false;
}, true);
const icone = i => {
  const tipo = ehFluido(i) ? 'fluid' : 'item';
  return `<img class="ico icone-jogo" src="/api/icons/${tipo}/${encodeURIComponent(i.id)}" alt="" loading="lazy"><svg class="ico" viewBox="0 0 32 32" aria-hidden="true" hidden>${FORMAS[i.img[0]](i.img[1])}</svg>`;
};
const slot = i => `<span class="slot">${icone(i)}</span>`;
// Ícone real da máquina (entidade do Factorio); se faltar no banco, mostra um desenho genérico
const slotMaquina = p => `<span class="slot"><img class="ico icone-jogo" src="/api/icons/item/${p.ico}" alt="" loading="lazy"><svg class="ico" viewBox="0 0 32 32" aria-hidden="true" hidden>${FORMAS.engrenagem('#8b9196')}</svg></span>`;
const seloDLC = i => i.dlc ? '<span class="dlc">DLC</span>' : '';

// ---------- Busca (barra do topo) ----------
const limpar = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function buscar(texto) {
  const q = limpar(texto.trim());
  if (!q) return [];
  return ITENS.map(i => {
    const nome = limpar(i.nome);
    const nota = nome.startsWith(q) ? 3 : nome.includes(q) ? 2 : i.id.includes(q) || i.tags.some(t => limpar(t).includes(q)) ? 1 : 0;
    return [nota, i];
  }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function ligarBusca() {
  const campo = $('#busca'), lista = $('#resultados');
  let atual = 0, achados = [];
  const pintar = () => {
    lista.hidden = !campo.value.trim();
    lista.innerHTML = achados.length
      ? achados.slice(0, 7).map((i, n) => `<a href="tree.html#${i.id}" class="${n === atual ? 'foco' : ''}">${slot(i)}<span><b>${i.nome}</b><small>${i.tags.join(', ')}</small></span>${seloDLC(i)}</a>`).join('')
      : '<p>Nenhum item com esse nome ou tag no banco de exemplo.</p>';
  };
  campo.addEventListener('input', () => { achados = buscar(campo.value); atual = 0; pintar(); });
  campo.addEventListener('keydown', e => {
    const max = Math.min(achados.length, 7);
    if (e.key === 'Escape') { lista.hidden = true; return; }
    if (!max) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); atual = (atual + (e.key === 'ArrowDown' ? 1 : max - 1)) % max; pintar(); }
    if (e.key === 'Enter') { e.preventDefault(); lista.querySelectorAll('a')[atual].click(); }
  });
  lista.addEventListener('click', e => { if (e.target.closest('a')) { lista.hidden = true; campo.value = ''; achados = []; } });
  document.addEventListener('click', e => { if (!e.target.closest('.busca')) lista.hidden = true; });
}
ligarBusca();

// ---------- Tree ----------
// Cada nó guarda quanto é preciso para fazer 1 unidade do produto final.
function montarArvore(raiz) {
  const nos = []; let folha = 0, fundo = 0;
  (function visitar(id, prof, pai, qtd) {
    const item = POR_ID[id], no = { item, prof, pai, qtd };
    nos.push(no); fundo = Math.max(fundo, prof);
    const filhos = Object.entries(item.receita || {}).map(([f, q]) => visitar(f, prof + 1, no, qtd * q / (item.rende || 1)));
    no.linha = filhos.length ? (filhos[0].linha + filhos.at(-1).linha) / 2 : folha++;
    return no;
  })(raiz, 0, null, 1);
  return { nos, folhas: folha, fundo };
}

// Desenha da base (esquerda) até o produto (direita). Sólidos em esteira, fluidos em cano.
function desenharArvore(alvo, raiz, { botao = false } = {}) {
  const L = 140, G = 80, H = 72, M = 16, passo = L + G;
  const { nos, folhas, fundo } = montarArvore(raiz);
  // Cada nível ocupa duas colunas: a máquina (à esquerda) e o item (à direita)
  const larg = 2 * M + passo * (2 * fundo + 1) + L, alt = Math.max(folhas * H, 120) + 2 * M;
  const folga = (alt - 2 * M - folhas * H) / 2;
  for (const n of nos) { n.x = M + passo + 2 * (fundo - n.prof) * passo; n.y = M + folga + n.linha * H + H / 2; }
  // Máquinas: ficam à esquerda do item que fabricam, na mesma linha
  const maquinas = nos.filter(n => PRODUTORES[n.item.maq]).map(n => ({ n, p: PRODUTORES[n.item.maq], x: n.x - passo }));
  const entrada = n => (PRODUTORES[n.item.maq] ? n.x - passo : n.x);
  // Encolhe um pouco para caber na tela; abaixo de 80% vira rolagem lateral
  const escala = Math.min(1, Math.max(0.8, (alvo.clientWidth - 2) / larg));
  const ligacoes = nos.filter(n => n.pai);
  const via = n => `M${n.x + L} ${n.y}H${entrada(n.pai) - 20}V${n.pai.y}H${entrada(n.pai)}`;
  const ponte = n => `M${n.x - passo + L} ${n.y}H${n.x}`;
  alvo.innerHTML = `<div class="planta" style="width:${larg}px;height:${alt}px;zoom:${escala}">
    <svg width="${larg}" height="${alt}" aria-hidden="true">
      ${ligacoes.map(n => `<path class="leito ${ehFluido(n.item) ? 'cano' : ''}" d="${via(n)}"/>`).join('')}
      ${maquinas.map(({ n }) => `<path class="leito ${ehFluido(n.item) ? 'cano' : ''}" d="${ponte(n)}"/>`).join('')}
      ${ligacoes.map(n => `<path class="fluxo ${ehFluido(n.item) ? 'cano' : ''}" data-id="${n.item.id}" ${ehFluido(n.item) ? `style="--cor:${n.item.img[1]}"` : ''} d="${via(n)}"/>`).join('')}
      ${maquinas.map(({ n }) => `<path class="fluxo ${ehFluido(n.item) ? 'cano' : ''}" d="${ponte(n)}"/>`).join('')}
      ${ligacoes.map(n => `<text x="${(n.x + L + entrada(n.pai)) / 2}" y="${n.y - 12}">${fmt(n.qtd)}× · ${fmtTempo(n.qtd * tempoUnidade(n.item))}</text>`).join('')}
    </svg>
    ${maquinas.map(({ n, p, x }) => `<div class="no maq" title="${p.nome}" style="left:${x}px;top:${n.y - 32}px;width:${L}px">${slotMaquina(p)}<span>${p.nome}<small>Velocidade ${fmt(p.vel)}×</small></span></div>`).join('')}
    ${[...nos].sort((a, b) => b.prof - a.prof).map(n => {
      const attrs = `class="no ${n.prof ? '' : 'final'}" data-id="${n.item.id}" data-prof="${n.prof}" style="left:${n.x}px;top:${n.y - 32}px;width:${L}px"`;
      const miolo = `${slot(n.item)}<span>${n.item.nome}</span>`;
      return botao ? `<button type="button" ${attrs}>${miolo}</button>` : `<a href="tree.html#${n.item.id}" ${attrs}>${miolo}</a>`;
    }).join('')}</div>`;
  return { nos, fundo };
}
