import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { lerLocalesDoJogo } from './locale-files.js';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const factorioAppId = '427520';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const executableRelativePaths = [
  path.join('common', 'Factorio', 'bin', 'x64', 'factorio.exe'),
  path.join('common', 'Factorio', 'bin', 'x86', 'factorio.exe'),
];

function getSteamRoots() {
  const roots = [];
  const addRoot = (root) => {
    if (root && !roots.some((existing) => existing.toLowerCase() === root.toLowerCase())) {
      roots.push(root);
    }
  };

  if (process.platform === 'win32') {
    const registry = spawnSync(
      'reg.exe',
      ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'],
      { encoding: 'utf8', windowsHide: true },
    );

    if (registry.error) {
      throw registry.error;
    }

    const registryPath = registry.stdout.match(/SteamPath\s+REG_\w+\s+(.+?)\s*$/im);
    if (registryPath) {
      addRoot(registryPath[1]);
    }
  }

  addRoot(process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Steam'));
  addRoot(process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Steam'));
  addRoot(process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Steam'));
  addRoot(process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Steam'));
  addRoot(process.env.USERPROFILE && path.join(process.env.USERPROFILE, 'Steam'));

  return roots;
}

function getSteamLibraries(steamRoots) {
  const libraries = [...steamRoots];

  for (const root of steamRoots) {
    const libraryFolders = path.join(root, 'steamapps', 'libraryfolders.vdf');
    if (!existsSync(libraryFolders)) {
      continue;
    }

    const contents = readFileSync(libraryFolders, 'utf8');
    const libraryPaths = contents.matchAll(/"path"\s+"((?:\\.|[^"])*)"/g);

    for (const [, value] of libraryPaths) {
      const library = value.replace(/\\\\/g, '\\').replace(/\\"/g, '"');
      if (!libraries.some((existing) => existing.toLowerCase() === library.toLowerCase())) {
        libraries.push(library);
      }
    }
  }

  return libraries;
}

function findFactorioExecutable() {
  const steamRoots = getSteamRoots();
  const libraries = getSteamLibraries(steamRoots);

  for (const library of libraries) {
    const manifest = path.join(library, 'steamapps', `appmanifest_${factorioAppId}.acf`);
    if (!existsSync(manifest)) {
      continue;
    }

    for (const relativePath of executableRelativePaths) {
      const executable = path.join(library, 'steamapps', relativePath);
      if (existsSync(executable)) {
        return executable;
      }
    }
  }

  throw new Error(
    `Factorio was not found in the Steam libraries for the current Windows user. Searched: ${libraries.join(', ') || 'no Steam libraries found'}`,
  );
}

function getRunningFactorioProcesses() {
  const taskList = spawnSync(
    path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tasklist.exe'),
    ['/FI', 'IMAGENAME eq factorio.exe', '/FO', 'CSV', '/NH'],
    { encoding: 'utf8', windowsHide: true },
  );

  if (taskList.error) {
    throw taskList.error;
  }
  if (taskList.status !== 0) {
    throw new Error(`Could not check for running Factorio processes: ${taskList.stderr}`);
  }

  return taskList.stdout
    .split(/\r?\n/)
    .filter((line) => /^"factorio\.exe"/i.test(line));
}

function modifiedAfter(filePath, previousModifiedAt) {
  return existsSync(filePath) && statSync(filePath).mtimeMs > previousModifiedAt;
}

async function runDump(executable, option, sentinelPath) {
  const previousModifiedAt = existsSync(sentinelPath) ? statSync(sentinelPath).mtimeMs : 0;
  const result = spawnSync(executable, [option], {
    cwd: path.dirname(executable),
    stdio: 'inherit',
    windowsHide: true,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Factorio exited with status ${result.status} while running ${option}.`);
  }

  const deadline = Date.now() + 10 * 60 * 1000;
  while (Date.now() < deadline) {
    const running = getRunningFactorioProcesses()
    const outputUpdated = modifiedAfter(sentinelPath, previousModifiedAt)

    if (running.length === 0 && outputUpdated) return
    await delay(1000)
  }

  throw new Error(`Timed out waiting for Factorio to finish ${option} and update ${sentinelPath}.`)
}

if (process.platform !== 'win32') {
  throw new Error('This script searches for the Windows Factorio executable and can only run on Windows.');
}

if (!process.env.APPDATA) {
  throw new Error('The current user AppData folder could not be determined.');
}

const executable = findFactorioExecutable();
const running = getRunningFactorioProcesses()
if (running.length > 0) {
  throw new Error('Close Factorio before exporting data; the game locks its user data while running.')
}

const outputPath = path.join(process.env.APPDATA, 'Factorio', 'script-output')
console.log(`Exporting Factorio data with: ${executable}`)
await runDump(executable, '--dump-data', path.join(outputPath, 'data-raw-dump.json'))
await runDump(executable, '--dump-icon-sprites', path.join(outputPath, 'item', 'iron-plate.png'))
await runDump(executable, '--dump-prototype-locale', path.join(outputPath, 'item-locale.json'))
// Traduções de todos os idiomas que o jogo traz; o import usa o idioma pedido pelo site
const instalacao = path.resolve(path.dirname(executable), '..', '..');
writeFileSync(path.join(outputPath, 'locales.json'), JSON.stringify(lerLocalesDoJogo(instalacao)));
console.log('Traduções exportadas de: ' + instalacao);

const importResult = spawnSync(
  process.execPath,
  [path.join(projectRoot, 'src', 'BD', 'import-factorio-data.js')],
  { cwd: projectRoot, stdio: 'inherit', windowsHide: true },
)

if (importResult.error) throw importResult.error
if (importResult.status !== 0) {
  throw new Error(`Factorio data import failed with status ${importResult.status}.`)
}
