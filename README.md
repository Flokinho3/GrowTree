# GrowTree — Guia da Fábrica

> **Aviso:** parte dos estilos CSS deste projeto foi criada com ajuda de inteligência artificial.

Guia de cadeias de produção para o Factorio. Os dados (receitas, máquinas, ícones e nomes) são exportados da sua instalação do jogo, com os mods habilitados, para um banco SQLite local.

## Requisitos

- Windows
- Factorio instalado pela Steam
- Node.js 22.13 ou mais recente

## Como rodar

```powershell
npm install
```

1. Feche o Factorio e exporte os dados do jogo (repita ao atualizar o jogo ou mudar os mods):

   ```powershell
   npm.cmd run dump:factorio
   ```

2. Em um terminal, inicie a API:

   ```powershell
   npm.cmd run api
   ```

3. Em outro terminal, inicie o site:

   ```powershell
   npm.cmd run dev
   ```

Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`). A raiz redireciona para `/guia-fabrica/index.html`.

Se a API já estiver rodando quando você reimportar os dados, reinicie-a: ela guarda em memória as receitas e os nomes.

## Páginas

| Página | O que faz |
| --- | --- |
| Início (`index.html`) | Pesquisa, módulos prontos e últimos pesquisados. |
| Árvore de produção (`tree.html#item`) | Cadeia completa de um item, da matéria-prima ao produto, com máquinas, tempos e "Usado em". Permite escolher o modelo de cada família de máquina e desligar máquinas específicas ("Só básicas" / "Todas"). |
| Minha fábrica (`fabrica.html`) | Começa vazia: você coloca minérios e máquinas e liga uns aos outros. A produção se propaga em cascata, com diagnóstico de falta e sobra, "Meta/min" com "Auto-ajustar", pan/zoom e "Ajustar à tela". |
| Banco de dados (`bd.html`) | Consulta os protótipos importados. |

A fábrica montada e os filtros ficam salvos no navegador (`localStorage`).

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm.cmd run dump:factorio` | Exporta protótipos, ícones e traduções do jogo e importa para o banco. |
| `npm.cmd run db:import` | Reimporta os arquivos já exportados, sem abrir o jogo. |
| `npm.cmd run api` | API local em `http://127.0.0.1:3001` (porta alterável por `API_PORT`; o proxy em `vite.config.js` aponta para a 3001). |
| `npm.cmd run dev` | Servidor de desenvolvimento; encaminha `/api` para a API. |
| `npm.cmd run build` / `preview` | Gera e serve a versão em `dist/`. A API precisa continuar rodando. |
| `npm.cmd run lint` | Oxlint. |

## API

Somente leitura (`GET`).

| Rota | Retorno |
| --- | --- |
| `/api/health` | Estado da importação (quantidade, data, versão do jogo, idioma). |
| `/api/fabrica?idioma=` | Máquinas, recursos, receitas e nomes usados pela árvore e pela fábrica. |
| `/api/prototypes` | Lista protótipos; aceita `type`, `q`, `limit` (1–200) e `offset`. |
| `/api/prototypes/:type/:name` | Um protótipo. |
| `/api/types` | Tipos e contagens. |
| `/api/mods` | Mods e versões. |
| `/api/icons/:type/:name` | Ícone exportado pelo jogo. |

## Onde ficam os dados

- `%APPDATA%\Factorio\script-output`: arquivos exportados pelo jogo. Os ícones são servidos direto daqui.
- `data/factorio.sqlite`: banco gerado. Não entra no Git.

Os nomes de itens e máquinas na árvore e na fábrica seguem o idioma do jogo; se não houver, o do navegador; por último, inglês. Traduções de mods não são importadas.

## Estrutura

```
public/guia-fabrica/   páginas HTML, css/ e js/
  js/modelo-bd.js      modelo de produção usado pela árvore e pela fábrica
src/BD/                exportação, importação, banco e API
data/                  banco SQLite local (ignorado pelo Git)
```

## Limitações

- A pesquisa do topo e os módulos da página inicial ainda usam os dados de exemplo de `js/dados.js`.
- A interface está apenas em português.
- A versão gerada em `dist/` não funciona em hospedagem estática, porque depende da API local.
