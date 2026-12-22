import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const factorioAppId = '427520';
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

if (process.platform !== 'win32') {
  throw new Error('This script searches for the Windows Factorio executable and can only run on Windows.');
}

const executable = findFactorioExecutable();
console.log(`Running Factorio data dump with: ${executable}`);

const result = spawnSync(executable, ['--dump-data'], {
  cwd: path.dirname(executable),
  stdio: 'inherit',
  windowsHide: true,
});

if (result.error) {
  throw result.error;
}

if (result.status !== 0) {
  process.exitCode = result.status ?? 1;
}
