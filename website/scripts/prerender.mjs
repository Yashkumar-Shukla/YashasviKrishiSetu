// Build step: renders public pages to static HTML (dist/<route>/index.html) so search engines and slow phones
// get real content immediately. The browser then renders the live app over it.
import { build } from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrOut = path.join(root, 'node_modules/.tmp/ssr');

await build({
  root, logLevel: 'warn', mode: process.env.PRERENDER_MODE || 'production',
  build: { ssr: 'src/entry-server.tsx', outDir: ssrOut, emptyOutDir: true, rollupOptions: { output: { format: 'esm', entryFileNames: 'entry-server.mjs' } } },
  ssr: { noExternal: ['react-router-dom', 'react-router'] },
});

const { render, seo, PRERENDER_ROUTES } = await import(pathToFileURL(path.join(ssrOut, 'entry-server.mjs')).href);
let template = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
// Staging must never be indexed by search engines.
const staging = process.env.VITE_APP_ENV === 'staging';
if (staging) {
  template = template.replace('</head>', '    <meta name="robots" content="noindex,nofollow" />\n  </head>');
  await fs.writeFile(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
}
const site = process.env.VITE_SITE_URL || 'https://yashasvikrishisetu.com';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const route of PRERENDER_ROUTES) {
  const html = await render(route);
  const meta = seo(route);
  let page = template.replace('<div id="root"><!--app-html--></div>', `<div id="root" data-prerendered="true">${html}</div>`);
  if (meta) {
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
      .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${site}${route === '/' ? '/' : route}$2`)
      .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(meta.title)}$2`);
  }
  const file = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route.slice(1), 'index.html');
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, page);
  console.log(`prerendered ${route} (${(html.length / 1024).toFixed(1)} kB)`);
}
// The SPA shell (for /app, /admin, /login …) must not contain a prerendered page.
await fs.writeFile(path.join(dist, 'app-shell.html'), template);
