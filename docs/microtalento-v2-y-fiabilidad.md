# Microtalento v2 y archivo interno de fiabilidad

Las revisiones siguen siendo experimentales y no constituyen validación psicométrica. El despliegue requiere el bucket privado y la rúbrica de servidor descritos aquí.

## Activación del archivo privado

1. Revisar y ejecutar en el SQL Editor de Supabase únicamente `supabase/migrations/202612140001_private_reliability.sql`.
2. El script crea o configura el bucket `microtalento-fiabilidad` como privado, con un límite de 3 MB. No altera respuestas, baterías, usuarios ni resultados clínicos.
3. Después de publicar el código con autorización, entrar con Micro ID a `/microtalento?seccion=fiabilidad` y abrir **Fiabilidad · Interno**. La ruta anterior `/microhub/admin?tab=reliability` continúa mediante redirección.
4. Cargar el informe PDF, el registro CSV y los anexos autorizados desde los archivos privados del titular. No incorporar esos documentos a `public/`, Git, el catálogo público o las publicaciones.
5. Elegir el tipo de documento antes de cargarlo. Se admiten PDF, CSV UTF-8, Markdown UTF-8 y JSON. Cada carga genera otro archivo; no reemplaza versiones previas. El tipo de archivo se valida en servidor.

El permiso es exclusivamente `micro_is_root() = true`, con sesión e identidad activas. No se obtiene mediante correo, metadatos de registro, rol editorial, licencia de Microtalento o administración institucional. No se amplían los permisos de acceso clínico del superadministrador.

Los archivos se descargan mediante una API autenticada, sin enlaces públicos ni URL firmadas reutilizables. Cada listado, carga y descarga vuelve a verificar el permiso y que el bucket continúe privado. Las respuestas usan `private, no-store`, `Vary: Authorization`, `nosniff` y exclusión de indexación. Una política RLS restrictiva impide acceso directo desde `anon` y `authenticated`, incluso si otra política permisiva existiera. Las operaciones de Storage se realizan con la credencial del servidor después de autorizar al usuario.

El archivo es un repositorio documental: subir un coeficiente o informe no aprueba un instrumento ni actualiza automáticamente una afirmación de fiabilidad. La revisión especializada, metodología, versión, muestra, incertidumbre y autorización de uso deben quedar documentadas.

## Rúbrica privada de servidor

El repositorio es público. Las claves reales v2 no se incluyen en Git, archivos estáticos ni pruebas públicas. El archivo inmutable `microtalento-fiabilidad/scoring-v2.json` se provisiona en Storage privado; el servidor lo descarga con su credencial existente y verifica la huella SHA-256 fijada para esta versión. No se muestra como documento del archivo administrativo. Si falta, cambia o falla su descarga, se rechaza la calificación sin generar resultados incorrectos. Las versiones históricas mantienen sus reglas originales.

La copia local de QA se conserva en `.private-scoring/`, excluida de Git. Las pruebas públicas usan rúbricas sintéticas; verificar el contenido editorial y la integración con las claves auténticas exige ese artefacto privado. `MICROTALENTO_TEST_KEYS_JSON` se ignora en producción. No sobrescribir el artefacto durante aplicaciones activas: otra rúbrica requiere otra versión, huella y revisión. La caché es exclusivamente de servidor.

## Versiones de instrumentos

Los cinco bancos de escenarios incorporan identificadores independientes terminados en `_v2`. Los ítems v2 también tienen identificadores independientes. Las versiones anteriores y sus claves no se cambian. Se conservan las plantillas históricas exportadas; la interfaz de configuración utiliza las nuevas plantillas y ofrece ocho instrumentos actuales.

Las nuevas baterías y sus duplicados normalizan los bancos a la revisión vigente. Al generar una nueva liga desde una batería anterior, el servidor crea una copia v2 y vincula a ella solamente la aplicación nueva. La respuesta y la interfaz informan esta actualización. La batería y las ligas ya emitidas conservan su configuración original. No se recalifican resultados previos.

En v2, los porcentajes de escenarios expresan coincidencias con una rúbrica editorial exploratoria, sin bandas de aptitud ni cortes de contratación. Los perfiles de autoinforme no se incorporan como aciertos al compuesto de escenarios. Los informes incompletos se identifican como tales.

