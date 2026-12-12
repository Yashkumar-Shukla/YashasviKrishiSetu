// Every translation key used in the code must exist in both English and Hindi.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { en } from './en';
import { hi } from './hi';
import { translate } from './I18nProvider';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}
const src = join(__dirname, '..');
const PREFIX = /'((?:a11y|about|admin|agent|bid|common|contact|corr|dash|enq|err|export|fees|footer|form|guard|home|how|legal|loc|login|lot|lots|mandi|nav|nearby|nf|notif|onb|place|pool|produce|profile|req|role|seo|settle)\.[A-Za-z0-9_.]+)'/g;

describe('i18n', () => {
  const used = new Set<string>();
  for (const f of files(src)) for (const m of readFileSync(f, 'utf8').matchAll(PREFIX)) used.add(m[1]);

  it('finds the keys used in the code', () => { expect(used.size).toBeGreaterThan(300); });
  it('has every used key in English', () => { expect([...used].filter((k) => !(k in en))).toEqual([]); });
  it('has every English key in Hindi', () => { expect(Object.keys(en).filter((k) => !(k in hi))).toEqual([]); });
  it('has no Hindi-only keys', () => { expect(Object.keys(hi).filter((k) => !(k in en))).toEqual([]); });
  it('keeps {placeholders} identical in both languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    expect(Object.keys(en).filter((k) => hi[k] && ph(en[k]) !== ph(hi[k]))).toEqual([]);
  });
  it('covers dynamic keys built in templates', () => {
    const dynamic = [
      ...['farmer', 'buyer', 'exporter', 'agent', 'admin'].map((r) => `role.${r}`),
      ...['forming', 'open', 'dealConfirmed', 'inTransit', 'settled', 'cancelled'].map((s) => `lot.status.${s}`),
      ...['farmer', 'testingCenter', 'collectionCenter', 'logistics'].map((p) => `place.${p}`),
      ...['listed', 'pooled', 'sold'].map((s) => `produce.st.${s}`),
      ...['strong', 'moderate', 'weak', 'none', 'na'].map((s) => `corr.${s}`),
      ...['farmer', 'buyer', 'exporter', 'partner', 'investor', 'other'].map((s) => `contact.role.${s}`),
      ...['farmer', 'buyer', 'exporter', 'agent'].map((s) => `dash.sub.${s}`),
      ...['farmer', 'buyer', 'exporter'].map((s) => `onb.roleHint.${s}`),
      ...['pool', 'mandi', 'nearby', 'quality', 'fair', 'export'].flatMap((k) => [`home.f.${k}.t`, `home.f.${k}.d`]),
      ...['farmer', 'buyer', 'exporter'].flatMap((k) => [`home.who.${k}.t`, `home.who.${k}.1`, `home.who.${k}.2`, `home.who.${k}.3`]),
      ...[1, 2, 3, 4].flatMap((i) => [`home.step${i}.t`, `home.step${i}.d`, `how.trust.${i}`, `about.value.${i}`]),
      ...[1, 2, 3].map((i) => `contact.why.${i}`),
      ...[['farmer', 6], ['buyer', 5], ['exporter', 4]].flatMap(([k, n]) => [`how.${k}.title`, ...Array.from({ length: n as number }, (_, i) => [`how.${k}.${i + 1}.t`, `how.${k}.${i + 1}.d`]).flat()]),
      ...['addProduce', 'findNearby', 'createPool', 'checkPrices'].flatMap((k) => [`dash.${k}`, `dash.${k}Hint`]),
      ...['new', 'contacted', 'closed'].map((s) => `enq.${s}`),
    ];
    expect(dynamic.filter((k) => !(k in en) || !(k in hi))).toEqual([]);
  });
  it('interpolates variables and falls back to English', () => {
    expect(translate('en', 'lot.bids', { n: 3 })).toBe('3 bids');
    expect(translate('hi', 'lot.bids', { n: 3 })).toBe('3 बोलियाँ');
    expect(translate('hi', 'missing.key')).toBe('missing.key');
  });
});
