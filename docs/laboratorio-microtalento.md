# Laboratorio de Microtalento

Rama de trabajo: `feature/microtalento-laboratorio`, basada en producción `29b1aa2`. Esta entrega se prepara y verifica localmente. No ejecuta SQL ni despliega automáticamente en producción.

## Activación

1. Ejecutar **solo** `supabase/migrations/202612160001_microtalento_laboratory.sql` en el proyecto Supabase correcto. Es una migración nueva, para ejecutar una vez. Si falla, su transacción revierte la operación; no volver a ejecutar todo el historial de migraciones.
2. Ejecutar `supabase/setup/laboratorio/COMPROBAR.sql`: todas las comprobaciones deben devolver `true`.
3. Publicar la rama únicamente después de revisar la previsualización y contar con autorización. La versión actual de producción sigue funcionando sin esta migración.
4. Acceder con el Micro ID de superadministración a **Microtalento → Laboratorio**, o `/microtalento?seccion=laboratorio`. La ruta anterior `/microhub/admin?tab=laboratory` redirige a la nueva vista.

No se necesitan nuevas claves ni servicios. La copia de las rúbricas v2 utiliza el almacenamiento privado de servidor ya provisionado. La migración crea tres tablas con RLS, funciones con permisos explícitos y registros de auditoría; no altera los bancos ni las respuestas históricas.

## Uso del laboratorio

- Elegir un instrumento operativo o histórico y pulsar **Guardar copia de trabajo**. Se conservan identificador de origen y revisión inicial. No se copian candidaturas ni respuestas históricas.
- Editar nombre, instrucciones, notas, enunciados, dimensiones, alternativas, claves e inversión. Se pueden agregar reactivos Likert y escenarios, y quitar reactivos de la copia.
- Documentar el motivo y pulsar **Guardar nueva revisión**. Cada guardado agrega una revisión; no sobrescribe las anteriores. El control de concurrencia rechaza guardar sobre una revisión vencida.
- **Probar** permite recorrer cada reactivo y comprobar la recodificación o coincidencia con su rúbrica. Es una simulación de trabajo, sin código de candidato.
- **Historial** permite abrir una revisión anterior y recuperarla guardándola como una nueva. **Archivar** retira el prototipo de la selección ordinaria; puede reactivarse, conservando revisiones y muestras.
- Guardar antes de cambiar de área. Los cambios sin guardar están indicados en pantalla y bloquean cambiar de prototipo o generar muestras. El navegador avisa al intentar cerrar la página. No existe autoguardado de cada pulsación.

Los prototipos son versiones de investigación. Esta entrega no sustituye automáticamente instrumentos operativos con un borrador ni modifica las ligas emitidas. Incorporar una revisión a nuevas baterías requiere una publicación revisada y versionada. Esto mantiene estables las aplicaciones iniciadas y su motor de calificación.

## Muestras y análisis

Cada muestra queda ligada mediante clave foránea a un prototipo y una revisión inmutables. Las respuestas originales se conservan separadas de los cálculos, que se realizan en el servidor.

Se pueden generar muestras sintéticas, explícitamente etiquetadas, o importar un CSV de un pilotaje desidentificado con autorización documentada. No se consultan ni combinan automáticamente resultados de instituciones o candidatos. Los encabezados deben coincidir exactamente con la plantilla, sin nombres, correos ni códigos personales. Una celda vacía representa omisión; los valores fuera de escala se rechazan. Límite: 1 MB, 1,000 filas y 100 reactivos. La biblioteca muestra los últimos 200 prototipos/revisiones y hasta 50 muestras por revisión.

Los resultados incluyen N efectivo, omisiones, media, mediana, desviación estándar muestral (denominador N−1), frecuencias, histogramas, alfa exploratorio por dimensión homogénea y correlación corregida ítem-resto. La correlación utiliza casos completos de la dimensión, al menos tres filas y varianza no nula. Alfa utiliza `k/(k−1) × (1−Σvar(ítem)/var(suma))`, al menos dos reactivos y tres filas completas. No se estima para los perfiles de elección forzada. Se conservan estimaciones negativas para revisión; no se elimina ningún reactivo automáticamente. Una dimensión con tipos de puntuación distintos no produce un compuesto.

