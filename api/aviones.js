// Aviones cerca de Gáldar en directo. Pregunta a una red abierta de receptores ADS-B y devuelve solo lo necesario.
const LAT = 28.15, LON = -15.66, MILLAS = 35;
const FUENTES = [
  { nombre: 'adsb.lol', url: `https://api.adsb.lol/v2/lat/${LAT}/lon/${LON}/dist/${MILLAS}` },
  { nombre: 'adsb.fi', url: `https://opendata.adsb.fi/api/v3/lat/${LAT}/lon/${LON}/dist/${MILLAS}` },
];

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function pide({ nombre, url }) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'tinygaldar.vercel.app' } });
  if (!r.ok) throw new Error(`${nombre} ${r.status}`);
  const j = await r.json();
  const lista = (j.ac || j.aircraft || [])
    .filter((a) => a.type !== 'TWR' && a.alt_baro !== 'ground' && num(a.lat) !== null && num(a.lon) !== null && (a.seen_pos ?? 0) < 45)
    .map((a) => ({
      id: a.hex,
      vuelo: (a.flight || a.r || '').trim(),
      tipo: a.t || '',
      lat: a.lat,
      lon: a.lon,
      alt: Math.round((num(a.alt_baro) ?? num(a.alt_geom) ?? 0) * 0.3048),
      vel: Math.round((num(a.gs) ?? 0) * 1.852),
      rumbo: num(a.track) ?? num(a.true_heading) ?? 0,
      sube: Math.round((num(a.baro_rate) ?? num(a.geom_rate) ?? 0) * 0.3048),
      edad: Math.round(a.seen_pos ?? 0),
    }));
  return { fuente: nombre, aviones: lista };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  for (const f of FUENTES) {
    try {
      const datos = await pide(f);
      res.setHeader('Cache-Control', 'public, s-maxage=8, stale-while-revalidate=20');
      return res.status(200).json({ ok: true, hora: Date.now(), ...datos });
    } catch (e) { console.error(e.message); }
  }
  res.setHeader('Cache-Control', 'public, s-maxage=15');
  return res.status(200).json({ ok: false, hora: Date.now(), aviones: [] });
}