## Presentación por aplicación

- El servidor usa Fisher–Yates con una secuencia HMAC-SHA-256 ligada a la sesión. El muestreo de enteros rechaza el resto para evitar sesgo por módulo.
- Se permutan reactivos dentro de cada prueba y alternativas de opción múltiple. Se conserva el orden de las pruebas, sus descansos y las anclas 1–5 de las escalas Likert.
- Las alternativas de la aplicación reciben valores opacos. El cliente no recibe la clave ni el mapa de decodificación. El servidor valida la selección y la traduce a la respuesta canónica antes de calificar, guardar y generar el PDF.
- La permutación es reproducible durante la sesión: recargar, reanudar y reintentar no cambia el significado de una respuesta guardada en el navegador.
- Las aplicaciones que contienen una revisión v2 usan esta presentación; las ligas históricas v1 conservan su presentación original.

Antes de activar v2 en producción, fijar una variable **solo de servidor** `EVALUATION_PRESENTATION_SECRET` estable, aleatoria y de al menos 32 bytes. Se puede generar localmente con `openssl rand -hex 32`; no guardar su valor en Git ni usar un prefijo `NEXT_PUBLIC_`. No rotarla mientras existan aplicaciones v2 en curso. Si no se configura, se utiliza la credencial de servidor de Supabase; rotar esa credencial cambiaría las presentaciones activas que dependan de ella.

Se mantiene el mismo contenido y cobertura entre aplicaciones de una versión; varía la presentación. No se implementa muestreo de subconjuntos, formas alternativas equiparadas ni generación automática de reactivos. La equivalencia psicométrica ante cambios de orden sigue pendiente de estudio.

## Verificación y reversión

Pruebas de contenido y presentación: `tests/evaluation-randomization.test.mjs`. Autorización y RLS del archivo: `tests/reliability-access.test.mjs`. Integración de ligas, versiones, reanudación, almacenamiento, calificación y PDF: `tests/leadership-api.test.mjs`. Recorridos en navegadores: `scripts/verify-evaluation-browsers.mjs`, con la configuración local de QA y datos exclusivamente sintéticos.

El informe de resultados de QA y las observaciones del banco se conservan fuera del repositorio compartido. No son estudios psicométricos con personas.

Para retirar el archivo, ocultar la pestaña y bloquear la API; mantener el bucket privado y conservar los documentos. No hace falta borrar tablas ni archivos. Para detener nuevas aplicaciones v2, suspender su creación y ofrecer una versión explícitamente seleccionada; **no retirar del catálogo ni cambiar** los bancos o la presentación que todavía necesiten las sesiones ya emitidas. Un rollback completo al código anterior no podría aplicar una sesión v2, por lo que debe conservarse su soporte hasta concluirlas.

## Fuentes conceptuales y revisión pendiente

Los casos son originales, no copias de instrumentos licenciados. Estas fuentes orientan contenido y revisión; no validan los bancos por asociación ni sustituyen el contexto legal mexicano o un panel experto:

- [APA, Ethical Principles and Code of Conduct](https://www.apa.org/ethics/code): límites, competencia y confidencialidad como marco conceptual.
- [AHRQ, TeamSTEPPS 3.0](https://www.ahrq.gov/teamstepps-program/index.html): comunicación y coordinación de equipos.
- [CDC, Clinical Testing and Diagnosis for Autism](https://www.cdc.gov/autism/hcp/diagnosis/index.html): criterios y evaluación contextual.
- [NICE CG170, recomendaciones](https://www.nice.org.uk/guidance/cg170/chapter/recommendations): apoyos individualizados y sensibilidad al contexto.
- [OMS, declaración sobre vacunas y autismo](https://www.who.int/news/item/11-12-2025-statement-gacvs-vaccines-autism): ausencia de respaldo a una relación causal en la evidencia revisada.

Pendientes: revisión experta de cada rúbrica y distractor, entrevistas cognitivas, pilotaje, análisis de dimensionalidad y precisión, equidad y evidencia para el uso laboral concreto. La corrección del formato no establece estos resultados.
