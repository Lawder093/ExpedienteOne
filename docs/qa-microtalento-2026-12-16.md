# Microtalento: entrega local y QA

Fecha: 16 de diciembre de 2026. Rama: `feature/microtalento-laboratorio`. Base: `29b1aa2`.

## Estado de publicación

Trabajo local, sin commit, push, despliegue ni ejecución de migraciones en producción. La web en uso conserva su versión actual. Los cambios de esta entrega requieren código y SQL cuando el propietario autorice su activación.

## Cambios funcionales

- Microtalento tiene una vista propia junto a MicroHub y concentra baterías, ligas, seguimiento, resultados/PDF, laboratorio y administración. Conserva MicroID, permisos por paquete e institución y rutas de candidatos existentes.
- Resultados y PDF recupera la consulta de aplicaciones completadas. El PDF original se verifica con su hash cuando existe; un archivo ausente o corrupto puede reconstruirse desde los resultados históricos sin recalificar ni sobrescribir el registro.
- Cada candidatura dispone de una ficha de contacto independiente: nombre, edad, pretensión económica, origen, escolaridad, experiencia, referencias, seguimiento de psicometría y notas. Guarda revisiones y un motivo de cambio. Tiene PDF propio. No reasigna ni modifica la identidad, respuestas o reporte original de la aplicación.
- El laboratorio privado incluye Psicometría, Estadísticas, Perfiles y Herramientas. Los prototipos y recursos se versionan; editar un reactivo no altera los demás ni publica una prueba nueva automáticamente. Las muestras sintéticas y los pilotos autorizados permanecen ligados a su revisión.
- Las ligas sin usar pueden retirarse de forma lógica. Las aplicaciones iniciadas o con evidencia no se borran ni se reasignan. La batería aplicada conserva su contenido; para otro puesto se duplica.
- El avance se respalda en el servidor con control de revisión. La interfaz muestra respuestas confirmadas y errores de conexión. Advierte al cerrar con cambios pendientes. El envío guarda una instantánea antes de generar/subir el PDF.
- Corregido un desbordamiento específico de WebKit en el grupo de campos de la ficha a 320 px: el `fieldset` conserva su semántica y contiene una cuadrícula independiente. No se oculta contenido para aprobar la prueba.

## Comprobaciones terminadas

| Área | Evidencia local | Resultado |
| --- | --- | --- |
| Suite automatizada | `npm test`: compilación vinext y pruebas de API, SQL, permisos, calificación, preservación, laboratorio, fichas y navegación | 136 aprobadas, 0 fallidas, 0 omitidas |
| Compilación Vercel/Next | `next build`, con configuración ficticia | Aprobada |
| Calidad | `npm run lint`, `git diff --check` | Aprobados |
| Candidatos | Chrome y Edge de escritorio/móvil emulado, Firefox de escritorio, WebKit móvil emulado | 6 recorridos completos; 8 pruebas, 234 respuestas y PDF de 10 páginas en cada uno; sin errores `pageerror` |
| Reconexión | Fallo de autoguardado, borrador local sintético retirado, reanudación desde servidor y fallo/reintento del envío final | Recuperadas 5 respuestas confirmadas; calificación y respuestas canónicas coinciden |
| Concurrencia | 25 generaciones simultáneas, doble inicio y doble envío, revisión de borradores/fichas | Folios, secretos e identificadores únicos; una operación ganadora y conflictos controlados |
| Conservación | Reaplicar dos veces el instalador sobre histórico sintético con respuestas, resultados y PDF | Registro original idéntico; instalación parcial rechazada con reversión |
| SQL nuevo | RLS, permisos, RPC, integridad e historial | 33 comprobaciones `correcto = true` en base sintética |
| Revisión visual PDF | Renderizadas e inspeccionadas las 10 páginas del reporte sintético, la ficha sintética y el borrador privado | Texto legible, sin superposiciones ni cortes; ficha independiente del reporte |
| Laboratorio y fichas | Chrome y WebKit; 320, 390 y 768 px; teclado, descarga, persistencia, historial y permisos | Aprobados; sin desbordamiento ni cambio de respuestas/PDF |
| Sitio público | 19 rutas internas, redirecciones antiguas, 404 y 5 API privadas sin sesión | Rutas 200, desconocida 404 y API 401 |
| Navegación | 320, 390, 768 y 1440 px | Enlaces visibles y sin desbordamiento |
| MicroID y paquetes | Invitación, registro, aceptación, acceso operativo y suspensión del servicio; mesa en Chrome y WebKit | Nuevo usuario sin resultados ajenos; acceso retirado al suspender el paquete; histórico conservado al duplicar batería |
| Regresión de proyectos | Bolitas: 8 rondas, reintento amable, omisión de representación y reinicio. Cerebro: búsqueda anatómica y selección de Hipocampo | Aprobada dentro de ese alcance |

