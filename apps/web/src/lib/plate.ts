/**
 * Dot-matrix plate — generated, never a photo.
 *
 * Per the deck's character-set rule: anything that would otherwise be an image
 * is drawn from ░▒▓█. This makes an agent visually identifiable without a
 * hosted asset, and it is deterministic from the agent id, so the same agent
 * always renders the same plate.
 */

const RAMP = '·░▒▓█';

/** Small deterministic hash — same id, same plate, forever. */
function seed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(state: number): () => number {
  let s = state || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000) / 1000;
  };
}

/**
 * A radially symmetric plate. Symmetry is what stops it reading as noise —
 * the eye accepts a generated mark far more readily when it has an axis.
 */
export function plate(id: string, size = 15): string {
  const rand = rng(seed(id));
  const c = (size - 1) / 2;

  // A few concentric bands with randomised intensity, mirrored by construction.
  const bands = Array.from({ length: Math.ceil(size / 2) + 1 }, () => rand());

  const rows: string[] = [];
  for (let y = 0; y < size; y++) {
    let row = '';
    for (let x = 0; x < size; x++) {
      const dx = (x - c) / c;
      const dy = (y - c) / c;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > 1.02) {
        row += RAMP[0];
        continue;
      }
      const band = bands[Math.min(bands.length - 1, Math.floor(r * bands.length))]!;
      // Ring structure plus band noise, quantised to the five-step ramp.
      const v = (Math.cos(r * Math.PI * 2.2) + 1) / 2 * 0.7 + band * 0.3;
      row += RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))];
    }
    rows.push(row);
  }
  return rows.join('\n');
}

/** 7-step sparkline from the character set. */
const SPARK = '▁▂▃▄▅▆▇';

export function sparkline(values: number[], width = 28): string {
  if (values.length === 0) return '';
  const pts = resample(values, width);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  return pts
    .map((v) => SPARK[Math.round(((v - min) / span) * (SPARK.length - 1))])
    .join('');
}

function resample(values: number[], width: number): number[] {
  if (values.length === width) return values;
  return Array.from({ length: width }, (_, i) => {
    const t = (i / (width - 1)) * (values.length - 1);
    const lo = Math.floor(t);
    const hi = Math.min(values.length - 1, lo + 1);
    return values[lo]! + (values[hi]! - values[lo]!) * (t - lo);
  });
}
