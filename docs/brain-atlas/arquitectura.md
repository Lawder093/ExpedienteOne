# Cerebro · Atlas neurocientífico — arquitectura

Fecha de auditoría: 2026-12-08. Rama: feature/brain-atlas. Ruta existente: /proyectos/cerebro. Sin cambios de autenticación ni base de datos.

## Diagnóstico

Next.js 16, React 19, R3F 9 y Three.js. El visor anterior tiene un buen punto de partida de controles, GLSL y carga Draco, pero fusiona 563 primitivas originales en doce capas. Su clasificación por palabras no permite identificar cada estructura y su actividad animada es decorativa. El GLB fuente procede del recurso atribuido a Z-Anatomy y BodyParts3D. La licencia y cadena de procedencia se verifican y documentan por separado; no es una segmentación clínica validada para diagnóstico.

## Integración

Se sustituye BrainExperience en la misma ruta, sin otra página paralela. El motor nuevo utiliza mallas identificadas por estructura y lado, conserva geometría original y deriva LOD comprimidos. Libros de datos separados: estructuras, referencias, escenarios, neurotransmisión y alteraciones. Validación Zod y comprobaciones de relaciones para evitar referencias o estructuras inexistentes. Los textos son españoles, con un catálogo de interfaz preparado por locale.

El motor se carga dinámicamente. La selección de una malla o de una entrada accesible comparte un único estado. Los planos de recorte son gráficos de superficie; no generan cortes histológicos ni imágenes de resonancia. Las subdivisiones prefrontales se identifican como aproximaciones macroscópicas cuando las mallas no delimitan áreas citoarquitectónicas.

El escenario dibuja conexiones didácticas entre centros de mallas, no tractografía ni actividad medida. La escala neuronal y el organismo son esquemas explícitos e independientes de las superficies anatómicas, sincronizados por selección. El sistema autónomo y el eje HHA no se presentan como un simulador clínico ni cuantitativo.

## Interfaz y rendimiento

Escena central, búsqueda lateral y ficha con niveles de detalle. En móvil controles plegables y ficha inferior nativa desplegable; la interacción táctil se activa para evitar bloquear el desplazamiento de la página. Sin WebGL se conservan la selección, las fichas, los escenarios y un mapa 2D navegable.

DPR adaptativo, LOD seleccionado antes de descargar, render demand y pausas fuera de pantalla/pestaña. Sin bloom por defecto. Recursos, workers, materiales y listeners se liberan al salir. No se agregan dependencias de ejecución. La medición en emulación no reemplaza un teléfono físico.

## Fases y validación

1. Auditoría y referencias; 2. segmentación y motor; 3. fichas y escalas; 4. escenarios y organismo; 5. pruebas, rendimiento, revisión visual y documentación. Pruebas de correspondencias geométricas, integridad científica, planos, selección, recuperación, teclado, móvil y regresión de Bolitas. Build de producción y reporte reproducible. La preparación original permaneció local; el 13 de diciembre se autorizó la integración y publicación en `main`, conservando Micro ID y Talento.
