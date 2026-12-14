# Verificación de acceso a evaluaciones

## Incidente y evidencia

Se reportó el mensaje «Abre el enlace completo enviado por tu reclutador» al intentar comenzar una aplicación. El enlace facilitado coincidía con el token almacenado para esa aplicación y su estado seguía siendo `creado`, sin hora de inicio.

Una comprobación de servidor sin nombre ni edad superó la validación de acceso y se detuvo en la validación de datos personales, sin iniciar la sesión. En un contexto nuevo de Chrome se confirmó que la petición contenía el código y token correctos, interceptando y cancelando el envío. **No se reprodujo el rechazo del navegador original y no se atribuye una causa definitiva a caché, portapapeles ni error del usuario.**

## Cambio

- La ruta privada recibe también el token desde los parámetros del servidor y se sirve dinámicamente.
- Cada petición del candidato consulta la URL actualmente abierta, evitando usar un parámetro anterior de la navegación cliente. El código de una ruta privada no puede combinarse con el de otra aplicación ni editarse en el formulario.
- `action: check` verifica token, servicio, estado y, cuando corresponde, cookie de reanudación. No solicita ni devuelve datos del candidato, respuestas o resultados. No escribe en base de datos, no inicia el reloj, no emite cookies ni consume la aplicación; su respuesta no se almacena en caché.
- La pantalla muestra «Acceso privado verificado» antes de permitir comenzar. Una liga inválida se detecta en esa comprobación. El botón de reintento conserva los datos del formulario.
- No se elimina la protección del token, no se revela un token a partir del código y no se reinician sesiones ni respuestas existentes. No requiere SQL.

## Validación

Las pruebas de acceso y API comprueban URL actual frente a parámetros anteriores, respaldo de hidratación, códigos incompatibles y verificaciones repetidas sin ningún cambio en el registro. Incluyen aplicación completa, timeout parcial, PDF privado y batería anterior de 204 reactivos.

El recorrido de navegador comprueba ligas sin token y con token incorrecto, bloqueo previo al inicio, reintento conservando datos, 120 respuestas, pausas, recarga, reintento de envío y PDF. Chrome cubre el recorrido completo; WebKit móvil cubre verificación e inicio de una aplicación sintética.

La comprobación de la aplicación reportada en producción se limita a verificar el acceso. Cualquier aplicación completa de QA utiliza exclusivamente su propia institución y participante ficticios.
