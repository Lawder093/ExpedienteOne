# Liderazgo · Coordinación de Sucursal

Banco original experimental v1.0, incorporado el 14 de diciembre de 2026. No es un instrumento estandarizado, diagnóstico, certificación profesional ni predicción del desempeño. Requiere revisión experta, pilotaje y estudio de sus propiedades de medición antes de atribuirle validez psicométrica.

## Aplicación

1. Ingresar con Micro ID y abrir **MicroHub → Talento → Preparar batería**.
2. Elegir **Liderazgo · Coordinación de Sucursal** en **Preset auditable**. Ajustar el nombre a la convocatoria.
3. Crear la batería. En **Ligas para candidatos**, generar y copiar la liga completa con el formato `/evaluacion/CODIGO/acceso/CLAVE_PRIVADA`. Una liga y un código corresponden a una aplicación de toda la batería. Las ligas anteriores con `?t=…` siguen admitidas y se convierten en el servidor.
4. La persona candidata abre el enlace sin crear una cuenta, captura sus datos y responde cuatro pruebas consecutivas con tres pausas intermedias. El límite total incluye las pausas.
5. Consultar **Resultados y PDF**. El servidor valida las respuestas, aplica las claves y guarda el PDF privado antes de marcar la aplicación como completada.

| Sección | Reactivos | Tiempo orientativo |
| --- | ---: | ---: |
| Liderazgo y coordinación de equipos | 30 | 20 min |
| Personalidad y estilo de trabajo | 30 | 15 min |
| Ética y profesionalismo | 30 | 15 min |
| Relación terapéutica | 30 | 15 min |
| Pausas y margen de lectura | — | 10 min |
| Total | 120 | 75 min |

Los tiempos por prueba son metadatos orientativos; el límite operativo es el total de la batería. La selección y el orden pueden personalizarse. Las tres plantillas anteriores conservan su configuración original.

## Rúbrica original

Identificador estable: `liderazgo_coordinacion_v1`. Identificador de transporte compatible con el catálogo existente: `clinical-liderazgo_coordinacion_v1`; ese prefijo interno no otorga carácter clínico al instrumento. Para cambiar reactivos o claves después de su aplicación, publicar un identificador de versión nuevo.

| Competencia | Reactivos | Contenido |
| --- | --- | --- |
| Organización y prioridades | lc01–lc05 | Capacidad segura, agenda, cargas, cambios y acceso equitativo |
| Supervisión y desarrollo | lc06–lc10 | Inducción, retroalimentación, delegación y formación |
| Comunicación con familias | lc11–lc15 | Escucha, acuerdos claros, continuidad y accesibilidad |
| Conflictos y colaboración | lc16–lc20 | Mediación, alertas, equidad y conflictos de interés |
| Seguridad y límites | lc21–lc25 | Incidentes, confidencialidad, competencia y trazabilidad |
| Seguimiento y mejora | lc26–lc30 | Calidad de registros, proporciones, pilotos y seguimiento |

Cada caso tiene cuatro opciones. Se cuenta una coincidencia cuando la respuesta coincide con la actuación priorizada en la rúbrica privada del servidor. El resultado completo es `coincidencias / 30 × 100`, redondeado al entero; cada competencia usa cinco casos. Las claves están equilibradas entre A/B/C/D (8/8/7/7) y no se incluyen en los reactivos enviados al navegador.

Una prueba de liderazgo incompleta no recibe porcentaje global ni interpretación de capacidad. Solo se muestran porcentajes de competencias completamente contestadas. El PDF conserva el número de respuestas y coincidencias. Las omisiones no equivalen a incapacidad.

La nueva batería resume las pruebas de escenarios completas; personalidad se presenta por separado. No aplica bandas de aptitud ni una recomendación automática de contratación a liderazgo o al promedio de esta batería. Las bandas preexistentes de Ética y Relación terapéutica se conservan como referencias descriptivas de sus bancos actuales.

Las señales de tiempo y patrón de respuesta son descriptivas y requieren revisión. No invalidan automáticamente una aplicación. El autorreporte y los escenarios permiten respuestas socialmente deseables: contrastar con entrevista estructurada, referencias laborales y ejercicios observables. Para este puesto conviene una tarea de agenda, priorización y conciliación en Excel; estos casos no certifican dominio de Excel ni competencia terapéutica.

## Referencia conceptual y límites