En las gráficas, Likert se recodifica con `6−respuesta` cuando corresponde, se transforma descriptivamente a 0–100 y se promedia; los escenarios usan coincidencias 0/1. Los promedios se calculan con todos los reactivos de cada dimensión contestados, sin imputación. Las frecuencias por alternativa corresponden a las respuestas originales. La correlación ítem-resto excluye el propio reactivo del total. Los patrones repetidos se cuentan descriptivamente y no prueban que una persona respondió dos veces.

La curva normal opcional usa media y DE de la muestra, con densidad escalada a frecuencia por intervalo. Requiere N≥5 y DE>0; no es una prueba de normalidad ni un baremo. El acceso a estas gráficas, un alfa alto o una distribución con forma de campana **no demuestra validez psicométrica**. Siguen pendientes revisión experta, entrevistas cognitivas, pilotaje pertinente, dimensionalidad, precisión, equidad y evidencia para el uso específico.

Referencias verificadas para orientar la metodología:

- [NIST, histogramas](https://www.itl.nist.gov/div898/handbook/eda/section3/eda33e.htm).
- [NIST, medidas de dispersión](https://itl.nist.gov/div898/handbook/eda/section3/eda356.htm).
- [Tavakol y Dennick (2011), Making sense of Cronbach’s alpha](https://pubmed.ncbi.nlm.nih.gov/28029643/), DOI 10.5116/ijme.4dfb.8dfd.

## Retirar ligas sin uso

En **Talento → Seguimiento**, **Retirar liga sin uso** pide una confirmación. La función de base de datos comprueba, bajo bloqueo de fila, que la aplicación pertenezca al usuario, a un espacio con licencia activa y siga creada, sin inicio, respuestas, resultados, PDF ni nombre capturado. Luego la bloquea e invalida su acceso privado. Las aplicaciones iniciadas o completadas se rechazan. La retirada no elimina folios ni auditoría, ni recicla códigos. **Mostrar ligas retiradas** permite consultar esos registros.

No se implementa borrado físico de evaluaciones históricas, datos de candidatos o baterías con aplicaciones. No se amplían los accesos clínicos de superadministración ni los permisos del histórico delegado.

## Seguridad y reversión

La API exige sesión vigente y `micro_is_root() = true` en cada solicitud, y las tablas aplican RLS. Profesionales, editores y administradores institucionales no obtienen acceso por tener una licencia. Las tablas no conceden escritura directa a `authenticated`; las funciones autorizadas registran los cambios. Las respuestas usan `private, no-store` y no se indexan. No se guardan claves nuevas ni datos de las muestras en Git, `public/` o telemetría.

Para revertir la interfaz, retirar su entrada y API conservando tablas privadas e historial. No borrar datos para revertir. El código previo puede seguir usando sus tablas originales. Las ligas retiradas continúan bloqueadas; ninguna reversión debe restaurar sus tokens antiguos.

## Verificación

`tests/laboratory-statistics.test.mjs`: cálculos de referencia, inversión, omisiones y CSV. `tests/laboratory-api.test.mjs`: rutas reales, PostgreSQL/PGlite, RLS, revisiones, archivo y retiro. `tests/laboratory-browser-flow.mjs`: edición, guardado, simulación, estadísticas y navegación a 320/390/768 px; se ejecuta mediante `scripts/verify-evaluation-browsers.mjs`. La suite existente continúa verificando aplicación, reanudación, aleatorización, calificación, PDF y aislamiento institucional. Las pruebas usan datos ficticios y no constituyen un estudio psicométrico.


Ampliación de las cuatro áreas, historial individual, perfiles y herramientas: [Mesa de revisión](laboratorio-microtalento-mesa.md).
