# SimpleCMS v2 — Frontend & Sitios Estáticos (`simplecms-v2-frontend`)

Monorepo de interfaz y sitios estáticos CDN para **SimpleCMS v2**:

- **`apps/cms-admin-console`**: Consola de administración React + TypeScript + Vite compilable para producción (RBAC JWT para `admin`, `editor` y `lector`, flujo editorial en 3 pasos, métricas de `metrics-service`, gestión de Publicaciones y Secciones Landing, manejo estricto de `204 No Content`, `409 Conflict` e `Idempotency-Key`, y disparo de builds SSG).
- **`static-sites/cms-landing`**: Sitio estático principal de la plataforma SimpleCMS v2.
- **`static-sites/dev-blog`**: DevBlog estático de Aaron Santos con lectura de artículos y JSON estático (`data/content.json`).
- **`static-sites/product-landing`**: Landing estática de producto SimpleCMS Cloud.

## Arquitectura de Repositorios

- **API (`simplecms-v2-api`)**: `https://github.com/253449-code/simplecms-v2-api`
- **Backend Microservicios (`simplecms-v2-backend`)**: `https://github.com/253449-code/simplecms-v2-backend`
- **Frontend & Sitios Estáticos (`simplecms-v2-frontend`)**: `https://github.com/253449-code/simplecms-v2-frontend`

## Telemetría no bloqueante

Los sitios estáticos envían eventos `pageview`, `post_read` y `cta_click` hacia `metrics-service` usando `navigator.sendBeacon` (con respaldo `fetch(..., { keepalive: true })`) envuelto en `try/catch` silencioso para garantizar disponibilidad del 100% incluso si el servicio de métricas no está disponible.

## Compilación de producción (`cms-admin-console`)

```bash
cd apps/cms-admin-console
npm ci
npm run build
```

## Enlaces en producción

> *Se actualizarán con las URLs HTTPS en vivo tras completar el despliegue en Neon / Render / Vercel.*
