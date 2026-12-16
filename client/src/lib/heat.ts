// Maps a 0-100 temperature onto a colour from icy cyan to white-hot.
const STOPS: [number, [number, number, number]][] = [
  [0, [94, 231, 255]],
  [35, [140, 150, 255]],
  [60, [255, 107, 44]],
  [85, [255, 210, 63]],
  [100, [255, 246, 214]],
];

export function heatColor(t: number): string {
  const v = Math.max(0, Math.min(100, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [p1, c1] = STOPS[i];
    const [p0, c0] = STOPS[i - 1];
    if (v <= p1) {
      const k = (v - p0) / (p1 - p0);
      const c = c0.map((x, j) => Math.round(x + (c1[j] - x) * k));
      return `rgb(${c[0]} ${c[1]} ${c[2]})`;
    }
  }
  return "rgb(255 246 214)";
}

export const LABEL_COPY: Record<string, string> = {
  frozen: "Frozen",
  cool: "Cool",
  warm: "Warm",
  hot: "Hot",
  scorching: "Scorching",
  found: "Found it",
};

export type Guess = {
  word: string;
  exact: boolean;
  similarity: number;
  temperature: number;
  label: string;
  rank: number | null;
  order?: number;
};
