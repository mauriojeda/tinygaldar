// Estado del mar en Gáldar: mareas oficiales del Instituto Hidrográfico de la Marina (Puerto de las Nieves, a 7 km)
// y previsión de oleaje y viento de Open-Meteo en dos puntos de mar abierto, al norte y al oeste.
const PUNTOS = { latitude: '28.22,28.13', longitude: '-15.66,-15.79' };
const HORA = 3600e3, DIA = 24 * HORA, HORAS = 30;
const OLAS = ['wave_height', 'wave_direction', 'wave_period', 'wind_wave_height', 'wind_wave_direction', 'wind_wave_period', 'swell_wave_height', 'swell_wave_direction', 'swell_wave_period', 'secondary_swell_wave_height', 'secondary_swell_wave_direction', 'secondary_swell_wave_period', 'sea_surface_temperature', 'sea_level_height_msl'];
const VIENTO = ['wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m'];

const json = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { 'user-agent': 'tinygaldar.vercel.app' } });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
};

async function mareas(ahora) {
  const dias = await Promise.all([-1, 0, 1, 2].map(async (d) => {
    const f = new Date(ahora + d * DIA).toISOString().slice(0, 10);
    const j = await json(`https://ideihm.covam.es/api-ihm/getmarea?request=gettide&id=59&format=json&date=${f.replaceAll('-', '')}`);
    const l = j.mareas?.datos?.marea || [];
    return (Array.isArray(l) ? l : [l]).map((m) => ({ t: Date.parse(`${f}T${m.hora}:00Z`), h: +m.altura, alta: /plea/i.test(m.tipo) }));
  }));
  const ext = dias.flat().filter((m) => Number.isFinite(m.t) && Number.isFinite(m.h)).sort((a, b) => a.t - b.t);
  if (ext.length < 6) throw new Error('IHM sin datos');
  return { fuente: 'IHM', puerto: 'Puerto de las Nieves', ext };
}

// si el IHM no responde: pleamares y bajamares sacadas del nivel del mar del modelo
function mareaModelo(t, n) {
  const ext = [];
  for (let i = 1; i < n.length - 1; i++) {
    const [a, b, c] = [n[i - 1], n[i], n[i + 1]];
    if (![a, b, c].every(Number.isFinite) || (b - a) * (c - b) > 0 || a === b) continue;
    const q = a - 2 * b + c, d = q ? (a - c) / (2 * q) : 0;
    ext.push({ t: t[i] + d * HORA, h: +(b - (a - c) * d / 4 + 1.4).toFixed(2), alta: b > a });
  }
  return ext.length > 3 ? { fuente: 'modelo', puerto: '', ext } : null;
}

const serie = (h, ini, claves) => Object.fromEntries(claves.map((k) => [k, (h[k] || []).slice(ini, ini + HORAS)]));

export default async function handler(req, res) {
  const ahora = Date.now(), q = (h) => new URLSearchParams({ ...PUNTOS, hourly: h.join(','), timezone: 'UTC', forecast_days: '3', past_days: '1', cell_selection: 'sea' });
  const [m, o, v] = await Promise.allSettled([
    mareas(ahora),
    json(`https://marine-api.open-meteo.com/v1/marine?${q(OLAS)}`),
    json(`https://api.open-meteo.com/v1/forecast?${q(VIENTO)}`),
  ]);
  for (const r of [m, o, v]) if (r.status === 'rejected') console.error(r.reason?.message);
  let marea = m.value || null, olas = null;
  if (o.value) {
    const l = [].concat(o.value), t = l[0].hourly.time.map((x) => Date.parse(x + 'Z')), ini = Math.max(0, t.findIndex((x) => x > ahora) - 1);
    const vl = v.value ? [].concat(v.value) : [], vi = vl[0] ? Math.max(0, vl[0].hourly.time.findIndex((x) => Date.parse(x + 'Z') > ahora) - 1) : 0;
    olas = { desde: t[ini], puntos: l.map((p, i) => ({ ...serie(p.hourly, ini, OLAS.slice(0, -1)), ...(vl[i] ? serie(vl[i].hourly, vi, VIENTO) : {}) })) };
    marea ||= mareaModelo(t, l[0].hourly.sea_level_height_msl || []);
  }
  const ok = !!(marea || olas);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', ok && marea && olas ? 'public, s-maxage=1200, stale-while-revalidate=7200' : 'public, s-maxage=60');
  res.status(200).json({ ok, hora: ahora, marea, olas });
}