Las competencias de coordinación, comunicación y apoyo mutuo toman como referencia conceptual el programa público [AHRQ TeamSTEPPS 3.0](https://www.ahrq.gov/teamstepps-program/curriculum/intro/overview.html), especialmente [liderazgo de equipos](https://www.ahrq.gov/teamstepps-program/curriculum/team/overview/index.html), [comunicación](https://www.ahrq.gov/teamstepps-program/curriculum/communication/tools/index.html) y [apoyo mutuo](https://www.ahrq.gov/teamstepps-program/curriculum/mutual/tools/index.html). Consulta: 14 de diciembre de 2026.

Los treinta casos, distractores y su rúbrica fueron redactados para Microrealidades; no son una prueba de AHRQ ni una adaptación validada de TeamSTEPPS. La fuente conceptual no valida el banco, sus puntuaciones o su uso para selección de personal. La prioridad de actuación propuesta en cada caso debe revisarse con profesionales del servicio y sus protocolos locales.

## Integración y protección del histórico

- Se reutilizan Micro ID, permisos por espacio, RLS, sesiones de candidatos, calificación y almacenamiento privado existentes. **No requiere ejecutar SQL adicional.**
- No se modifican tablas ni datos históricos. Las baterías anteriores, sus reactivos y claves se comparan mediante huellas SHA-256 contra `c85e028`.
- Se preserva el orden configurado al aplicar y generar el PDF, sin agregar pruebas del catálogo que no fueron seleccionadas.
- Las ligas incompletas o con tokens inválidos se rechazan en su construcción; el servidor sigue comprobando el token y la cookie de reanudación.
- Ante una desconexión al enviar, la interfaz conserva respuestas y permite reintentar. Si falla el almacenamiento del PDF, la sesión no se marca como finalizada. El estado de finalización impide sobrescribir una aplicación ya completada.
- El PDF requiere Micro ID y autorización del espacio; una liga de candidato no permite descargar resultados. La suspensión de servicio se comprueba en servidor.

## Verificación reproducible

```sh
node --test --test-concurrency=1 tests/leadership-*.test.mjs
npx tsc --noEmit --incremental false
npx next build --webpack
E2E_PLAYWRIGHT_MODULE=/ruta/a/playwright/index.mjs node scripts/verify-leadership-e2e.mjs
node scripts/preview-leadership-pdf.mjs
```

Las pruebas de API usan PostgreSQL/PGlite con las migraciones y RLS reales, y transportes locales de Auth/Storage. El navegador recorre la interfaz de producción compilada con datos ficticios, cuatro pruebas, descansos, reanudación y reintento. WebKit es una emulación de navegador, no una prueba en un iPhone físico.

La muestra de PDF contiene datos sintéticos. Inspeccionar visualmente sus seis páginas antes de usar cambios de formato. La herramienta no envía mensajes a candidatos: el reclutador copia la liga y la comparte por su canal habitual.

### Resultado de QA de esta versión

- 67 pruebas automatizadas aprobadas, sin fallos, ejecutadas de forma secuencial. Incluyen controles institucionales y de histórico, la nueva aplicación completa y parcial por vencimiento, y una batería normal de 204 reactivos con PDF de nueve páginas.
- Compilaciones `next build --webpack` y `npm run build` (vinext) aprobadas; TypeScript y ESLint de todos los archivos de esta integración sin errores ni advertencias.
- Seis comprobaciones de interfaz aprobadas: plantilla/liga/copia, ancho de 320px, 120 respuestas y tres pausas, recarga conservando respuestas, desconexión/reintento y descarga del resultado. Chrome en escritorio y emulación móvil; WebKit móvil verifica autenticación y selección de plantilla a 390px.
- Las seis páginas de la muestra PDF fueron renderizadas e inspeccionadas: resumen, liderazgo, personalidad, ética, relación terapéutica y anexo. Sin superposición o texto recortado en la muestra.
- No se encontraron claves de liderazgo en los archivos JavaScript del cliente compilado. Los escenarios sí son públicos; la rúbrica de corrección permanece en el servidor.
- Estas pruebas técnicas no constituyen validación psicométrica ni sustituyen pruebas en dispositivos físicos o revisión experta del banco.

## Reversión

Revertir el commit de esta integración restaura la aplicación anterior sin cambiar la base de datos. Antes de hacerlo, conservar el código de esta versión si ya existen aplicaciones con `liderazgo_coordinacion_v1`: retirar su motor impediría generar o finalizar nuevas aplicaciones de ese banco. Preferir deshabilitar la plantilla para nuevas aplicaciones y conservar la lectura/calificación de la versión histórica. Nunca borrar resultados para revertir la interfaz.
