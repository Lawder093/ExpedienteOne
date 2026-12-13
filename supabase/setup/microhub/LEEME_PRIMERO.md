# Activar la mesa real de MicroHub

Esta entrega trabaja solo en local y parte del esquema Micro ID ya instalado. No volver a ejecutar el paquete antiguo completo para realizar esta activación.

1. Conserva un respaldo y abre SQL Editor del mismo proyecto Supabase.
2. Ejecuta todo `01_PREPARAR_HISTORICO.sql`: agrega la delegación explícita de consulta y actualiza las políticas de lectura. Tiene RLS y no concede permisos a cuentas automáticamente.
3. Revisa y ejecuta todo `02_ACTIVAR_MI_MESA.sql`, el archivo local ya configurado para tu identidad confirmada y el único espacio histórico identificado. Te habilita como propietario y administrador institucional y permite consultar ese histórico. No cambia los propietarios, respuestas, resultados, códigos, PDFs ni la vigencia de servicios. No registra pagos. Se detiene si la identidad, el ámbito o el servicio no coinciden.
4. Ejecuta `03_COMPROBAR_MI_MESA.sql`, de solo lectura. Antes de la activación se encontraron 7 baterías, 30 aplicaciones, 4 completadas y 4 referencias a PDF. Deben conservarse esos registros del propietario anterior. Las aplicaciones nuevas de tu cuenta aparecen por separado en la mesa.
5. En `http://127.0.0.1:4885/microhub`, pulsa **Actualizar mis accesos** o **Actualizar accesos**. Aparecerán Talento y Administración. No es necesario crear otra cuenta.

Los archivos 01/02 se pegan completos como consultas separadas; no se suben a Storage. La sustitución de políticas del 01 puede producir la advertencia de operaciones destructivas del editor; no elimina tablas ni evaluaciones. No generar políticas abiertas adicionales para evitar el aviso.

`02_ACTIVAR_MI_MESA.sql` y `03_COMPROBAR_MI_MESA.sql` contienen la configuración de tu cuenta y están excluidos de Git. La plantilla pública `02_ACTIVAR_MI_MESA.template.sql` tiene campos sin completar y falla intencionadamente si no se configuran. No ejecutes la plantilla en lugar del archivo local preparado.

## De visitante a usuario

La muestra pública se conserva para visitantes. Una sesión Micro ID transforma ese mismo cuadro en la mesa profesional, con módulos visibles según el catálogo y acceso comprobado por membresía, espacio, institución y servicio vigente. Sin paquete, se muestra el estado real de asignación pendiente, sin presentar formularios de muestra como acciones reales.

Talento incluye preparar baterías, ligas por candidato, seguimiento, búsqueda de aplicaciones, resultados y descarga de PDF. SWAP y Psicometría avanzada siguen en desarrollo y no se presentan como herramientas clínicas terminadas.

## Incorporar usuarios

En la pestaña **Administración → Usuarios**, usa **Crear acceso para un usuario**. Selecciona institución, espacio y rol; introduce su correo. Se genera una invitación privada de un solo uso, con siete días de vigencia. La persona crea su Micro ID y su propia contraseña, confirma su correo y acepta la invitación. No necesitas manejar su contraseña.

Si marcas enviar por correo, Supabase debe tener SMTP y los retornos de Auth configurados para ese ambiente. También puedes copiar el enlace generado; no se envía correo automáticamente al crear la invitación sin marcar esa opción. La invitación incorpora a una institución, pero no contrata servicios: el módulo debe estar activo en el paquete/contrato de esa institución. No concede acceso automático al histórico de otros profesionales.

Las cuentas existentes también se pueden incorporar mediante **Asignar membresía institucional**. La administración comercial, las membresías y los permisos de lectura de resultados permanecen separados.

## Nuevo puesto y resultados anteriores

En Talento, selecciona **Preparar batería → Personalizada · Nuevo puesto**, nombra el puesto o convocatoria y marca las pruebas pertinentes. Sin selección no se permite crear la batería. Después abre **Ligas para candidatos**, genera una liga por persona y compártela. El candidato no necesita Micro ID.

El histórico delegado se muestra como **Histórico compartido**. Puedes consultar sus resultados/PDF o duplicar su configuración para nuevas aplicaciones. Las aplicaciones nuevas pertenecen a tu cuenta. No se reescriben las evaluaciones anteriores ni se traslada su propiedad. Si un banco anterior ya no está disponible para aplicar, se conserva el histórico y se solicita una configuración nueva con el catálogo actual.

Los instrumentos son recursos descriptivos del MVP; su selección e interpretación requieren revisión profesional. No se añadieron nuevas claves ni baremos para otros puestos.

## Alcance local

La interfaz se ejecuta en tu computadora. Tu sesión real y los datos autorizados utilizan el Supabase configurado: guardar baterías o permisos desde ella sí modifica esa base. Los recorridos automatizados se ejecutaron sobre PostgreSQL sintético y transporte Auth/Storage simulado, sin enviar correos reales.

Las ligas con `127.0.0.1` solo funcionan en el equipo que ejecuta el servidor. No se deben enviar como ligas públicas de producción. No se hizo commit, push ni despliegue.

## Confirmación y recuperación de correo en local

Para completar altas y recuperación en esta previsualización, conserva el Site URL productivo y agrega en Supabase **Authentication → URL Configuration → Redirect URLs**:

```text
http://127.0.0.1:4885/auth/confirm
http://127.0.0.1:4885/auth/confirm?next=**
http://127.0.0.1:4885/micro-id/recuperar
```

El registro sigue exigiendo confirmar correo. Aunque compartas una invitación por enlace y no marques su envío, crear un Micro ID nuevo también requiere el correo de confirmación de Auth. Para destinatarios externos al equipo de Supabase se necesita SMTP propio configurado. Las pruebas automatizadas simulan ese transporte; no certifican la entrega de correos reales. No desactives la confirmación de correo para resolver problemas de envío.
