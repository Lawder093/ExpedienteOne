# Laboratorio de Microtalento · Mesa de revisión

Implementación local del 16 de diciembre de 2026. Rama `feature/microtalento-laboratorio`. Acceso: `/microtalento?seccion=laboratorio`, únicamente superadministración. Se conserva la identidad visual y la autenticación Micro ID existente.

## Las cuatro secciones

**Psicometría.** Biblioteca de los 13 bancos actuales e históricos. Cada copia conserva su test de origen. Se pueden editar instrucciones, dimensiones, enunciados, alternativas, rúbricas, puntuaciones e inversión. Se agregan o retiran reactivos de la copia; no del banco operativo. El guardado de un único ítem reconstruye la nueva revisión en el servidor desde la versión vigente y conserva exactamente los demás reactivos. Si existen cambios pendientes en otros campos, primero deben guardarse juntos o descartarse. Una edición simultánea con revisión vencida es rechazada.

Cada ítem mantiene su ID dentro del prototipo. Su número de revisión aumenta cuando cambia su definición o se reincorpora después de retirarlo. El historial se deriva de las instantáneas inmutables del test: no se mantiene una segunda definición mutable que pueda divergir. Cambiar solo el título del test no incrementa la revisión de sus ítems. Restaurar una definición anterior crea una revisión nueva; no reescribe el pasado. Dos prototipos diferentes tienen historias independientes aunque procedan del mismo instrumento.

El historial individual presenta enunciado, definición, motivo, fecha y revisión del test. Para cada muestra de la revisión se puede consultar cuántos registros contienen respuesta para ese ítem y abrir sus estadísticas. No se suman muestras porque podrían contener registros solapados. Los registros no acreditan personas únicas.

**Estadísticas.** Importación de matrices desidentificadas con autorización y referencia del protocolo, o simulación explícita de 80 filas para comprobar el software. Cada muestra pertenece a una revisión inmutable. Se muestran N observado/completo, media, mediana, desviación estándar muestral, omisiones, frecuencias originales, histogramas y curva normal opcional como referencia visual. No se imputa información faltante.

Por dimensión homogénea se estima alfa exploratorio; por ítem, correlación corregida ítem-resto, sensibilidad del alfa sin ese ítem y extremos de respuesta Likert recodificada. Estos últimos indicadores pueden consultarse desde la auditoría individual en Psicometría. La sensibilidad conserva los mismos casos completos de la dimensión. No se estima alfa para los perfiles de elección forzada ni se combinan puntuaciones de tipos heterogéneos. Cuando no hay N, varianza o número de ítems suficientes se indica «No estimable».

La comparación A → B admite dos muestras del mismo prototipo, incluso de revisiones distintas. Expone N, procedencia, medias, omisiones y alfa por dimensión, diferencias descriptivas B − A y comparación individual. Identifica las definiciones que cambiaron. No se supone emparejamiento, equivalencia entre versiones ni causalidad. No hay puntuación automática de «calidad» ni clasificación de versiones como mejores. Se exportan originales en CSV y resúmenes/comparaciones en JSON.

**Perfiles.** Cuatro plantillas originales para alta dirección, gerencia, mando medio y coordinación. Cada perfil permite editar propósito, nivel de responsabilidad, responsabilidades, competencias observables, pesos, preguntas conductuales, anclajes y pasos del proceso. Admite agregar/quitar competencias y pasos, archivar/reactivar, revisar versiones y restaurar mediante una revisión nueva. Son definiciones de trabajo, no perfiles validados ni puntos de corte para contratar.

**Herramientas.** Cuatro plantillas operativas editables: entrevista estructurada, matriz de evidencias de selección, guía de referencias y plan de incorporación. Comparten el editor versionado de recursos sin duplicar servicios. Se descargan la definición JSON y la rúbrica CSV; esta última neutraliza fórmulas en los campos de texto. Incluyen un ensayo en memoria de la rúbrica ponderada y una lista de pasos. La media solo se calcula con todas las competencias valoradas (1–5); no genera una recomendación de contratación. El ensayo se reinicia y no guarda datos de candidatos.

## Aplicaciones reales y evidencia de investigación

El botón «Consultar número de aplicaciones» consulta conteos globales de metadatos para el banco operativo de origen: sin iniciar, en curso, completadas y bloqueadas/retiradas; también respuestas presentes por ítem en aplicaciones completadas. Una aplicación completada puede tener omisiones si agotó el tiempo. Una aplicación asignada a una batería no demuestra que se haya respondido cada test.

Los conteos usan el identificador del instrumento y la batería persistida. No reconstruyen un historial de cambios externos en baterías ni equiparan una copia de laboratorio con su banco de origen. No devuelven identidades, organizaciones, respuestas originales, puntuaciones ni resultados individuales. No constituyen validación psicométrica. Las matrices de candidatos no se importan automáticamente para investigación o analítica propia.

Las muestras del laboratorio se clasifican y conservan por separado como sintéticas o pilotajes autorizados. La evidencia de validez, estabilidad temporal, estructura factorial, funcionamiento diferencial, validez de criterio, representatividad de la muestra y capacidad predictiva requiere estudios específicos que este software no sustituye. No se implementó omega, análisis factorial, normas poblacionales ni decisiones automáticas de empleo.

