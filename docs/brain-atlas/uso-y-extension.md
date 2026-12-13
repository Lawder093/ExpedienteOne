# Uso y ampliación

Ruta pública existente: `/proyectos/cerebro`. No requiere Micro ID, datos personales, cámara ni base de datos.

## Explorar

- **Anatomía:** buscar con o sin acentos, filtrar categorías y elegir una estructura por lista o malla. Esencial resume anatomía y funciones; Profundizar añade relevancia psicológica, lesiones y conectividad de referencia.
- **Controles:** opacidad, hemisferio, separación, capas e aislamiento; en 3D, recortes de superficies sagitales, coronales y axiales y desplazamiento de plano. Los cortes no reconstruyen tejido ni imágenes médicas.
- **Cámara:** arrastrar y rueda; en teléfono activar giro/zoom antes del gesto. Desactivar vuelve a permitir desplazamiento vertical. Flechas del teclado giran, +/- amplían, Inicio restablece. También hay botones y vistas lateral/superior/posterior.
- **Procesos y redes:** seleccionar uno de los trece escenarios y avanzar manualmente por sus tres pasos. La animación desplaza partículas didácticas; no es actividad registrada.
- **Neurotransmisión:** elegir uno de siete sistemas, sus mecanismos y, para dopamina, una de cuatro vías. Encéfalo/Neurona/Sinapsis cambia de representación; la escala microscópica es esquemática. Los cuatro pasos sinápticos pueden seleccionarse sin animación.
- **Cerebro y organismo:** cinco vistas funcionales (simpático, parasimpático, vago, HHA y recuperación) con tres pasos por vista.
- **Lesiones y alteraciones:** elegir una de ocho comparaciones y alternar Referencia/Alteración; resaltado explicativo, no lesión reconstruida.
- **Vista 2D:** conserva búsqueda, fichas, escenarios y esquemas. Su mapa es una proyección simplificada de las mallas; los planos de corte 3D se deshabilitan. Un error de modelo o la pérdida de WebGL cambia a esta vista.

En móvil, el catálogo y la ficha inferior son desplegables. Las preferencias de movimiento reducido detienen la animación automática; permanecen las interacciones y pasos manuales.

## Añadir contenido

1. Utilizar un identificador estable, independiente de idioma. Las fichas están separadas de la UI en `lib/brain-atlas`.
2. Incorporar una fuente verificable en `references.ts`; indicar fecha y límites, sin inventar precisión ni propiedades clínicas.
3. Añadir la entidad en estructuras, escenarios, transmisores o condiciones. Los esquemas Zod y `validateAtlasIntegrity()` comprueban referencias, IDs y pasos.
4. Si requiere malla nueva, documentar procedencia/licencia, incorporarla a la generación de LOD y revisar su correspondencia. No dibujar una esfera y presentarla como una segmentación real.
5. Ejecutar tests, build y navegador; medir presupuesto y ciclo de vida.

`i18n.ts` inicia el catálogo por idioma; los IDs y motores no dependen del español. La implementación inicial es española. Un segundo idioma requiere completar el catálogo de controles y crear las traducciones de contenido con las mismas relaciones e IDs; no se anuncia soporte bilingüe inexistente.

## Ejecutar

```sh
npm ci
npm test
npx next build --webpack
npx next start --port 4889
```

La configuración de Vercel conserva `next build`; `--webpack` se usó para la verificación reproducible local. No se añadieron dependencias de ejecución. No hay SQL ni migraciones para este módulo.

Para pruebas de navegador, utilizar Playwright externo al bundle:

```sh
ATLAS_PLAYWRIGHT_ROOT=/ruta/node_modules/playwright ATLAS_BASE_URL=http://127.0.0.1:4889 node scripts/check-brain-atlas.mjs
ATLAS_PLAYWRIGHT_ROOT=/ruta/node_modules/playwright ATLAS_BASE_URL=http://127.0.0.1:4889 node scripts/check-brain-atlas-performance.mjs
```

`ATLAS_WEBKIT=1` habilita WebKit en la prueba funcional; preparar su navegador con Playwright. `ATLAS_REPORT_DIR` elige salida; por defecto se usa la carpeta ignorada `.ecosystem-preview/qa/brain-atlas`. Los reportes no son dependencias del producto. `?brainDebug=1` publica métricas locales de renderizado del propio visor; `?atlas2d=1` permite verificar la alternativa 2D. No contiene información de personas ni datos clínicos.
