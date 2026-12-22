// Dados de exemplo (placebo). Troque este arquivo por uma chamada ao BD real.
// Receitas do Factorio 2.0 no modo normal, sem modulos nem bonus. IDs = nomes internos do jogo.
const TIPOS = { minerio: 'Minério e brutos', subproduto: 'Subprodutos', maquina: 'Máquinas' };

const PRODUTORES = {
  // ico: nome da entidade no Factorio, usado para buscar o ícone real em /api/icons/item/<ico>
  mina:   { nome: 'Perfuratriz elétrica', vel: 0.5, ico: 'electric-mining-drill' },
  minaG:  { nome: 'Perfuratriz grande', vel: 2.5, ico: 'big-mining-drill' },
  bomba:  { nome: 'Bomba costeira', vel: 1, ico: 'offshore-pump' },
  poco:   { nome: 'Bomba de petróleo', vel: 1, ico: 'pumpjack' },
  forno:  { nome: 'Fornalha de pedra', vel: 1, ico: 'stone-furnace' },
  monta:  { nome: 'Montadora 2', vel: 0.75, ico: 'assembling-machine-2' },
  quim:   { nome: 'Planta química', vel: 1, ico: 'chemical-plant' },
  refino: { nome: 'Refinaria de petróleo', vel: 1, ico: 'oil-refinery' },
  fund:   { nome: 'Fundição', vel: 4, ico: 'foundry' },
};

