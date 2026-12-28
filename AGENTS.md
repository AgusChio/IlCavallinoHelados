<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

## Il Cavallino

- `web/public/`: pantallas de la tele (`tv.html`, ES5 por los navegadores de TV) y `admin.html`. `catalogo.js` define productos, precios iniciales y tiempos de los videos; también lo importa Convex.
- `web/public/video.html` (`/video`): comercial en bucle, `comercial.mp4` (1080p) y `comercial-tv.mp4` (720p). Cada archivo tiene que pesar menos de 100 MB por GitHub.
- `convex/`: precios, descuentos, agotados, clave y sesiones. API HTTP en `convex/http.js`; `web/public/config.js` apunta a producción.
- `render/`: genera los videos (`cd render && npm i && node envases.cjs --bebidas && node web.cjs`, unos 6 minutos). Usa `pantallas-animadas/`.
- Probar en local contra desarrollo: `API=<CONVEX_SITE_URL de .env.local> PORT=8099 node web/server.js`.
- Publicar: `npm run convex:prod` si cambió `convex/` o `catalogo.js`; subir `EDICION` en `tv.html` para que las teles abiertas se recarguen; la rama `gh-pages` es una copia de `web/public` con `tv.html` como `index`, `precios`, `sabores1` y `sabores2`.
- Cambiar la clave del admin: `npx convex run --prod admin:ponerClave '{"clave":"..."}'`.
