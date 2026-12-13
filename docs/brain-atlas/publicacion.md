# Promoción de Cerebro a main

13 de diciembre de 2026. Integración sobre `c1eee2e`, la versión publicada de Micro ID y Talento. El propietario autorizó el despliegue del atlas previamente preparado en `feature/brain-atlas`.

## Alcance

- Sustituye el visor anterior en `/proyectos/cerebro`; encabezado, metadatos y tarjeta de Proyectos utilizan Cerebro.
- Incorpora las fichas, modelos segmentados, controles, escenarios y alternativa 2D descritos en `entrega.md`.
- Mantiene la navegación institucional y el resto del ecosistema. Los archivos de API, permisos, Micro ID, mesa de MicroHub, Talento y Supabase no cambian respecto de `c1eee2e`.
- No se publican los experimentos pendientes de MicroLab ni los cambios legales de otros checkouts. No hay SQL que ejecutar para este módulo ni nuevas dependencias de producción.
- La raíz de compilación y de trazado de archivos de Next queda limitada al proyecto, evitando la detección de otros lockfiles del equipo.
- La detección inicial del navegador ocurre después del primer pintado y cancela su callback al desmontar. El cambio de escala restablece la disponibilidad desde la acción del usuario. Los atributos de diagnóstico se actualizan mediante la API del DOM, sin modificar directamente valores devueltos por hooks.

## Verificación de la promoción

17 pruebas seleccionadas aprobadas: atlas, Bolitas de emoción, autenticación del cliente y renderizado público. Se revisaron y corrigieron los avisos de lint de los componentes modificados. Los dos GLB coinciden por SHA-256 con la versión revisada, con 64 mallas cada uno: 1,155,696 bytes en escritorio y 821,772 bytes en móvil.

La compilación Vinext se completó. Los intentos de repetir toda la suite y la compilación final local se interrumpieron por la presión de memoria del equipo; no se presentan como ejecuciones completas aprobadas. La compilación definitiva y TypeScript se comprueban en el despliegue de Vercel con `next build`, antes de confirmar la publicación. Los recorridos del atlas y Talento en producción se guardan como evidencia local de esta promoción, sin credenciales ni información de personas reales.

La validación del 8 de diciembre y sus mediciones históricas se conservan en `entrega.md`, con su fecha y limitaciones. No se convierten en mediciones nuevas de teléfonos físicos ni en validación científica externa.

## Comprobación reproducible

```sh
npm ci
npm run lint
npm test
npx next build
ATLAS_BASE_URL=https://microrealidades-4iw3.vercel.app ATLAS_WEBKIT=1 node scripts/check-brain-atlas.mjs
ATLAS_BASE_URL=https://microrealidades-4iw3.vercel.app node scripts/check-brain-atlas-recovery.mjs
```

Las pruebas de navegador requieren Playwright externo y sus navegadores, como se explica en `uso-y-extension.md`. No añaden librerías al sitio ni escriben datos clínicos.

## Reversión

Revertir únicamente el commit de esta promoción y volver a desplegar, o restaurar el despliegue anterior de Vercel. La operación no requiere revertir bases de datos ni modificar baterías, sesiones o PDF de Talento. Se conserva `brain.glb` como fuente atribuida; se retiran solamente variantes y componentes del visor obsoleto.
