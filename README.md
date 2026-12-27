# Gáldar en miniatura

Maqueta 3D interactiva de Gáldar (Gran Canaria) con acabado continuo de foto a anime y a tinta manga. Three.js + Vite, sin backend.

    npm install
    npm run dev      # desarrollo
    npm run build    # genera dist/

Vercel detecta Vite y usa `vercel.json`; no hacen falta variables de entorno.

## Qué hay dentro
- `src/mundo.js`: terreno, casas, mar, iglesia, plantas, nubes.
- `src/acabado.js`: pases de foto, anime y tinta.
- `src/main.js`: cámara, hora del día, lugares y controles.
- `public/datos/`: datos ya procesados.
- `pipeline/`: scripts con los que se generaron los datos (las teselas originales no se incluyen).

## Datos y límites
Ortofoto PNOA, curvas de nivel y MDT, e IGN Base: CC BY 4.0 scne.es. Ámbito: lon -15.6705 a -15.6335, lat 28.1385 a 28.1712.
El relieve se reconstruye desde curvas cada 10 m y se exagera 1,22 veces. La planta de las casas es real; alturas, colores de fachada y ventanas son estimados. La iglesia es un modelo simplificado.

## Actualizar en Vercel
Sube el contenido de `dist/` con `index.html` en la raíz, sin carpeta intermedia.
