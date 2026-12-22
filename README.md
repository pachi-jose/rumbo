# Rumbo

Rumbo es una PWA en español para hacer tu examen del día en 2 minutos, descubrir tus patrones y corregir el rumbo. Es privada, gratis y sin cuenta. Es un sitio estático sin build: HTML, CSS y JavaScript puros. Funciona sin conexión gracias a un service worker.

## Archivos

- `index.html`, `styles.css`, `app.js`, `data.js`, `insights.js`: la app
- `sw.js`: service worker (caché offline)
- `manifest.webmanifest` e `icons/`: datos de instalación
- `_headers`: reglas de caché y seguridad (Netlify y Cloudflare Pages)
- `404.html`, `robots.txt`: páginas auxiliares
- `verify-pwa.mjs`: comprobación rápida de la PWA

## Probar en local

```
python -m http.server 8080
```

Abre `http://localhost:8080`. `localhost` cuenta como origen seguro, así que el service worker y la instalación funcionan. Comprobación previa a publicar:

```
node verify-pwa.mjs
```

## Publicar en tu dominio

Requisito clave: **HTTPS**. Sin HTTPS el service worker no se registra y no se puede instalar. Sube el contenido de esta carpeta tal cual a la raíz del dominio (no hay carpeta `dist`).

### Cloudflare Pages
1. Workers y Pages, Crear, Pages, Subida directa (o conecta un repositorio Git).
2. Sube la carpeta. Sin comando de build, directorio de salida `/`.
3. En Dominios personalizados, añade tu dominio. El HTTPS es automático.

### Netlify
1. Arrastra la carpeta a app.netlify.com/drop (o conecta Git sin build).
2. Domain management, Add custom domain, y sigue las instrucciones DNS. El certificado es automático.

### Hosting genérico o FTP
1. Sube todos los archivos por FTP o el administrador de archivos a `public_html` (o la raíz del sitio).
2. Activa el certificado SSL gratuito (Let's Encrypt) y fuerza HTTPS desde el panel.
3. `_headers` solo lo leen Netlify y Cloudflare Pages. En Apache o Nginx replica las reglas: `sw.js` e `index.html` sin caché, `icons/` con caché larga y el tipo `application/manifest+json` para `.webmanifest`. Ejemplo Apache en `.htaccess`:

```
AddType application/manifest+json .webmanifest
<FilesMatch "(sw\.js|index\.html)$">
  Header set Cache-Control "no-cache"
</FilesMatch>
```

Si publicas en una subcarpeta, la app usa rutas relativas y funciona igual, pero el `404.html` y `_headers` asumen la raíz.

## Instalar como app

- **Android (Chrome):** abre el sitio, menú de tres puntos, "Instalar app" o "Añadir a la pantalla de inicio".
- **iPhone/iPad (Safari):** botón Compartir, "Añadir a pantalla de inicio", Añadir. Debe ser Safari.
- **Escritorio (Chrome o Edge):** icono de instalar en la barra de direcciones, o menú, "Instalar Rumbo".

Los datos se guardan en el propio dispositivo.

## Actualizar la app

El service worker usa red primero y caché como respaldo, pero la lista de archivos precacheados solo se renueva si `sw.js` cambia. En cada actualización:

1. Edita `sw.js` y sube el número de la versión: `const CACHE = 'rumbo-v1';` pasa a `'rumbo-v2'`, luego `v3`, etc.
2. Si añades archivos nuevos, inclúyelos en la lista `FILES` de `sw.js`.
3. Ejecuta `node verify-pwa.mjs` y sube todo.

Los usuarios reciben la versión nueva al abrir la app (puede requerir cerrarla y abrirla una vez más). La versión vieja de la caché se borra sola.
