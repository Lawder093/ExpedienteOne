# Superficies anatómicas de Cerebro

## Procedencia verificada

Fuente: [itayinbarr/brainproject](https://github.com/itayinbarr/brainproject), `brain-atlas/models/brain.glb`. Se comparó byte a byte (SHA-256) el recurso publicado y la copia original de este repositorio el 8 de diciembre de 2026:

`76a49ea4526a4880613aec7a02756bd7301b0b9d0680d7cae33e197b672c5453`

La [declaración del proveedor](https://github.com/itayinbarr/brainproject#attribution--licence) distingue el código Apache-2.0 de las **mallas y metadatos anatómicos CC BY-SA 4.0**, © Z-Anatomy contributors and BodyParts3D / DBCLS. Las adaptaciones de mallas y metadatos de Microrealidades se distribuyen bajo la misma [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Esto no cambia por sí solo la licencia del software del resto del proyecto.

Las superficies derivan de Z-Anatomy/BodyParts3D. El proveedor aclara que subdivisiones del globo pálido, núcleos talámicos, núcleo subtalámico, sustancia negra, accumbens, grupos amigdalinos, zonas hipotalámicas y tractos fueron registrados desde atlas de imagen MNI: **aproximación declarada de unos 7 mm, para educación y no clínica**. No se ha realizado una validación clínica independiente de este recurso ni se ha atribuido precisión milimétrica al atlas.

## Adaptación nueva

- `brain.glb`: fuente intacta, no se descarga como rescate silencioso en móvil.
- `atlas-desktop.glb`: 1,155,696 bytes, 280,549 triángulos, 64 mallas por estructura y lado.
- `atlas-mobile.glb`: 821,772 bytes, 173,527 triángulos, las mismas 64 mallas seleccionables.
- `atlas-manifest.json`: nombres originales de cada grupo, coordenadas, presupuestos y correspondencia nominal.
- `lib/brain-atlas/geometry.json`: centros de referencia derivados de mallas, no coordenadas funcionales.
- `lib/brain-atlas/map.json`: contornos envolventes proyectados para el fallback 2D. No reconstruyen cortes clínicos.

Se hornearon transformaciones del GLB y se aplicó una escala uniforme, conservando los ejes originales (X positivo corresponde al lado izquierdo del archivo). Se agruparon por estructura nominal y lado, simplificaron con meshoptimizer y comprimieron con Draco. Se conservan normales y UV. No hay texturas que convertir a KTX2. Se excluyen vasos, soportes y nervios extracraneales de la escena cerebral; las vías periféricas se muestran únicamente en un esquema propio del organismo.

Las superficies prefrontales son referencias macroscópicas basadas en giros, no áreas de Brodmann ni parcelaciones funcionales precisas. No existe una malla completa de médula espinal en la fuente. No se inventó una segmentación para sustituirla.

## Reproducción

Herramientas de desarrollo externas, sin dependencias adicionales de ejecución:

```sh
npm install --prefix /tmp/atlas-tools --no-audit --no-fund @gltf-transform/core@4.3.0 @gltf-transform/extensions@4.3.0 @gltf-transform/functions@4.3.0 draco3dgltf@1.5.7 meshoptimizer@0.25.0
BRAIN_TOOLS_ROOT=/tmp/atlas-tools node scripts/build-brain-atlas.mjs
BRAIN_TOOLS_ROOT=/tmp/atlas-tools node scripts/build-brain-atlas-map.mjs
```

La generación sincroniza automáticamente `geometry.json` con centros y tamaños de `atlas-manifest.json`. Revisar correspondencias y ejecutar tests y navegador tras regenerar. Los nombres anatómicos no constituyen validación del trazado de cada región.
