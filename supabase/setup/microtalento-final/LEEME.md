# SQL pendiente de Microtalento

Preparado el 16 de diciembre de 2026. **Aplicado en producción el 17 de diciembre de 2026**, con autorización del propietario y respaldo privado previo. Las 33 comprobaciones pasaron y las 37 aplicaciones existentes conservaron exactamente su huella anterior. El procedimiento siguiente se conserva para instalaciones futuras; no es necesario volver a ejecutarlo en el proyecto ya verificado.

Los cuatro cambios son aditivos: laboratorio, mesa de perfiles/herramientas, conservación de aplicaciones y fichas de contacto. No habilitan pruebas nuevas ni cambian respuestas, calificaciones, identidades o reportes históricos. El instalador no asigna privilegios administrativos a usuarios.

## Cuando se autorice la activación

1. Confirmar en el Dashboard el proyecto `zgkzvtdlxqtegvvuvvxq`. Crear un respaldo de la base y conservar los archivos del Storage; una exportación SQL no incluye los PDF del Storage.
2. Probar primero en un entorno separado con datos ficticios. Ejecutar `01_REVISAR_ANTES.sql`, que solo consulta. No continuar si existen folios/accesos duplicados, tablas accesibles sin RLS o una instalación parcial de los cambios.
3. Pegar el contenido completo de `02_INSTALAR_PENDIENTES.sql` en SQL Editor y ejecutarlo. Es una transacción: crea las piezas ausentes, conserva las ya instaladas y rechaza estados parciales sin borrar datos. Puede ejecutarse de nuevo; no sustituye un control de diferencias si alguien modificó manualmente el esquema.
4. Ejecutar `04_COMPROBAR_TODO.sql`, que reúne las comprobaciones de laboratorio (8 filas), mesa (10), conservación (8) y fichas (7). Revisar los cuatro resultados: las **33 filas** deben devolver `correcto = true`. `03_COMPROBAR.sql` permite comprobar solo las fichas.
5. Repetir el resumen de conservación del primer archivo. Revisar la batería y el PDF históricos con el usuario autorizado. No probar escrituras sobre una candidatura real.
6. Publicar el código revisado solo con autorización. Las mejoras necesitan SQL y código; no están activas en la versión actualmente publicada. No hace falta pegar claves nuevas en el frontend.
7. Aplicar una batería ficticia mediante una liga nueva, comprobar autoguardado y reanudación, finalizar, descargar el PDF y verificar que la liga completada no admite otra aplicación. Confirmar acceso por paquete y aislamiento entre instituciones.

## Advertencias del editor

El editor puede advertir por `CREATE`, `ALTER`, funciones, disparadores y cambios de permisos. Revisar el archivo completo. Esta instalación no usa `DROP TABLE`, `TRUNCATE` ni elimina respuestas. Los disparadores bloquean reasignaciones/borrados de aplicaciones con evidencia; no desactivarlos para resolver un error de uso. Todas las tablas nuevas tienen RLS y restricciones del servidor.

## Reversión

Conservar la base, las revisiones y los reportes. Ante un error, no borrar tablas ni retirar protecciones: el instalador revierte su transacción si falla. Antes de volver a una versión anterior de la aplicación, comprobar que es compatible con la protección de sesiones y baterías. Deshabilitar nuevas operaciones desde la interfaz si fuera necesario y documentar cualquier intervención excepcional.

## Alcance

El autoguardado confirma respuestas recibidas por el servidor y advierte de cambios pendientes. No puede garantizar la última edición si se cierra el navegador sin conexión antes de la confirmación. No recupera retroactivamente respuestas que nunca llegaron al servidor. El laboratorio trabaja con borradores y muestras autorizadas; editar un prototipo no publica cambios en las pruebas aplicadas.