const SA = 'Space Age';
// img: [forma, cor] do ícone desenhado em comum.js | rende: unidades por ciclo | receita: { id: quantidade }
const ITENS = [
  { id: 'iron-ore', nome: 'Minério de ferro', tipo: 'minerio', tags: ['ferro'], img: ['minerio', '#7fa3b8'], tempo: 1, maq: 'mina' },
  { id: 'copper-ore', nome: 'Minério de cobre', tipo: 'minerio', tags: ['cobre'], img: ['minerio', '#d9824a'], tempo: 1, maq: 'mina' },
  { id: 'coal', nome: 'Carvão', tipo: 'minerio', tags: ['combustível', 'química'], img: ['minerio', '#4d4d52'], tempo: 1, maq: 'mina' },
  { id: 'stone', nome: 'Pedra', tipo: 'minerio', tags: ['construção'], img: ['minerio', '#b7a583'], tempo: 1, maq: 'mina' },
  { id: 'water', nome: 'Água', tipo: 'minerio', tags: ['fluido'], img: ['fluido', '#4aa3d8'], tempo: 1, rende: 1200, maq: 'bomba' },
  { id: 'crude-oil', nome: 'Petróleo bruto', tipo: 'minerio', tags: ['fluido', 'petróleo'], img: ['fluido', '#57504a'], tempo: 1, rende: 10, maq: 'poco', aviso: 'A vazão do poço varia. Aqui vale um poço de 100%.' },
  { id: 'tungsten-ore', nome: 'Minério de tungstênio', tipo: 'minerio', tags: ['tungstênio', 'vulcanus'], img: ['minerio', '#8b78a8'], dlc: SA, tempo: 5, maq: 'minaG' },
  { id: 'calcite', nome: 'Calcita', tipo: 'minerio', tags: ['vulcanus', 'fundição'], img: ['minerio', '#e6ddd0'], dlc: SA, tempo: 1, maq: 'mina' },

  { id: 'iron-plate', nome: 'Placa de ferro', tipo: 'subproduto', tags: ['ferro', 'placa'], img: ['placa', '#b9c4c9'], tempo: 3.2, maq: 'forno', receita: { 'iron-ore': 1 } },
  { id: 'copper-plate', nome: 'Placa de cobre', tipo: 'subproduto', tags: ['cobre', 'placa'], img: ['placa', '#e08a50'], tempo: 3.2, maq: 'forno', receita: { 'copper-ore': 1 } },
  { id: 'steel-plate', nome: 'Placa de aço', tipo: 'subproduto', tags: ['ferro', 'placa'], img: ['placa', '#8d979e'], tempo: 16, maq: 'forno', receita: { 'iron-plate': 5 } },
  { id: 'stone-brick', nome: 'Tijolo de pedra', tipo: 'subproduto', tags: ['construção'], img: ['bloco', '#b7a583'], tempo: 3.2, maq: 'forno', receita: { stone: 2 } },
  { id: 'iron-gear-wheel', nome: 'Engrenagem de ferro', tipo: 'subproduto', tags: ['ferro', 'mecânica'], img: ['engrenagem', '#b9c4c9'], tempo: 0.5, maq: 'monta', receita: { 'iron-plate': 2 } },
  { id: 'pipe', nome: 'Cano', tipo: 'subproduto', tags: ['ferro', 'fluido'], img: ['cano', '#9aa5ab'], tempo: 0.5, maq: 'monta', receita: { 'iron-plate': 1 } },
  { id: 'copper-cable', nome: 'Fio de cobre', tipo: 'subproduto', tags: ['cobre', 'eletrônica'], img: ['fio', '#e08a50'], tempo: 0.5, rende: 2, maq: 'monta', receita: { 'copper-plate': 1 } },
  { id: 'electronic-circuit', nome: 'Circuito eletrônico', tipo: 'subproduto', tags: ['eletrônica', 'circuito'], img: ['circuito', '#5fae4e'], tempo: 0.5, maq: 'monta', receita: { 'iron-plate': 1, 'copper-cable': 3 } },
  { id: 'advanced-circuit', nome: 'Circuito avançado', tipo: 'subproduto', tags: ['eletrônica', 'circuito'], img: ['circuito', '#d8503f'], tempo: 6, maq: 'monta', receita: { 'electronic-circuit': 2, 'plastic-bar': 2, 'copper-cable': 4 } },
  { id: 'processing-unit', nome: 'Unidade de processamento', tipo: 'subproduto', tags: ['eletrônica', 'circuito'], img: ['circuito', '#4d7fd6'], tempo: 10, maq: 'monta', receita: { 'electronic-circuit': 20, 'advanced-circuit': 2, 'sulfuric-acid': 5 }, aviso: 'Usa fluido: a Montadora 1 não consegue produzir.' },
  { id: 'petroleum-gas', nome: 'Gás de petróleo', tipo: 'subproduto', tags: ['fluido', 'petróleo'], img: ['fluido', '#b27bc4'], tempo: 5, rende: 45, maq: 'refino', receita: { 'crude-oil': 100 }, aviso: 'Calculado com o processamento básico de petróleo.' },
  { id: 'plastic-bar', nome: 'Barra de plástico', tipo: 'subproduto', tags: ['química', 'petróleo'], img: ['placa', '#f0efe9'], tempo: 1, rende: 2, maq: 'quim', receita: { coal: 1, 'petroleum-gas': 20 } },
  { id: 'sulfur', nome: 'Enxofre', tipo: 'subproduto', tags: ['química', 'petróleo'], img: ['minerio', '#e8d44c'], tempo: 1, rende: 2, maq: 'quim', receita: { 'petroleum-gas': 30, water: 30 } },
  { id: 'sulfuric-acid', nome: 'Ácido sulfúrico', tipo: 'subproduto', tags: ['fluido', 'química'], img: ['fluido', '#d6c832'], tempo: 1, rende: 50, maq: 'quim', receita: { 'iron-plate': 1, sulfur: 5, water: 100 } },
  { id: 'engine-unit', nome: 'Motor', tipo: 'subproduto', tags: ['ferro', 'mecânica'], img: ['motor', '#c08a4a'], tempo: 10, maq: 'monta', receita: { 'steel-plate': 1, 'iron-gear-wheel': 1, pipe: 2 } },
  { id: 'low-density-structure', nome: 'Estrutura de baixa densidade', tipo: 'subproduto', tags: ['cobre', 'foguete'], img: ['bloco', '#d8b98a'], tempo: 20, maq: 'monta', receita: { 'steel-plate': 2, 'copper-plate': 20, 'plastic-bar': 5 } },
  { id: 'automation-science-pack', nome: 'Ciência de automação', tipo: 'subproduto', tags: ['ciência'], img: ['frasco', '#e0483c'], tempo: 5, maq: 'monta', receita: { 'copper-plate': 1, 'iron-gear-wheel': 1 } },
  { id: 'logistic-science-pack', nome: 'Ciência de logística', tipo: 'subproduto', tags: ['ciência'], img: ['frasco', '#59b84a'], tempo: 6, maq: 'monta', receita: { inserter: 1, 'transport-belt': 1 } },
  { id: 'chemical-science-pack', nome: 'Ciência química', tipo: 'subproduto', tags: ['ciência', 'química'], img: ['frasco', '#4fb5d8'], tempo: 24, rende: 2, maq: 'monta', receita: { 'engine-unit': 2, 'advanced-circuit': 3, sulfur: 1 } },
  { id: 'carbon', nome: 'Carbono', tipo: 'subproduto', tags: ['química', 'vulcanus'], img: ['bloco', '#5b5b63'], dlc: SA, tempo: 1, maq: 'quim', receita: { coal: 2, 'sulfuric-acid': 20 } },
  { id: 'molten-iron', nome: 'Ferro fundido', tipo: 'subproduto', tags: ['fluido', 'ferro', 'fundição'], img: ['fluido', '#f08a3c'], dlc: SA, tempo: 32, rende: 500, maq: 'fund', receita: { 'iron-ore': 50, calcite: 1 } },
  { id: 'molten-copper', nome: 'Cobre fundido', tipo: 'subproduto', tags: ['fluido', 'cobre', 'fundição'], img: ['fluido', '#e8622e'], dlc: SA, tempo: 32, rende: 500, maq: 'fund', receita: { 'copper-ore': 50, calcite: 1 } },
  { id: 'tungsten-carbide', nome: 'Carboneto de tungstênio', tipo: 'subproduto', tags: ['tungstênio', 'vulcanus'], img: ['bloco', '#8b78a8'], dlc: SA, tempo: 1, maq: 'monta', receita: { 'tungsten-ore': 2, carbon: 1, 'sulfuric-acid': 10 } },
  { id: 'tungsten-plate', nome: 'Placa de tungstênio', tipo: 'subproduto', tags: ['tungstênio', 'placa', 'fundição'], img: ['placa', '#8b78a8'], dlc: SA, tempo: 10, maq: 'fund', receita: { 'tungsten-ore': 4, 'molten-iron': 10 }, aviso: 'O bônus de produtividade da Fundição não entra na conta.' },
  { id: 'metallurgic-science-pack', nome: 'Ciência metalúrgica', tipo: 'subproduto', tags: ['ciência', 'vulcanus'], img: ['frasco', '#e8892e'], dlc: SA, tempo: 10, maq: 'fund', receita: { 'tungsten-carbide': 3, 'tungsten-plate': 2, 'molten-copper': 200 }, aviso: 'Só pode ser produzida em Vulcanus.' },

  { id: 'transport-belt', nome: 'Esteira transportadora', tipo: 'maquina', tags: ['logística'], img: ['esteira', '#e0b23c'], tempo: 0.5, rende: 2, maq: 'monta', receita: { 'iron-plate': 1, 'iron-gear-wheel': 1 } },
  { id: 'inserter', nome: 'Insersor', tipo: 'maquina', tags: ['logística'], img: ['braco', '#e0b23c'], tempo: 0.5, maq: 'monta', receita: { 'electronic-circuit': 1, 'iron-gear-wheel': 1, 'iron-plate': 1 } },
  { id: 'electric-mining-drill', nome: 'Perfuratriz elétrica', tipo: 'maquina', tags: ['extração'], img: ['maquina', '#c9a24a'], tempo: 2, maq: 'monta', receita: { 'electronic-circuit': 3, 'iron-gear-wheel': 5, 'iron-plate': 10 } },
  { id: 'stone-furnace', nome: 'Fornalha de pedra', tipo: 'maquina', tags: ['fundição'], img: ['maquina', '#a08d6c'], tempo: 0.5, maq: 'monta', receita: { stone: 5 } },
  { id: 'assembling-machine-1', nome: 'Montadora 1', tipo: 'maquina', tags: ['montagem'], img: ['maquina', '#8f9a9f'], tempo: 0.5, maq: 'monta', receita: { 'electronic-circuit': 3, 'iron-gear-wheel': 5, 'iron-plate': 9 } },
  { id: 'assembling-machine-2', nome: 'Montadora 2', tipo: 'maquina', tags: ['montagem'], img: ['maquina', '#5b8fc0'], tempo: 0.5, maq: 'monta', receita: { 'steel-plate': 2, 'electronic-circuit': 3, 'iron-gear-wheel': 5, 'assembling-machine-1': 1 } },
  { id: 'chemical-plant', nome: 'Planta química', tipo: 'maquina', tags: ['química'], img: ['maquina', '#7fae5a'], tempo: 5, maq: 'monta', receita: { 'steel-plate': 5, 'iron-gear-wheel': 5, 'electronic-circuit': 5, pipe: 5 } },
];

// Módulos pré-prontos da sidebar
const MODULOS = [
  ['iron-plate', 'Fundição básica'], ['electronic-circuit', 'Eletrônica inicial'],
  ['automation-science-pack', 'Primeira ciência'], ['logistic-science-pack', 'Logística'],
  ['plastic-bar', 'Petroquímica'], ['metallurgic-science-pack', 'Metalurgia de Vulcanus'],
];