La suite emite una advertencia de puerto WebSocket 24678 por arranque de herramientas de desarrollo durante las pruebas paralelas. No impidió compilación ni pruebas; no corresponde a un error registrado en el recorrido del navegador de producción local.

## Seguridad y datos históricos

La revisión de producción se limitó a consultas y descargas autorizadas. Se comprobó el folio recuperado con 234 respuestas, ocho pruebas y su PDF original; las copias privadas están fuera de Git. El segundo caso quedó fuera de investigación por instrucción posterior del propietario.

La auditoría observó RLS en las tablas relevantes, ausencia de tablas públicas accesibles por clientes sin RLS, ausencia de folios/accesos duplicados, buckets de reportes privados y ausencia de sesiones activas sin secreto de reanudación. Los objetos nuevos de laboratorio, avances y fichas seguían pendientes de instalación; no se presentan como activos.

No se incluyen en esta documentación nombres de candidatos, respuestas, claves ni secretos de ligas. La ficha real recibida se conserva como borrador privado sin asignación de folio confirmada. No se copian esos datos a otras personas.

## Límites de la verificación

- Se probaron navegadores ejecutados en macOS y emulación móvil; no teléfonos físicos ni Edge/Chrome en Windows. WebKit no equivale a una prueba realizada en un iPhone real.
- La base local usa PostgreSQL embebido PGlite, con Auth y Storage simulados. La instalación en Supabase real y el envío de correos necesitan una prueba de integración posterior, autorizada y con datos ficticios.
- Un respaldo solo protege respuestas confirmadas por el servidor. La última edición sin conexión o antes del acuse puede perderse al cerrar. No se promete recuperación retroactiva de datos no enviados.
- La liga es privada por posesión de su secreto antes del primer uso; después se vincula a la aplicación y al navegador. No constituye verificación documental de identidad ni permite traslado libre a otro dispositivo.
- Las comprobaciones de Cerebro son de navegación/selección; no certifican FPS, consumo GPU ni toda su evidencia científica. El rastreo público no incluye artículos que no existen en la base sintética ni enlaces externos.
- Las estadísticas del laboratorio son exploratorias. Un histograma, una curva normal de referencia o alfa no demuestran validez psicométrica ni eficacia de contratación. No se hicieron estudios empíricos con candidatos reales.
- El acceso delegado a resultados históricos es de lectura; una licencia o rol de superadministrador no habilita por sí solo lectura global de contenido psicológico.

## Activación posterior

Consultar `supabase/setup/microtalento-final/LEEME.md`. Orden: respaldo y comprobación de proyecto, revisión de solo lectura, instalador aditivo, 33 comprobaciones, comparación del histórico, despliegue autorizado y prueba ficticia de punta a punta en producción. No ejecutar ahora mientras las aplicaciones reales estén en curso.

## Archivos y ejecución

La lista completa de archivos cambiados se entrega aparte, obtenida de Git. Los componentes principales son `super-battery-01`, `microhub-workbench`, `talent-contact-sheet`, los paneles de laboratorio y las rutas de API de evaluaciones/administración. Los esquemas y cálculos se mantienen en `lib/`; las cuatro migraciones están fechadas `202612160001` a `202612160004`.

Pruebas reproducibles: `npm test`, `npm run lint`, compilación Next con variables ficticias y los scripts `verify-evaluation-browsers.mjs`, `verify-microhub-workbench.mjs` y `verify-site-links.mjs`. Los scripts E2E requieren los ejecutables indicados en sus variables `E2E_*`, usan puertos locales 4881/4892/4893 y deben ejecutarse secuencialmente. Para candidatos usar HTTPS local con certificado confiable; no debilitar cookies `Secure` para probar sobre HTTP. El recorrido privado utiliza Auth simulado en loopback por separado.

## Reversión

No eliminar tablas, reportes, avances, revisiones ni disparadores de preservación. Un fallo durante el instalador revierte la transacción. Conservar el código y esquema compatibles; ante una incidencia deshabilitar nuevas operaciones y revisar el caso sin alterar aplicaciones reales. No hay limpieza automática de datos ni publicación automática de prototipos.
