# Verificación de acceso a evaluaciones

## Incidente y evidencia

Se reportó el mensaje «Abre el enlace completo enviado por tu reclutador» al intentar comenzar una aplicación. El enlace facilitado coincidía con el token almacenado para esa aplicación y su estado seguía siendo `creado`, sin hora de inicio.

Una comprobación de servidor sin nombre ni edad superó la validación de acceso y se detuvo en la validación de datos personales, sin iniciar la sesión. En un contexto nuevo de Chrome se confirmó que la petición contenía el código y token correctos, interceptando y cancelando el envío. **No se reprodujo el rechazo del navegador original y no se atribuye una causa definitiva a caché, portapapeles ni error del usuario.**

## Cambio

- La ruta privada recibe también el token desde los parámetros del servidor y se sirve dinámicamente.
- Cada petición del candidato consulta la URL actualmente abierta, evitando usar un parámetro anterior de la navegación cliente. El código de una ruta privada no puede combinarse con el de otra aplicación ni editarse en el formulario.
- `action: check` verifica token, servicio, estado y, cuando corresponde, cookie de reanudación. No solicita ni devuelve datos del candidato, respuestas o resultados. No escribe en base de datos, no inicia el reloj ni consume la aplicación; su respuesta no se almacena en caché. Tras comprobar la credencial, ahora conserva ese acceso en una cookie de primera parte HttpOnly, Secure en producción y SameSite=Lax.
- La pantalla muestra «Acceso privado verificado» antes de permitir comenzar. Una liga inválida se detecta en esa comprobación. El botón de reintento conserva los datos del formulario.
- No se elimina la protección del token, no se revela un token a partir del código y no se reinician sesiones ni respuestas existentes. No requiere SQL.

## Validación

Las pruebas de acceso y API comprueban URL actual frente a parámetros anteriores, respaldo de hidratación, códigos incompatibles y verificaciones repetidas sin ningún cambio en el registro. Incluyen aplicación completa, timeout parcial, PDF privado y batería anterior de 204 reactivos.

El recorrido de navegador comprueba ligas sin token y con token incorrecto, bloqueo previo al inicio, reintento conservando datos, 120 respuestas, pausas, recarga, reintento de envío y PDF. Chrome cubre el recorrido completo; WebKit móvil cubre verificación e inicio de una aplicación sintética.

La comprobación de la aplicación reportada en producción se limita a verificar el acceso. Cualquier aplicación completa de QA utiliza exclusivamente su propia institución y participante ficticios.

## Corrección ampliada tras la recurrencia

La corrección anterior no eliminó la recurrencia reportada. En el servidor, la credencial registrada seguía siendo válida y la sesión seguía sin iniciar. No hay evidencia suficiente para afirmar si el navegador original omitió la credencial o envió otra: la respuesta anterior no distinguía ambos casos.

Se sustituyó el diseño que dependía del query `?t=` en cada petición:

- La liga canónica incluye la credencial en la ruta: `/evaluacion/CODIGO/acceso/CLAVE_PRIVADA`. El parámetro de ruta tiene prioridad sobre cualquier query añadido.
- El servidor convierte las ligas anteriores antes de hidratar la pantalla.
- Una vez validado el acceso, su cookie de primera parte permite continuar incluso si después se abre la dirección sin query. El token no se obtiene a partir de un código público ni se concede acceso sin una credencial previamente validada.
- Una credencial explícita incorrecta sigue rechazándose aunque exista una cookie válida. Se distingue `PRIVATE_LINK_MISSING` de `PRIVATE_LINK_INVALID` sin revelar claves, datos personales ni resultados.
- La pantalla permite pegar la liga completa para recuperar el acceso conservando nombre, edad y empresa ya escritos. No puede cambiarse por una liga de otra aplicación o sitio.
- La cookie de acceso y la de reanudación permanecen separadas; no se reinician aplicaciones comenzadas o completadas.

Se probó la misma configuración de ocho instrumentos, 234 reactivos y 90 minutos, con calificación conocida de los datos sintéticos: 100 en escenarios con clave y 50 en los tres perfiles neutrales. Se completaron siete pausas, recarga y reanudación, pérdida deliberada del query, recuperación del formulario, un envío fallido y su reintento. Los PDF tienen diez páginas y ocho interpretaciones. También se corrigió la omisión de la octava fila del resumen PDF sin cambiar el formato de las baterías menores.

Resultados locales: 83 pruebas automatizadas aprobadas, compilaciones Next y vinext aprobadas, ESLint sin errores. Los recorridos completos se realizaron en Chrome y Edge de escritorio, Chrome y Edge con viewport táctil, Firefox estable 161 mediante WebDriver oficial y WebKit móvil mediante Playwright. Las pruebas HTTPS locales conservan Secure/HttpOnly; un certificado temporal se usa solo en QA. No se probó un equipo Windows o un teléfono físico; la emulación móvil no equivale a esas pruebas.

La distribución temporal de Firefox de Playwright no pudo arrancar en este equipo; se utilizó Firefox instalado con un perfil temporal separado y [geckodriver oficial de Mozilla](https://github.com/mozilla/geckodriver/releases). No se cambiaron las aplicaciones instaladas, sus perfiles habituales ni la seguridad de producción.

## Verificación publicada

El commit de aplicación `58e571c` pasó el despliegue de Vercel. En producción, con Supabase Auth, base de datos, RLS y Storage reales, se completó la misma batería de ocho pruebas en Chrome, Microsoft Edge, Firefox estable y WebKit. Cada navegador entregó 234 respuestas, siete pausas, reanudación tras recargar y reintento de envío; el servidor devolvió las calificaciones esperadas y un PDF privado de diez páginas con ocho interpretaciones. No se detectaron errores de aplicación en esos recorridos.

Todos los participantes, cuentas, instituciones, sesiones y PDF de esa verificación eran ficticios y propios de QA. Los catorce pasos de limpieza finalizaron correctamente. La aplicación reportada por el usuario solo se verificó sin iniciar, consumir ni alterar sus datos. Los reportes completos se conservan como artefactos locales de QA; no se incorporaron credenciales ni datos personales al repositorio.
