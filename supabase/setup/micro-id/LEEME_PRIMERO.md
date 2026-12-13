# Activar Micro ID y evaluaciones en Supabase

Revisión 2026-12-11.2 — RLS explícito en las 23 tablas. Preparado el 11 de diciembre de 2026. Este paquete sustituye, para esta entrega, las instrucciones antiguas de `supabase/setup/publicaciones`. No ejecutes ambos paquetes ni importes artículos de otra página.

Los SQL son para **SQL Editor → New query → Run**, dentro del proyecto Supabase que utiliza Microrealidades. Copia el contenido completo del archivo, no su nombre o ruta. No se suben estos archivos a Storage. Cada paso se ejecuta como una consulta independiente.

## Orden de ejecución

0. **00_DIAGNOSTICO.sql**: solo lectura. Funciona aunque Micro ID todavía no esté instalado. Guarda sus resultados y los contadores de Messages/Notices. Revisa que elegiste el proyecto correcto. Los avisos de propietarios inconsistentes y rutas reservadas deben indicar cero. Si aparece un esquema histórico parcial, detente y comparte el error sin credenciales.
1. Antes de instalar, conserva un respaldo de la base y de los archivos de Storage. El respaldo de PostgreSQL no incluye por sí solo los binarios de los buckets. Mantén un periodo breve sin nuevas aplicaciones mientras se instala; una transacción puede tomar bloqueos sobre tablas históricas.
2. **01_INSTALAR_MICRO_ID_Y_EVALUACIONES.sql**: instala o actualiza Micro ID, perfiles, sesiones, organizaciones, permisos, MicroAdmin, baterías, aplicaciones, códigos y almacenamiento privado, más la estructura editorial que necesita el sitio actual. Incluye 14 migraciones, en una sola transacción. Si falla, no continúes con el paso siguiente: conserva el error completo. No elimina tablas, usuarios, evaluaciones ni artículos. Se probó desde base vacía y con histórico sintético, incluida la reaplicación. Esto no garantiza compatibilidad con modificaciones manuales desconocidas de tu base: el diagnóstico y respaldo siguen siendo necesarios.
3. Configura Authentication como se explica abajo. Regístrate en `https://microrealidades-4iw3.vercel.app/registro` y confirma el correo, o usa tu cuenta existente ya confirmada.
4. **02_ACTIVAR_MI_PANEL.sql**: sustituye `TU_CORREO_AQUI` por tu correo de Micro ID y ejecuta todo el archivo. Solo designa tu cuenta como propietario/superadministrador. Rechaza cuentas sin confirmar, perfiles suspendidos y la existencia de otro propietario activo. No edita contraseñas ni habilita automáticamente acceso a resultados psicológicos.
5. **03_VERIFICAR.sql**: solo lectura. Deben aparecer todas las tablas con `existe=true` y `rls=true`, todas las funciones con `existe=true`, tres buckets con `public=false`, cero usuarios sin perfil y cero baterías/aplicaciones sin ámbito. Tras el paso 02 debe aparecer tu cuenta como único root activo. Compara los contadores históricos con el paso 00; las instalaciones nuevas estarán vacías.

No necesitas volver a ejecutar migraciones antiguas por separado. No ejecutes `DROP TABLE`, `TRUNCATE` ni archivos para retirar copias editoriales como parte de esta instalación.

## Authentication: esto no se resuelve con SQL

En el mismo proyecto Supabase:

- Habilita el proveedor **Email**, el registro de nuevos usuarios y la confirmación de correo. Configura una contraseña mínima de al menos ocho caracteres.
- En **URL Configuration**, usa Site URL: `https://microrealidades-4iw3.vercel.app`.
- Agrega a Redirect URLs estas entradas (conserva también tus otros dominios autorizados legítimos):

```text
https://microrealidades-4iw3.vercel.app/auth/confirm
https://microrealidades-4iw3.vercel.app/auth/confirm?next=**
https://microrealidades-4iw3.vercel.app/micro-id/recuperar
```

El comodín de la segunda entrada permite la query `next` que envían el registro y las invitaciones; está acotado al callback de este dominio. Cuando cambies a un dominio propio, agrega las mismas rutas de ese dominio y actualiza Site URL.

- Configura **SMTP propio** para recibir registros de personas ajenas al equipo del proyecto. El envío incluido por Supabase se limita a direcciones autorizadas del equipo y tiene cuotas bajas; no basta con ejecutar SQL. Completa host, puerto, usuario, contraseña y remitente con tu proveedor, sin poner las credenciales en el repositorio ni compartirlas por chat. Revisa autenticación del dominio/remitente con el proveedor.
- En las plantillas de confirmación, recuperación e invitación conserva el enlace `{{ .ConfirmationURL }}`. El cliente actual admite el retorno de Supabase con tokens en el fragmento y retira esos tokens del historial. También admite `token_hash` con su tipo, pero no hay que inventar una plantilla PKCE/`code` incompatible con este cliente.
- Prueba con una dirección tuya externa al equipo: registro, correo de confirmación, retorno al dominio correcto, login y recuperación. Los correos solo se podrán dar por verificados después de esa prueba real.

