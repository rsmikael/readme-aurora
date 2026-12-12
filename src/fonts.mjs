import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, '..');

const INTER_WEIGHTS = [
  { weight: 400, file: 'inter-latin-400-normal.woff' },
  { weight: 600, file: 'inter-latin-600-normal.woff' },
  { weight: 700, file: 'inter-latin-700-normal.woff' },
  { weight: 800, file: 'inter-latin-800-normal.woff' },
];

export async function loadFonts() {
  const fontDir = resolve(PKG_ROOT, 'node_modules/@fontsource/inter/files');
  const fonts = [];

  for (const { weight, file } of INTER_WEIGHTS) {
    const fullPath = resolve(fontDir, file);
    if (!existsSync(fullPath)) continue;
    const data = await readFile(fullPath);
    fonts.push({
      name: 'Inter',
      data,
      weight,
      style: 'normal',
    });
  }

  if (fonts.length === 0) {
    throw new Error(`No Inter font files found in ${fontDir}. Run "npm install" first.`);
  }

  return fonts;
}
