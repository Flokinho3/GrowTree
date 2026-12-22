// Modelo do banco (API /api/fabrica), compartilhado pelas páginas da fábrica e da tree.
// Um processo é uma opção de máquina: extrair um recurso, ou fazer um resultado de uma receita.
let MAQ = {}, RECURSOS = [], ITEM = {}, PROC = [], PORMAQ = {};

function montarModelo(d) {
  for (const [nome, info] of Object.entries(d.itens)) ITEM[nome] = info;
  MAQ = Object.fromEntries(d.maquinas.map(m => [m.chave, m]));
  RECURSOS = d.recursos;
  PROC = [];
  for (const r of d.recursos) {
    for (const m of d.maquinas.filter(m => m.extracao && m.categorias.includes(r.categoria))) {
      for (const p of r.produtos) PROC.push({ id: `${m.chave}|${r.nome}|${p.nome}`, maq: m.chave, origem: r.nome, rotulo: nomeItem(r.nome), produz: p.nome, quantia: p.quantia, tempo: r.tempo, receita: null });
    }
  }
  for (const rec of d.receitas) {
    if (!rec.ingredientes.length) continue;
    const receita = Object.fromEntries(rec.ingredientes.map(i => [i.nome, i.quantia]));
    for (const m of d.maquinas.filter(m => !m.extracao && m.categorias.some(c => rec.categorias.includes(c)))) {
      for (const p of rec.resultados) PROC.push({ id: `${m.chave}|${rec.nome}|${p.nome}`, maq: m.chave, origem: rec.nome, rotulo: rec.nomeLocal, produz: p.nome, quantia: p.quantia, tempo: rec.energia, receita });
    }
  }
  PORMAQ = {};
  for (const p of PROC) (PORMAQ[p.maq] ||= []).push(p);
}
const nomeItem = nome => ITEM[nome]?.nome || nome;
const itemObj = (nome, forma = 'placa') => ({ id: nome, nome: nomeItem(nome), img: ITEM[nome]?.tipo === 'fluid' ? ['fluido', '#4aa3d8'] : [forma, '#9aa5ab'] });
const opcoes = chave => PORMAQ[chave] || [];
// Máquina de extração: todas as opções não têm ingredientes, então o minério é escolhido pelo jogador
const ehFonte = chave => opcoes(chave).length > 0 && opcoes(chave).every(p => !p.receita);
const entradas = p => p.receita ? Object.entries(p.receita).map(([nome, q]) => ({ nome, q: q / p.quantia })) : [];
// Itens por minuto de uma máquina rodando a opção p
const porMin = (p, vel) => 60 * vel * p.quantia / p.tempo;
const capacidade = (p, n) => n.qtd * porMin(p, MAQ[n.chave].vel);
// Produtos que a máquina pode fazer com o material que chega (completos primeiro)
function candidatos(chave, chegando) {
  const tocam = opcoes(chave).filter(p => p.receita && entradas(p).some(e => chegando.has(e.nome)));
  const completos = tocam.filter(p => entradas(p).every(e => chegando.has(e.nome)));
  return completos.length ? completos : tocam;
}
const aceita = (nome, chave) => opcoes(chave).some(p => p.receita && nome in p.receita);

async function carregarBanco() {
  const r = await fetch('/api/fabrica?idioma=' + encodeURIComponent(navigator.language || ''));
  if (!r.ok) throw new Error(String(r.status));
  const d = await r.json();
  montarModelo(d);
  return d;
}

// Famílias: modelos da mesma máquina (fornalhas, perfuratrizes, montagem) — o jogador escolhe o modelo por família
const FAMILIA_DE = {
  'stone-furnace': 'fornalha', 'electric-furnace': 'fornalha', 'steel-furnace': 'fornalha',
  'burner-mining-drill': 'perfuratriz', 'electric-mining-drill': 'perfuratriz', 'big-mining-drill': 'perfuratriz',
  'assembling-machine-1': 'montagem', 'assembling-machine-2': 'montagem', 'assembling-machine-3': 'montagem',
};
const FAMILIA_NOME = { fornalha: 'Fornalha', perfuratriz: 'Perfuratriz', montagem: 'Máquina de montagem' };
const familiaDe = chave => FAMILIA_DE[chave] || chave;
// Modelos da família, do mais lento para o mais rápido
const membrosDe = fam => Object.values(MAQ).filter(m => familiaDe(m.chave) === fam).sort((a, b) => a.vel - b.vel);
