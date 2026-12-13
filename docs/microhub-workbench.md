# Mesa profesional de MicroHub y continuidad de Microtalento

Implementación sobre la arquitectura existente. La entrega de Talento se preparó en una copia aislada para conservar los trabajos pendientes de Legal/MicroLab y el worktree independiente del atlas. Las migraciones y la asignación de permisos remotos fueron ejecutadas por el propietario, no por los scripts de despliegue. Ver la [verificación de la entrega](releases/2026-12-12-talento.md).

## Problema confirmado y resultado

El usuario tenía Micro ID confirmado, pero ninguna membresía ni rol administrativo. La página mostraba el mockup antes del catálogo de herramientas incluso con una sesión activa. El histórico continuaba en la cuenta anterior: 7 baterías, 30 aplicaciones y 4 completadas con PDF. Se verificó la disponibilidad de los cuatro objetos PDF con HEAD, sin descargar contenido psicológico.

`MicrohubWorkbench` ahora decide la experiencia tras restaurar la sesión: visitante ve la muestra pública; usuario ve la misma mesa con operaciones reales y acceso según módulos, institución, espacio y servicio vigente. Si no tiene asignaciones, el mensaje explica ese estado; no se simula acceso ni se sustituye la autorización de servidor. Las herramientas futuras mantienen el estado Próximamente.

Talento reutiliza `SuperBattery01` dentro del panel: configurar puesto/batería, ligas individuales, seguimiento, búsqueda, resultados y PDFs. Un selector de espacio da prioridad a uno con un módulo habilitado. Cambiar de identidad o espacio desmonta el contenido anterior, evitando mostrar resultados de otro contexto.

La administración de usuarios se integra en la misma mesa, reutilizando MicroAdmin. La invitación es de un solo uso, caduca y exige una identidad confirmada con el mismo correo. Cada usuario crea su contraseña. Membresía y servicio son requisitos separados; un colaborador no hereda los resultados de otro profesional.

## Histórico con acceso explícito

La migración `202612110002_microtalento_delegated_history.sql` añade `micro_talent_delegations`, con RLS y sin permisos directos de clientes. Una delegación da consulta sobre un propietario concreto en un espacio concreto, siempre que el destinatario siga teniendo membresía y servicio activos. Root no tiene acceso psicológico por defecto. La suspensión o revocación también bloquea PDFs.

No se cambia ningún reclutador propietario ni las claves compuestas históricas. El dashboard muestra registros propios y los autorizados por delegación; las escrituras y nuevas ligas permanecen bajo el propietario correspondiente. El histórico compartido se presenta como tal y permite duplicar su configuración para aplicaciones nuevas sin reescribir resultados anteriores. Los bancos ya no disponibles se conservan en el histórico y no se sustituyen silenciosamente.

La consulta GET de reclutador ya no escribe ni sobrescribe su nombre/empresa. El perfil de reclutador se crea cuando hace falta una escritura y se conserva si ya existe.

## Fallo real de PostgREST corregido

Una consulta de metadatos con `limit=0` confirmó `PGRST201`/300: las aplicaciones se relacionan con baterías tanto por `micro_session_scope` como por `sesiones_evaluacion_bateria_id_fkey`. Se hizo explícita esta última relación en dashboard, candidato y PDF. La consulta corregida devolvió 200. El gateway de QA ahora rechaza el embedding ambiguo para detectar futuras regresiones.

## Activación necesaria para la cuenta real

La activación se realiza con los SQL de `supabase/setup/microhub/`, siguiendo su LEEME. El propietario confirmó su ejecución y la comprobación de solo lectura del 12 de diciembre de 2026 verificó administración, membresía, servicio Microtalento y delegación histórica activos. No es necesario repetirlos por esta publicación:

1. `01_PREPARAR_HISTORICO.sql`: esquema y políticas, sin asignaciones automáticas.
2. `02_ACTIVAR_MI_MESA.sql`: copia local configurada, explícita y acotada a la identidad y el ámbito auditados. Asigna propietario, membresía administrativa y consulta del histórico. No registra pagos, no renueva contratos ni cambia datos de evaluaciones. La copia configurada está excluida de Git; `02_ACTIVAR_MI_MESA.template.sql` es la plantilla versionable sin datos de cuenta.
3. `03_COMPROBAR_MI_MESA.sql`: comprobación de solo lectura y contadores conservados.

Después de una nueva asignación, actualizar accesos en la mesa. Guardar en la interfaz modifica el Supabase configurado. Generar las ligas compartidas desde el dominio público de producción; sus equivalentes localhost no son enlaces públicos para otras computadoras.

## Verificación

- 58 pruebas automatizadas aprobadas, incluyendo instalación desde cero/reaplicación, conservación histórica, separación de instituciones, revocación y prevención de autoasignación.
- TypeScript/ESLint y builds Next/Vinext aprobados. No se añadieron dependencias de producción.
- El recorrido anterior mantiene siete pruebas, 204 respuestas, seis descansos y PDF privado.
- Recorrido nuevo: demo pública → usuario sin paquete → habilitación explícita → histórico y PDF → duplicación → nuevo puesto y liga → aplicación anónima → resultados/PDF → invitación, registro y aceptación de colaborador → aislamiento → suspensión del servicio.
- Navegadores Chrome y WebKit; comprobaciones a 1440, 390 y 320 px. Revisión visual de capturas del panel con datos ficticios. Axe sobre la mesa profesional revisada; ver los resultados guardados, sin extender sus conclusiones a toda la web.
- Auth/Storage/correo se simulan en las pruebas de escritura, con PostgreSQL/PGlite y RLS reales. El esquema de Supabase y las relaciones se consultaron en modo lectura. No se crearon usuarios reales ni se enviaron invitaciones reales durante el QA.

## Archivos principales

- `app/microhub/page.tsx`, `components/microhub-workbench.tsx` y su CSS: estados público/profesional y mesa responsive con el diseño existente.
- `components/super-battery-01.tsx`, `lib/psychometric-battery-public.ts`: vistas operativas, búsqueda, duplicación y preset personalizado para puesto.
- `components/micro-admin.tsx`, `components/ecosystem-provider.tsx`: usuarios dentro de la mesa y selección del espacio habilitado.
- API de reclutador/PDF/candidato: consultas con JWT/RLS y relación explícita.
- Nueva migración, SQL de activación, tests de histórico, gateway y script E2E específico. El generador base incluye esta nueva migración para instalaciones futuras (14 migraciones, 23 tablas con RLS).

## Límites

La entrega de correo real, SMTP y las URLs locales de retorno requieren revisión en el proyecto Supabase. No se desactiva la confirmación. No se desarrollaron SWAP, psicometría avanzada, pasarela de pagos ni nuevos instrumentos/baremos para otros puestos. Las pruebas existentes conservan su carácter descriptivo del MVP; no automatizan decisiones de contratación. Los pendientes generales de privacidad/edad/consentimientos y del diseño editorial siguen siendo trabajos separados.
