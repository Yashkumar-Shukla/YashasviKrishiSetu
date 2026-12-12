// Server entry used only at build time by scripts/prerender.mjs to produce static HTML for public pages (SEO).
import { prerenderToNodeStream } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import { I18nProvider, translate } from './i18n/I18nProvider';
import { AuthProvider } from './auth/AuthProvider';
import { ToastProvider } from './components/Toast';
import { AppRoutes } from './App';
import { SEO_ROUTES } from './components/Seo';

export async function render(url: string): Promise<string> {
  const { prelude } = await prerenderToNodeStream(
    <I18nProvider lang="en">
      <AuthProvider>
        <ToastProvider>
          <StaticRouter location={url}><AppRoutes /></StaticRouter>
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>,
  );
  const chunks: Buffer[] = [];
  for await (const c of prelude) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}

export function seo(url: string) {
  const r = SEO_ROUTES[url];
  if (!r) return null;
  const title = translate('en', r.title);
  return { title: url === '/' ? title : `${title} | YashasviKrishiSetu`, description: translate('en', r.desc) };
}

export const PRERENDER_ROUTES = ['/', '/mandi-bhav', '/how-it-works', '/about', '/contact', '/privacy', '/terms'];
