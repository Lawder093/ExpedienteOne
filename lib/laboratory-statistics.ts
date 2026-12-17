import { validateLabRows, type LabAnswer, type LabDefinition } from "@/lib/laboratory";

export function describe(values: number[]) {
  if (!values.length) return { n: 0, mean: null, median: null, sd: null };
  const sorted = [...values].sort((a, b) => a - b), n = sorted.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  return { n, mean, median: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    sd: n < 2 ? null : Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n - 1)) };
}
function variance(values: number[]) { const sd = describe(values).sd; return sd === null ? null : sd ** 2; }
function correlation(a: number[], b: number[]) {
  if (a.length < 3) return null;
  const ma = describe(a).mean!, mb = describe(b).mean!;
  const numerator = a.reduce((sum, v, i) => sum + (v - ma) * (b[i] - mb), 0);
  const denominator = Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0));
  return denominator ? numerator / denominator : null;
}
export function alpha(matrix: number[][]): number | null {
  const k = matrix[0]?.length ?? 0;
  if (matrix.length < 3 || k < 2) return null;
  const total = variance(matrix.map(row => row.reduce((a, b) => a + b, 0)));
  if (!total) return null;
  return k / (k - 1) * (1 - matrix[0].reduce((sum, _, i) => sum + (variance(matrix.map(row => row[i])) ?? 0), 0) / total);
}

export function analyzeLab(definition: LabDefinition, original: LabAnswer[][]) {
  const rows = validateLabRows(definition, original);
  const adjusted = rows.map(row => definition.items.map((item, i) => {
    const v = row[i]; if (v === null) return null;
    if (item.type === "likert") return item.reverse ? 6 - Number(v) : Number(v);
    if (item.type === "choice") return v === item.key ? 1 : 0;
    return item.options.find(option => option.value === v)!.score!;
  }));
  const dimensions = [...new Set(definition.items.map(item => item.dimension))].map(name => {
    const indices = definition.items.flatMap((item, i) => item.dimension === name ? [i] : []);
    const matrix = adjusted.map(row => indices.map(i => row[i])).filter((row): row is number[] => row.every(v => v !== null));
    const types = new Set(indices.map(i => definition.items[i].type));
    const coherent = types.size === 1;
    const scores = coherent ? matrix.map(row => row.reduce((s, v, j) => s + (definition.items[indices[j]].type === "choice" ? v * 100 : (v - 1) * 25), 0) / row.length) : [];
    const summary = describe(scores);
    const histogram = Array.from({ length: 10 }, (_, i) => ({ from: i * 10, to: (i + 1) * 10, count: scores.filter(v => v >= i * 10 && (i === 9 ? v <= 100 : v < (i + 1) * 10)).length }));
    return { name, ...summary, complete: matrix.length, omitted: rows.length - matrix.length, items: indices.length, histogram,
      alpha: coherent && !types.has("scored_choice") ? alpha(matrix) : null,
      alphaNote: types.has("scored_choice") ? "No se estima alfa para elecciones forzadas de este perfil." : coherent ? "Estimación exploratoria por dimensión; no prueba unidimensionalidad ni validez." : "Tipos de puntuación distintos: analiza dimensiones homogéneas por separado.",
      itemStats: indices.map((index, column) => {
        const item = definition.items[index];
        const observed = adjusted.flatMap(row => row[index] === null ? [] : [row[index]!]);
        return { id: item.id, ...describe(observed), omitted: rows.length - observed.length,
          itemRestCorrelation: types.has("scored_choice") || !coherent || indices.length < 2 ? null : correlation(matrix.map(row => row[column]), matrix.map(row => row.reduce((s, v, j) => s + (j === column ? 0 : v), 0))),
          correlationN: matrix.length,
          alphaIfDeleted: coherent && !types.has("scored_choice") && indices.length>2 ? alpha(matrix.map(row=>row.filter((_,j)=>j!==column))) : null,
          floorPercent: item.type==="likert"&&observed.length ? observed.filter(v=>v===1).length/observed.length*100 : null,
          ceilingPercent: item.type==="likert"&&observed.length ? observed.filter(v=>v===5).length/observed.length*100 : null,
          frequencies: (item.type === "likert" ? [1,2,3,4,5] : item.options.map(o => o.value)).map(value => ({ value, count: rows.filter(row => row[index] === value).length, percent: observed.length ? rows.filter(row => row[index] === value).length / observed.length * 100 : null })),
        };
      }),
    };
  });
  return { n: rows.length, complete: adjusted.filter(row => row.every(v => v !== null)).length,
    repeatedPatterns: rows.length - new Set(rows.map(row => JSON.stringify(row))).size, dimensions,
    warnings: ["Análisis exploratorio de la muestra seleccionada. No es un baremo ni acredita validación psicométrica.", "Casos completos por dimensión; no se imputan omisiones. N puede variar entre cálculos.", "Alfa depende del modelo y de la muestra. Valores negativos o correlaciones bajas requieren revisión; no eliminan reactivos automáticamente.", "Alfa sin un ítem es una sensibilidad exploratoria calculada con los mismos casos completos; no recomienda eliminarlo ni demuestra que la escala mejore.", "La curva normal es solo una referencia visual; no se presume normalidad. Las muestras pequeñas producen estimaciones inestables."],
  };
}
export type LabAnalysis = ReturnType<typeof analyzeLab>;
