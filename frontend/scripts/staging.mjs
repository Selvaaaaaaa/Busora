import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';

// Only publish the separate output directory to an isolated staging project.
const { backend, frontend } = JSON.parse(process.env.BUSORA_STAGING_ALLOWLIST || '{}');
if (!/^https:\/\/[a-z0-9-]+\.onrender\.com\/api$/.test(backend) ||
    !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(frontend) ||
    backend === 'https://bustracking-oxby.onrender.com/api' || ['https://busora.vercel.app', 'https://bustracking-dun.vercel.app'].includes(frontend)) {
  throw new Error('Explicit staging origins required');
}
for (const key of Object.keys(process.env)) {
  if (key.startsWith('VITE_')) throw new Error('Remove inherited VITE settings before staging builds');
}
process.env.VITE_API_BASE_URL = backend;
process.env.VITE_WS_BASE_URL = backend.replace(/^https/, 'wss').slice(0, -4);
process.env.VERCEL = '1';
const config = JSON.parse(await readFile('vercel.staging.example.json', 'utf8'));
config.rewrites.find(rule => rule.source === '/api/auth/:path*').destination = backend + '/auth/:path*';
await mkdir('dist-ssr', { recursive: true });
const outDir = await mkdtemp('dist-ssr/staging-');
await build({ mode: 'staging', envFile: false, build: { outDir, emptyOutDir: false } });
await writeFile(outDir + '/vercel.json', JSON.stringify(config, null, 2));
console.log('Staging output', outDir);
