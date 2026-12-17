# Conservación de candidaturas y recuperación de reportes

16 de diciembre de 2026. Trabajo local en feature/microtalento-laboratorio. No se ejecutó esta migración en producción ni se publicó el código.

## Hallazgo de producción

La captura del usuario muestra `/evaluacion/IB-0036/gracias`, no IB-0028. IB-0036 conserva 234 respuestas canónicas, ocho resultados por prueba y un PDF original de diez páginas. Se descargaron mediante la sesión autorizada de Supabase el PDF y una exportación de las respuestas/resultados; se verificó el SHA-256 del archivo contra el guardado en la fila de producción. Las copias privadas quedan fuera del repositorio, con permisos de archivo 600 y carpeta 700. No se incluyen nombres, respuestas ni credenciales en este documento.

IB-0028 permanece creado, sin inicio, respuestas ni resultados. La búsqueda del 15 de diciembre en horario de México encontró una aplicación completada: IB-0036 a las 10:26. No se encontraron PDF sin asociar en los buckets de reportes. En esta base, las columnas de respuestas/resultados existentes pertenecen a sesiones_evaluacion.

La versión publicada guardaba el avance en sessionStorage y enviaba las respuestas al completar la evaluación. Sin envío confirmado, no se puede garantizar su recuperación desde Supabase. El propietario indicó posteriormente que resolvió el segundo caso y pidió detener esa búsqueda; no se continúa investigándolo. No se inventan respuestas ni se atribuye el resultado de IB-0036 a otro folio.

## Refuerzos implementados en local

- Autoguardado de respuestas de presentación en una tabla de avances privada, separado de los resultados finales. Reanudación desde el servidor, incluso sin borrador local, únicamente con la cookie de reanudación de esa aplicación.
- Guardado de la instantánea completa antes de construir/subir el PDF. Un error del archivo conserva las respuestas recuperables y permite reintentar el envío con el mismo folio.
- Revisión incremental y comparación de versión: un avance concurrente vencido se rechaza. El envío final y el guardado de avances se serializan con bloqueo de la sesión en PostgreSQL.
- El cliente muestra cuántas respuestas quedaron respaldadas; si falla la conexión, no afirma que se guardaron.
- La aplicación completada no puede modificarse ni borrarse mediante operaciones ordinarias, incluidos errores de servidor y borrados en cascada de su batería. Una aplicación iniciada no puede reasignarse a otra identidad, folio, institución o token ni regresar a creada.
- Una batería con aplicaciones conserva sus reactivos, clasificación y tiempo; para cambiarla se crea una copia.
- Índice único para access_token no nulo. Se conserva el índice único de códigos y de token de reanudación existente.
- El PDF descargado por API verifica su SHA-256 si está disponible. Si el archivo falta o no coincide, se reconstruye en memoria desde las respuestas y resultados guardados, sin recalificar, modificar el histórico ni sobrescribir el original.
- La tabla de avances tiene RLS y no concede acceso directo a anon/authenticated. La RPC solo puede ejecutarla el servidor con service_role. La API valida el secreto de la liga, la cookie, el estado, los ítems asignados y sus valores antes de guardar.

Los reportes y las respuestas se mantienen dentro del proyecto Supabase. No se añaden rastreadores ni se envían datos clínicos/de candidatos a servicios externos.

## Instalación pendiente

1. Proyecto correcto: zgkzvtdlxqtegvvuvvxq.
2. Ejecutar `supabase/migrations/202612160003_candidate_preservation.sql` una sola vez. Es independiente de los SQL del laboratorio; requiere las tablas y el sistema de reanudación existentes de Microtalento/MicroID.
3. Ejecutar `supabase/setup/COMPROBAR_CONSERVACION.sql`: ocho filas true.
4. Publicar el código revisado cuando se autorice. El autoguardado necesita tanto SQL como código nuevo. Instalar SQL no respalda retroactivamente avances que nunca llegaron al servidor.

No se reinician sesiones, rotan secretos ni reasignan resultados durante esta instalación. Los disparadores no recorren ni reescriben las filas históricas. Si existen accesos duplicados, el índice falla y la transacción se revierte para permitir revisión manual, sin eliminar filas.

## Validación

136 pruebas automatizadas aprobadas y compilaciones vinext/Next aprobadas en la revisión final. Comprobadas ligas inválidas, navegador no autorizado, nombres alternativos que no reasignan al candidato, respuestas extra/fuera de rango, solicitudes concurrentes, fallo de Storage, reintento, corrupción del archivo, bloqueo de borrado/sobrescritura y conservación del histórico. En seis configuraciones de navegador se verificaron ocho pruebas/234 respuestas, recuperación de cinco respuestas desde el servidor tras quitar el borrador sintético local, envío, reintento y PDF de diez páginas. Solo datos ficticios en las pruebas. Emulación móvil; no teléfonos físicos. El detalle y las limitaciones están en `docs/qa-microtalento-2026-12-16.md`.

## Alcance y reversión

No se puede identificar con certeza a la persona que tiene una liga antes de su primer uso: es un acceso privado por posesión del secreto. Después del inicio se vincula al registro y a su navegador. El protocolo no equivale a verificación documental de identidad.

La recuperación en otro dispositivo requiere un procedimiento de identidad/autorización independiente; no se abre una excepción automática para alguien que solo conozca el folio. Los avances no son resultados finales ni deben entregarse como una evaluación completada.

Revertir la interfaz no requiere borrar tablas ni reportes. No retirar los disparadores ni eliminar avances como respuesta automática a un problema; cualquier mantenimiento excepcional del histórico necesita un procedimiento documentado y revisado. El almacenamiento de avances y sus plazos de conservación deberán gestionarse dentro de la política de datos correspondiente; no se implementan eliminaciones automáticas.
