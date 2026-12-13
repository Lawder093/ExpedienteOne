# Registro científico y límites

La bibliografía operativa está centralizada en `lib/brain-atlas/references.ts` (40 fuentes), se muestra públicamente y se enlaza desde cada ficha. Cada entidad tiene fecha de revisión documental y referencias. Las fuentes fueron consultadas el 8 de diciembre de 2026; esto no equivale a revisión especializada externa ni validación del software como instrumento.

## Clases de representación

1. **Superficie anatómica:** geometría nominal de un recurso educativo identificable, no anatomía personalizada. Fuente original comparada con su descarga publicada mediante SHA-256.
2. **Referencia aproximada:** núcleos y tractos registrados de otros atlas por el proveedor, con error educativo aproximado declarado de 7 mm. Las subdivisiones prefrontales se orientan por giros; no se inventaron límites de áreas de Brodmann.
3. **Modelo explicativo:** selección de estructuras para explorar procesos. Los enlaces son curvas entre centros derivados de las mallas, no conectividad medida, flujo causal demostrado ni tractografía. El orden de pasos es pedagógico y no una secuencia fisiológica universal.
4. **Esquema propio:** neurona, sinapsis y organismo, sin proporciones de microscopía o anatomía periférica clínica. No se sustituyen mallas ausentes con supuestas segmentaciones.

La fuente distingue los assets CC BY-SA 4.0 del código del visor Apache-2.0. Microrealidades reutiliza y adapta el asset, no copia su implementación de interfaz. Ver `public/models/README.md` para atribución y modificaciones.

## Criterios científicos

- Las emociones no pertenecen a una única estructura. Referencias principales: Pessoa (2017), LeDoux y Pine (2016), Buhle et al. (2014).
- Dopamina: movimiento, funciones endocrinas y aprendizaje. Las cuatro vías se describen; la tuberoinfundibular incluye circulación portal, no un supuesto axón directo a toda la hipófisis.
- No se segmentan ATV, núcleos del rafe o locus coeruleus. Cuando se utilizan en una explicación, el tronco es solo un punto macroscópico de referencia y se declara explícitamente.
- Acetilcolina: hidrólisis por acetilcolinesterasa y recuperación de colina. Péptidos: difusión y degradación, sin un transportador de recaptación análogo a DAT. GABA no se presenta como sinónimo de calma ni serotonina como felicidad.
- Miedo y defensa no son equivalentes; valoración y respuestas corporales dependen del contexto.
- El sistema simpático no es intrínsecamente malo, ni el parasimpático una garantía de bienestar. El vago no es toda la salida parasimpática. Se distingue eje hormonal HHA de las vías nerviosas.
- Lesiones y enfermedades: ocho comparaciones conceptuales documentadas. Se cambia el resaltado y la explicación, no la geometría para fabricar imágenes diagnósticas. No se calculan síntomas, pronóstico, estadio ni eficacia terapéutica.

## Pendientes de validación especializada

- Revisión independiente de la correspondencia malla–estructura y sus límites en los dos LOD.
- Validación de cada selección de red como recurso didáctico por especialistas, sin atribuir especificidad emocional.
- Sustitución eventual de referencias prefrontales por un atlas parcelado legítimo con límites verificables.
- Integración futura de una médula completa y de anatomía periférica segmentada. Actualmente solo hay un esquema funcional y un segmento de tracto corticoespinal.
- Las fuentes no demuestran precisión clínica de las mallas ni que una animación corresponda a una persona. Ninguna afirmación de ese tipo se habilita.