## Seguridad y persistencia

- Las API verifican sesión y `micro_is_root()` en cada solicitud, sin confiar en roles del navegador.
- RLS en las cinco tablas del laboratorio. Clientes autenticados tienen SELECT condicionado a root; no INSERT, UPDATE o DELETE directos.
- Guardados, archivo y registro de muestras pasan por RPC con `security definer`, `search_path=''` y verificación root en la base. La revocación de root cierra el acceso aun con un token previamente emitido.
- Revisiones append-only, claves foráneas, motivos obligatorios, bloqueo de fila y comparación de revisión esperada.
- Bitácora administrativa de IDs, revisión y tipo de operación; no copia enunciados ni respuestas a la bitácora.
- Respuestas privadas con no-store/noindex. Ninguna clave service_role se envía al frontend.
- El índice de muestras calcula tamaños y conteos en PostgreSQL para evitar transportar matrices completas al abrir la biblioteca. La descarga/análisis de una muestra concreta sigue autorizado y validado en servidor.
- Se conservan los instrumentos operativos, tokens de candidatos, motor de aleatorización, calificación, resultados y generación de PDF existentes. Las revisiones del laboratorio requieren integración y revisión antes de convertirse en un banco operativo nuevo.

## SQL necesario

No se han ejecutado estas migraciones en producción en esta entrega.

1. Si falta el laboratorio inicial: `supabase/migrations/202612160001_microtalento_laboratory.sql`.
2. Ampliación de las cuatro áreas: `supabase/migrations/202612160002_laboratory_workbench.sql` (requiere la anterior).
3. Verificar con `supabase/setup/laboratorio/COMPROBAR.sql`: ocho filas true.
4. Verificar con `supabase/setup/laboratorio/COMPROBAR_MESA.sql`: diez filas true.

Proyecto esperado: `zgkzvtdlxqtegvvuvvxq`. Comprobar el identificador en la URL del dashboard antes de ejecutar. Si la primera migración ya está instalada, no volver a ejecutarla. Las dos migraciones nuevas crean estructuras y funciones; no eliminan respuestas, resultados ni PDFs.

## Límites operativos

Máximo 200 prototipos/recursos en la biblioteca, 100 ítems por test, 1,000 filas y 1 MB por muestra, 200 muestras en el índice y 1,000 revisiones del test para la reconstrucción del historial individual. Cuando el índice o historial alcanza su límite se avisa; los datos anteriores no se eliminan. El historial de recursos muestra hasta 200 revisiones. Los guardados son explícitos y no hay autoguardado. Se impide cambiar de sección interna con ediciones pendientes y se advierte al cerrar/recargar; cambiar a otra página del ecosistema puede desmontar el editor. Guardar antes de abandonar Microtalento.

No se publican automáticamente pruebas experimentales. No se ejecutan migraciones remotas, commits, push ni despliegue con esta entrega. El laboratorio no modifica permisos clínicos ni concede al superadministrador lectura libre de expedientes.

## Fuentes metodológicas verificadas

- Tavakol, M., y Dennick, R. (2011). Making sense of Cronbach’s alpha. DOI: [10.5116/ijme.4dfb.8dfd](https://pubmed.ncbi.nlm.nih.gov/28029643/).
- Raykov, T. (2007). Reliability if deleted, not 'alpha if deleted': evaluation of scale reliability following component deletion. DOI: [10.1348/000711006X115954](https://pubmed.ncbi.nlm.nih.gov/17971267/). Advierte de las limitaciones de utilizar alfa sin ítem como criterio de revisión.
- [IBM SPSS · Reliability Analysis: Statistics](https://www.ibm.com/docs/en/spss-statistics/30.0.0?topic=analysis-reliability-statistics): definiciones de correlación ítem con el resto de la escala y alfa sin ítem.
- [NIST · Histogram](https://www.itl.nist.gov/div898/handbook/eda/section3/eda33e.htm): distribución e interpretación exploratoria.

## Archivos principales

- `components/admin/laboratory-panel.tsx` y `.module.css`: navegación y editor.
- `components/admin/laboratory-insights.tsx`: uso, auditoría individual y comparación.
- `components/admin/laboratory-resources.tsx`: perfiles, herramientas y ensayo de rúbrica.
- `lib/laboratory.ts`, `laboratory-statistics.ts`, `laboratory-insights.ts`, `laboratory-resources.ts`, `laboratory-server.ts`: validación, cálculo, fuentes e historia.
- `app/api/admin/laboratorio/route.ts`: operaciones privadas.
- Las dos migraciones y los dos verificadores SQL indicados arriba.
- `tests/laboratory-api.test.mjs`, `laboratory-statistics.test.mjs`, `laboratory-workbench.test.mjs`, `laboratory-browser-flow.mjs`: integración, cálculos, permisos y navegador.

Reversión de aplicación: volver al código anterior sin borrar las tablas nuevas. Las aplicaciones operativas conservan sus IDs, respuestas y PDFs. Si se desea retirar temporalmente la interfaz, ocultar la entrada Laboratorio manteniendo los datos y controles de acceso. No ejecutar DROP de tablas para revertir la interfaz.
