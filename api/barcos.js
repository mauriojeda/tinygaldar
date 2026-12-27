// Barcos cerca de Gáldar en directo (AIS). aisstream.io solo ofrece websocket y exige clave, así que
// se escucha unos segundos en el servidor y se guarda lo oído. La clave va en la variable AISSTREAM_API_KEY.
const CAJA = [[[27.95, -16.2], [28.45, -15.38]]];
const ESCUCHA = 13000;
const CADUCA = 25 * 60 * 1000;
const memoria = globalThis.__barcos || (globalThis.__barcos = new Map());

function escucha(clave) {
  return new Promise((fin) => {
    let abierto = false, fallo = '';
    const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');
    ws.binaryType = 'arraybuffer';
    const cierra = () => { clearTimeout(t); try { ws.close(); } catch {} fin({ abierto, fallo }); };
    const t = setTimeout(cierra, ESCUCHA);
    ws.onopen = () => {
      abierto = true;
      ws.send(JSON.stringify({ APIKey: clave, BoundingBoxes: CAJA, FilterMessageTypes: ['PositionReport', 'StandardClassBPositionReport', 'ShipStaticData'] }));
    };
    ws.onerror = () => { fallo = 'conexion'; cierra(); };
    ws.onclose = cierra;
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString('utf8')); } catch { return; }
      if (m.error) { fallo = 'clave'; cierra(); return; }
      const d = m.MetaData || {}, id = d.MMSI;
      if (!id) return;
      const b = memoria.get(id) || { id };
      b.nombre = (d.ShipName || b.nombre || '').trim();
      const p = m.Message?.PositionReport || m.Message?.StandardClassBPositionReport;
      if (p) {
        b.lat = p.Latitude; b.lon = p.Longitude;
        b.vel = p.Sog < 102 ? +p.Sog.toFixed(1) : 0;
        b.rumbo = p.TrueHeading < 360 ? p.TrueHeading : p.Cog < 360 ? p.Cog : 0;
        b.curso = p.Cog < 360 ? p.Cog : b.rumbo;
        b.hora = Date.now();
      }
      const s = m.Message?.ShipStaticData;
      if (s) {
        b.tipo = s.Type; b.destino = (s.Destination || '').trim();
        b.eslora = s.Dimension ? s.Dimension.A + s.Dimension.B : undefined;
      }
      memoria.set(id, b);
    };
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const clave = process.env.AISSTREAM_API_KEY;
  if (!clave) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(200).json({ ok: false, motivo: 'sin_clave', barcos: [] });
  }
  const r = await escucha(clave);
  const ahora = Date.now();
  for (const [id, b] of memoria) if (b.hora && ahora - b.hora > CADUCA) memoria.delete(id);
  const barcos = [...memoria.values()].filter((b) => b.hora && Math.abs(b.lat) < 90);
  if (r.fallo && !barcos.length) {
    res.setHeader('Cache-Control', 'public, s-maxage=30');
    return res.status(200).json({ ok: false, motivo: r.fallo, barcos: [] });
  }
  res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=300');
  return res.status(200).json({ ok: true, hora: ahora, fuente: 'aisstream.io', barcos });
}
