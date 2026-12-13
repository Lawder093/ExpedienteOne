# Entrega · Cerebro, atlas neurocientífico

Informe de la implementación inicial, revisada el 8 de diciembre de 2026 en `feature/brain-atlas`. La ruta pública sigue siendo `/proyectos/cerebro`. El propietario autorizó el 13 de diciembre su integración en `main` y despliegue, sobre `c1eee2e` (Micro ID y Talento). La validación de esa integración se documenta en [publicacion.md](publicacion.md). No se requieren migraciones ni cambios de Supabase.

## Implementado

- Sustitución del visor anterior en la misma página y eliminación del motor de actividad decorativa, bloom y variantes fusionadas obsoletas. Se mantienen navbar, footer, tarjeta de Proyectos y la identidad visual. La tarjeta ahora identifica el recurso como Cerebro/atlas educativo.
- 35 fichas, 64 mallas identificadas por estructura y lado; selección por superficie o lista accesible, búsqueda con o sin acentos y categorías. Dos niveles de información, conectividad, funciones, lesiones, referencias y límites.
- Opacidad, separación y filtrado de hemisferios; capas, aislamiento, recortes sagital/coronal/axial y desplazamiento del plano. Cámara por ratón, teclado y botones, presets, reset, inercia y giro automático opcional que espera tras interactuar.
- Trece escenarios con pasos manuales y conexiones didácticas dinámicas. Siete sistemas de neurotransmisión y cuatro vías dopaminérgicas. Escalas de encéfalo, neurona y sinapsis, con transición visual y mecanismos esquemáticos; no zoom microscópico real.
- Organismo esquemático: simpático, parasimpático, vago, HHA y recuperación. Ocho comparaciones educativas de lesiones/alteraciones, sin fabricar anatomía patológica ni imágenes diagnósticas.
- Alternativa 2D navegable, carga próxima al viewport, LOD antes de descarga, DPR limitado y reducción ante carga, render demand, pausa fuera de pantalla/pestaña y con movimiento reducido. Sin nuevas dependencias de ejecución.

## Validación ejecutada

| Comprobación | Resultado |
| --- | --- |
| npm test, incluida compilación Vinext | 40 pruebas correctas |
| next build, comando configurado por Vercel | Correcto, con TypeScript |
| Chrome escritorio y móvil; WebKit 26 móvil emulado | Selección, controles, capas, planos reales en material, hemisferios, escenarios, vías, escalas, organismo y 2D correctos; sin errores de página/consola en los flujos normales |
| Recuperación | Sin WebGL, modelo no disponible, pérdida de contexto y salida durante carga: correctos |
| Teclado y táctil | Flechas/zoom/reset; selección por teclado; giro con un dedo, pinza y desplazamiento vertical verificados |
| Accesibilidad automática | 12 combinaciones de vista/tamaño, 0 infracciones WCAG 2 A/AA y 2.1 AA detectadas por axe |
| Responsive | 320, 390 y 1500 px, además de orientación horizontal de móvil; sin desbordamientos en lo comprobado |
| Buffers/programas gráficos al salir | 0 retenidos tras tres entradas/salidas en cada perfil medido |

Medición de renderizado durante arrastre: **60.0 FPS en escritorio** y **60.2 FPS en emulación móvil**. Hardware: ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version). Son muestras en un Apple M2; **no son mediciones de un iPhone/Android físico ni una garantía de rendimiento en esos dispositivos**. El reloj en reposo móvil tiene un presupuesto de 30 Hz; los gestos solicitan frames adicionales.

| Recurso | Bytes | Triángulos | Mallas |
| --- | ---: | ---: | ---: |
| GLB escritorio | 1155696 | 280549 | 64 |
| GLB móvil | 821772 | 173527 | 64 |

JavaScript recibido en la ruta en frío: 1779277 bytes minificados, aproximadamente 490361 bytes gzip recalculados por archivo (12 scripts). Incluye infraestructura compartida y Three/R3F; excluye GLB, WASM, CSS y fuentes. La vista se carga dinámicamente en esta ruta y no agrega bloom.

## Límites que no se presentan como resueltos

- Revisión neuroanatómica externa y validación clínica pendientes. Algunas superficies profundas y tractos son aproximaciones registradas; las referencias prefrontales no son parcelaciones funcionales precisas. Los límites se muestran en la interfaz.
- No hay una malla segmentada completa de médula ni de anatomía periférica; el organismo es un esquema funcional. ATV, rafe y locus coeruleus no se identifican como mallas propias.
- Los esquemas de retirada distinguen hidrólisis de acetilcolina, degradación de péptidos y recaptación; la vista 2D también conserva esta distinción. El eje HHA señala glándulas suprarrenales separadas de los riñones.
- Las animaciones no son mediciones de actividad, tractografía, simulaciones fisiológicas cuantitativas ni predicciones clínicas.
- Pruebas en Safari/iOS y Android físicos y con lectores de pantalla reales pendientes. Firefox no logró iniciar por una limitación del sandbox/perfil del ejecutable de automatización; no se declara validado.
- Inicialmente solo español. IDs y catálogo de mensajes están separados del motor; un segundo idioma requiere completar traducciones.

## Archivos y documentación

- Ruta/metadatos: `app/proyectos/cerebro/page.tsx`; integración de tarjeta: `lib/projects.ts`.
- Orquestación, motor, controles, shader y calidad: `components/brain/brain-*.tsx|ts`. Interfaz, fichas, controles, selección de escenarios y esquemas: `components/brain/atlas/`, con estilos aislados.
- Datos y validación: `lib/brain-atlas/`. Bibliografía de 40 fuentes en `references.ts`; los vínculos están incluidos en cada ficha.
- Modelos, manifiesto y atribución: `public/models/atlas-*` y `public/models/README.md`. Original `brain.glb` preservado y hash comparado con su fuente publicada.
- Generación: `scripts/build-brain-atlas.mjs`, `scripts/build-brain-atlas-map.mjs`. QA reproducible: `scripts/check-brain-atlas*.mjs`, pruebas unitarias en `tests/brain-experience.test.mjs`.
- Limpieza de estilos exclusivos del visor viejo en `app/globals.css`; se preservan las reglas ajenas.
- Arquitectura: [arquitectura.md](arquitectura.md). Uso/ejecución/extensión: [uso-y-extension.md](uso-y-extension.md). Fuentes y límites: [ciencia-y-modelos.md](ciencia-y-modelos.md).

Los reportes JSON y capturas locales se encuentran en la carpeta ignorada `.ecosystem-preview/qa/brain-atlas/final`; no forman parte del bundle. Las herramientas de generación, navegador y auditoría se instalaron fuera del proyecto.

## Reversión e integración

La rama principal y el checkout que contiene MicroLab y las páginas legales permanecen separados de este trabajo. Para revisión usar el worktree del atlas. Antes de fusionar, revisar el cambio puntual en la tarjeta Cerebro de `lib/projects.ts` si otra rama ha incorporado proyectos adicionales. No hacen falta cambios de base de datos.

Si se publica posteriormente, la reversión consiste en revertir el commit exclusivo del atlas y restaurar los componentes y modelos anteriores de Git. No eliminar ni sustituir el trabajo no relacionado de otras ramas.
