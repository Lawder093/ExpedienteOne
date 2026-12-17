# Activación de Microtalento

El propietario autorizó publicar y ejecutar los cambios de Supabase el 17 de diciembre de 2026. Autorizó expresamente conservar un respaldo privado local de las tablas y respuestas, fuera de Git.

## Base de datos

Proyecto verificado: `zgkzvtdlxqtegvvuvvxq`. Se instaló el paquete transaccional de las cuatro migraciones `202612160001` a `202612160004` mediante SQL Editor, con la sesión de Chrome autorizada.

Las 33 comprobaciones de RLS, permisos, RPC, índices y disparadores devolvieron `true`. Las 37 aplicaciones anteriores conservaron exactamente la huella de sus filas antes y después de la instalación. Se respaldaron las 23 tablas públicas, sus metadatos de estructura y los cinco PDF vinculados a aplicaciones completadas; los cinco hashes de archivos coincidieron con los almacenados.

Los respaldos contienen información confidencial y están fuera del repositorio, con permisos restringidos. Este documento no contiene identidades, respuestas, secretos de ligas ni credenciales. La exportación lógica no sustituye un respaldo integral de Auth, Storage y PostgreSQL administrado por el proveedor.

## Compatibilidad

La migración no reasigna aplicaciones, no recalifica respuestas ni reemplaza PDF históricos. La clave de presentación y la carga de instrumentos mantienen el mecanismo existente. La API acepta el envío final de una aplicación iniciada por el cliente anterior sin exigir que haya enviado un autoguardado previamente.

El laboratorio guarda prototipos y muestras por revisión sin publicar automáticamente cambios al banco operativo. La ficha de contacto conserva su propio historial y documento PDF, separados del reporte psicométrico original.

## Verificación del código

Suite de 136 pruebas aprobadas, compilación Next/vinext y lint aprobados. Seis configuraciones de navegador completaron ocho pruebas y 234 respuestas con reporte de diez páginas. La regresión de MicroID comprobó invitaciones, aislamiento y suspensión del paquete; la UI privada se verificó en Chrome/WebKit y 320/390/768 px.

La instalación real de Supabase quedó verificada. Los resultados específicos del despliegue y su prueba ficticia se registran en la entrega privada de producción para evitar publicar datos o credenciales de prueba.

## Recuperación

Mantener los respaldos y los disparadores de preservación. No eliminar las tablas ni los avances para revertir una interfaz. Conservar la versión anterior del despliegue en Vercel y comprobar compatibilidad del servidor antes de una reversión. Las aplicaciones completadas y sus PDF no deben alterarse durante el procedimiento.
