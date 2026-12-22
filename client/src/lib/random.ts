// Generator slučajnih brojeva sa "sjemenom" (seed): isti seed daje isti niz.
// Koristimo ga da redoslijed ponuđenih odgovora ostane isti kad nastaviš kviz.
export function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Fisher–Yates miješanje; vraća NOVI niz
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Redoslijed opcija za jedno pitanje u jednom kvizu (uvijek isti za isti par)
export function optionOrder(quizId: number, questionId: string, count: number) {
  const rng = mulberry32(hashString(`${quizId}:${questionId}`));
  return shuffle(
    Array.from({ length: count }, (_, i) => i),
    rng
  );
}
