# Microtalento: vista central de evaluaciones

La entrada **Microtalento** del navbar está junto a **MicroHub**. Usa el mismo Micro ID, sesión, institución, espacio de trabajo y permisos existentes. No crea una base de datos ni autenticación adicional.

MicroHub conserva el catálogo general y la demostración pública. Para usuarios autenticados ofrece los módulos de su paquete como accesos. Microtalento concentra la operación de evaluaciones; la tarjeta del módulo en MicroHub dirige a esta vista.

## Áreas

| Área | Ruta | Acceso |
| --- | --- | --- |
| Pruebas y baterías | `/microtalento` | Micro ID y módulo habilitado |
| Ligas para candidatos | `/microtalento?seccion=ligas` | Micro ID y módulo habilitado |
| Seguimiento y retiro de ligas sin uso | `/microtalento?seccion=aplicaciones` | Titular y espacio autorizado |
| Resultados, visor y descarga de PDF | `/microtalento?seccion=resultados` | Titular o delegación explícita existente |
| Laboratorio, prototipos y estadísticas | `/microtalento?seccion=laboratorio` | Superadministración |
| Fiabilidad e informes internos | `/microtalento?seccion=fiabilidad` | Superadministración |
| Usuarios, instituciones, servicios y permisos | `/microtalento?seccion=administracion` | Administrador institucional o superadministración, según sus facultades |

Las URLs son navegación; escribir una sección restringida no concede acceso. La interfaz comprueba permisos y los endpoints y RLS siguen siendo la autoridad. Un superadministrador puede trabajar con prototipos sin licencia clínica, pero eso no le concede lectura indiscriminada de resultados.

## Compatibilidad

- `/microhub/evaluaciones` redirige a `/microtalento`; las consultas `seccion` o `vista` reconocidas conservan su destino.
- `/microhub/admin?tab=laboratory` redirige a Laboratorio y `?tab=reliability` al archivo interno. MicroAdmin general continúa disponible para el ecosistema.
- Los formularios y enlaces privados `/evaluacion/...`, códigos, tokens, reanudación, respuestas históricas, motores y generación de PDF permanecen en sus rutas actuales.
- Las APIs no se duplican: la vista reutiliza las de evaluaciones, Micro ID, administración y laboratorio.
- El retorno después de iniciar sesión permite `/microtalento` y conserva su sección; siguen rechazándose destinos externos.
- En móvil se utiliza el menú principal y el selector **Ir a una herramienta**; en escritorio se conservan pestañas y navegación lateral. La sección actual puede abrirse directamente mediante su URL.

Los cambios entre secciones utilizan History de la misma página, integrado con `useSearchParams` de Next. No vuelven a solicitar una página de servidor ni repiten la redirección de una ruta antigua. Los permisos y datos de cada sección siguen obteniéndose mediante las APIs existentes.

## Activación y límites

La reorganización de rutas no necesita SQL adicional. El laboratorio y el retiro seguro de ligas requieren la migración ya preparada `202612160001_microtalento_laboratory.sql`; no se vuelve a ejecutar si ya está aplicada. La publicación y cualquier SQL de producción requieren el paso de revisión correspondiente. Los cambios permanecen locales hasta autorizar su despliegue.

La implementación reutiliza la administración, las pruebas y el generador de reportes existentes. Los prototipos son versiones de trabajo y no sustituyen automáticamente instrumentos operativos.
