# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

## Guia da Fábrica

A página inicial (`/`) redireciona para `public/guia-fabrica/index.html`. As páginas HTML e seus arquivos compartilhados de CSS e JavaScript ficam em `public/guia-fabrica/`.
O Banco de dados consulta o SQLite pela API local e exibe os ícones exportados do jogo. As telas de árvore e fábrica ainda usam seus dados de exemplo.

## Banco local do Factorio

1. Feche o Factorio e execute `npm.cmd run dump:factorio`. O comando exporta os protótipos, os ícones e os nomes localizados dos mods habilitados e importa tudo para `data/factorio.sqlite`.
2. Em um terminal, execute `npm.cmd run api`.
3. Em outro terminal, execute `npm.cmd run dev`. O Vite encaminha `/api` para a API SQLite local em `http://127.0.0.1:3001`.

`npm.cmd run db:import` reimporta os arquivos já exportados sem iniciar o jogo. Os ícones são servidos diretamente da pasta `script-output` do Factorio; o arquivo SQLite local não é incluído no Git.

## Factorio data dump

On Windows, close Factorio and run `npm.cmd run dump:factorio` to find the Factorio installation in the current user's Steam libraries and generate `data-raw-dump.json` in Factorio's `script-output` folder.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
