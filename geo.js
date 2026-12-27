// Pure geo decisions, kept apart from the DOM so they can be tested.
export function parseTrace(text) {
  const loc = /^loc=([A-Z]{2})$/m.exec(text)?.[1];
  // XX = unknown, T1 = Tor
  return loc && loc !== 'XX' ? { country: loc, region: null } : null;
}

// "You are in the Philippines": English names that need an article inside a sentence.
export const countryName = (code, locale) => {
  let name; try { name = new Intl.DisplayNames([locale], { type: 'region' }).of(code); } catch { return code; }
  return locale.startsWith('en') && /^(United |Philippines|Netherlands|Bahamas|Gambia|Maldives|Dominican R|Czech R)/.test(name) ? `the ${name}` : name;
};
export const placeName = (g, locale) => g.regionName ? `${g.regionName}, ${countryName(g.country, locale)}` : countryName(g.country, locale);

export const findRegistry = (visitor, geos) => Object.values(geos).find((g) => g.country === visitor.country && (!g.region || !visitor.region || g.region === visitor.region)) ?? null;

export function decide(geo, visitor, geos) {
  if (!visitor?.country || !/^[A-Z]{2}$/.test(visitor.country) || visitor.country === 'XX') return { state: 'unknown' };
  if (visitor.country === geo.country) {
    if (!geo.region || visitor.region === geo.region) return { state: 'ok' };
    if (!visitor.region) return { state: 'ask-region' };
  }
  return { state: 'mismatch', target: findRegistry(visitor, geos) };
}

export async function locate({ geoWorker, traceEndpoint }, fetcher = fetch) {
  const get = (url) => fetcher(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000) });
  if (geoWorker) {
    try {
      const r = await get(geoWorker);
      if (r.ok) { const v = await r.json(); if (v.country) return v; }
    } catch { /* fall through to the public endpoint */ }
  }
  try {
    const r = await get(traceEndpoint);
    return r.ok ? parseTrace(await r.text()) : null;
  } catch { return null; }
}

// On this computer the location check is off, so every registry can be opened.
// Add ?country=FR to see what a visitor from France sees, or ?country=real for the live check.
export function localVisitor(geo, loc = location) {
  if (!['localhost', '127.0.0.1'].includes(loc.hostname)) return null;
  const want = new URLSearchParams(loc.search).get('country');
  if (want === 'real') return null;
  return want ? { country: want.toUpperCase(), region: null } : { country: geo.country, region: geo.region ?? null };
}

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
