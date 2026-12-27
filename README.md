# Gáldar en miniatura

Maqueta 3D de Gáldar (Gran Canaria) con aspecto anime: https://tinygaldar.vercel.app/

Hecha por Mau Ojeda, [@ItsMauOjeda](https://x.com/ItsMauOjeda).

- 7.900 edificios con su planta, pisos y época reales, relieve y costa reales
- Museos, restaurantes, playas (21) y transporte público, con búsqueda
- Aviones y barcos en directo
- Modo submarino: fondo de la costa, cuevas, arcos, el pecio de El Agujero y bancos de peces
- Español e inglés

## Ponerla en marcha

    npm install
    npm run dev      # desarrollo (sin tráfico en directo)
    npm run build    # genera dist/

Vercel detecta Vite y publica cada cambio de `main`. Las funciones de `api/` se despliegan solas.

## Barcos en directo

Los aviones funcionan sin clave. Los barcos usan [aisstream.io](https://aisstream.io), que es gratis pero pide registrarse:

1. Crea una cuenta y una API key en aisstream.io.
2. En Vercel, abre el proyecto → Settings → Environment Variables y añade `AISSTREAM_API_KEY`.
3. Vuelve a desplegar.

Sin la clave la web funciona igual y avisa de que los barcos no están conectados. No pongas nunca la clave en el código.

## Qué hay dentro

| Archivo | Qué hace |
| --- | --- |
| `src/lugares.js` | Sitios, líneas de guagua, puntos de buceo y textos en los dos idiomas |
| `src/relieve.js` | Terreno, cortes del bloque, mar y fondo marino |
| `src/teselas.js` | Ortofoto nítida del IGN, cargada solo donde se mira |
| `src/casas.js` | Edificios y fachadas |
| `src/piezas.js` | Iglesia, faro, molinos, plantas, aviones, barcos y la ola de El Frontón |
| `src/submarino.js` | Cuevas, pecio, corales, peces y buceadores |
| `src/directo.js` | Tráfico real en el mapa |
| `src/acabado.js` | Tinta, trama y color anime |
| `api/` | Funciones que consultan aviones y barcos |
| `pipeline/` | Guiones con los que se generaron los datos de `public/datos` |

Para añadir o corregir un sitio basta con editar `src/lugares.js`.

## Datos

- Relieve MDT05, ortofoto PNOA y curvas e isóbatas: IGN, CC BY 4.0 [scne.es](https://www.scne.es)
- Batimetría mar adentro: EMODnet Bathymetry
- Edificios: Dirección General del Catastro (servicio INSPIRE)
- Aviones: [adsb.lol](https://adsb.lol) (ODbL). Barcos: aisstream.io

## Qué es estimado

Colores, puertas y ventanas de las fachadas (según la época de cada casa), la forma de rocas y cuevas, y la posición de los puntos de buceo y del pecio. El fondo marino se exagera 2,4 veces en el modo submarino. Peces, buceadores, aviones y barcos se dibujan más grandes que en la realidad.