Fuentes oficiales revisadas: [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [plantillas de correo](https://supabase.com/docs/guides/auth/auth-email-templates).

## Vercel: comprobar variables del mismo proyecto

```text
NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=TU_LLAVE_PUBLICA
SUPABASE_SECRET_KEY=TU_LLAVE_SECRETA_SOLO_SERVIDOR
```

Los nombres legacy admitidos son `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. Son alternativas; evita dejar llaves de proyectos diferentes en ambas variantes. Si `SUPABASE_URL` también existe, debe coincidir con `NEXT_PUBLIC_SUPABASE_URL`.

La llave privada nunca lleva prefijo `NEXT_PUBLIC_`. No cambies llaves que ya funcionen únicamente para instalar estas tablas. Si modificas variables públicas, se requiere recompilar/desplegar Vercel; ejecutar solamente SQL no requiere desplegar. La configuración real de Vercel/SMTP no se puede certificar desde las pruebas locales. [Referencia oficial de llaves](https://supabase.com/docs/guides/getting-started/api-keys).

## Cómo habilitar las evaluaciones

Crear Micro ID **no concede una licencia ni permisos profesionales**. Es una separación deliberada de identidad, administración y datos psicológicos.

1. Con tu cuenta propietaria entra a `/microhub/admin`.
2. Crea una institución; se creará su espacio Principal.
3. Crea/usa una segunda cuenta de prueba, con datos ficticios y correo confirmado. Desde tu panel asígnala a la institución y al espacio con rol **Profesional**. El root no se concede a sí mismo acceso profesional mediante los comandos administrativos.
4. Activa el módulo **Microtalento** mediante un contrato de prueba o el servicio realmente acordado; revisa fecha de inicio, fecha de vencimiento, institución y espacio activos. No registres pagos ficticios como si fueran cobros reales. No hay pasarela de pago.
5. Entra con esa cuenta profesional a `/microhub/evaluaciones`, selecciona su espacio y crea la batería. Genera una liga de candidato: un código por batería completa.
6. Abre la liga en una ventana sin sesión. El candidato no necesita Micro ID. Completa las siete pruebas, verifica los seis descansos, resultados y descarga del PDF desde la cuenta profesional.
7. Suspende el servicio desde tu panel: debe bloquear el acceso operativo. Reactívalo y repite. La cuenta root no debe poder descargar resultados ajenos por ser administradora.

Para reclutadores que ya tenían baterías, el instalador conserva sus IDs, códigos, respuestas, resultados y rutas PDF; crea un espacio de continuidad histórica sin inventar pagos. Los enlaces antiguos conservan compatibilidad. No copies a mano registros a tablas nuevas.

## Alcance y pendientes separados

- Este paquete incluye estructura editorial porque el mismo sitio utiliza sus permisos; no carga publicaciones, imágenes ni información de Escultista.
- **MicroLab** queda excluido. `202612020001_microlab_experimental.sql` corresponde al proyecto experimental y sus pruebas con datos sintéticos, no es un requisito para Micro ID ni Microtalento.
- Las páginas legales, su footer y el nuevo atlas cerebral aún son cambios locales separados. Subir SQL no los publica.
- La edad mínima, datos ampliados del perfil, preferencias de privacidad, exportación/eliminación y aceptaciones legales versionadas no están implementadas en este registro mínimo. Son pendientes del proyecto legal; no se registrarán consentimientos retroactivos.
- SWAP y Psicometría avanzada no son módulos clínicos terminados. No habilitar datos de pacientes reales en el prototipo.

## Después de ejecutar

Avísame qué pasos terminaron y comparte los resultados del paso 03 o el mensaje de error del paso que falle. No compartas contraseñas, tokens ni llaves. Continuaremos con la validación real de correo, sesión compartida, permisos, instituciones, batería, candidato y PDF.

Para regenerar el paquete desde el repositorio: `node scripts/prepare-micro-id-sql.mjs`. No se conecta a Supabase. El manifiesto conserva el hash de cada migración y del instalador; SQL Editor no actualiza automáticamente el historial de migraciones de Supabase CLI. Antes de adoptar `supabase db push` habrá que conciliar ese historial, sin ejecutar a ciegas otra instalación.

## Advertencias del SQL Editor: revisión de RLS

Se revisó el aviso recibido al ejecutar el archivo 01. La revisión 2026-12-11.2 activa RLS de forma explícita en las 23 tablas del paquete, incluida `micro_migration_markers`. Esta tabla interna ya retiraba permisos de los clientes; ahora cuenta además con RLS sin políticas de acceso de clientes y revoca permisos heredados de PUBLIC. El instalador verifica el estado de RLS antes del COMMIT y aborta si falta alguna tabla o su protección.

El aviso de operaciones destructivas puede seguir apareciendo: se sustituyen políticas, triggers y restricciones existentes dentro de la transacción. El archivo no contiene DROP TABLE, DROP SCHEMA ni TRUNCATE. Las sentencias DELETE de paquetes/módulos están dentro de la definición de una función administrativa; definirla no ejecuta esos comandos. La instalación sí modifica estructura, permisos y ámbitos del histórico, por lo que se conserva el requisito de respaldo.

Descarta el texto anterior del editor y pega TODO el archivo 01 revisado; no ejecutes solo el fragmento final de RLS. Usa el Run normal con las políticas incluidas. Si Supabase solicita confirmar las operaciones destructivas, esa confirmación corresponde a la sustitución de objetos descrita; no es necesario que el editor genere políticas adicionales. Si aun aparece un aviso de tablas sin RLS con el texto revisado completo, detente y revisamos qué versión/texto quedó pegado.

Si ya habías terminado de ejecutar el 01 anterior, el 01 revisado admite reaplicación. No es necesario borrar tablas ni volver a crear tu cuenta. Después ejecuta 03 y revisa todas las filas con rls=true.

La revisión 2026-12-11.2 incluye la estructura de delegación histórica. La activación de una cuenta concreta y la recuperación explícita del histórico se documentan por separado en `supabase/setup/microhub/LEEME_PRIMERO.md`; no se conceden permisos de lectura automáticamente por instalar el esquema.
