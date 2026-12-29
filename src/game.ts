import { positions } from "./kilter.ts";
export const modes = [
  "Classic",
  "Maze",
  "Multi-food",
  "Wrap",
  "Peaceful",
  "Portal",
  "Speed",
  "Twin",
];
export type Layout = { w: number; h: number; ids: number[] };
export function layout(name: string): Layout {
  if (name === "Kilter") return { w: 17, h: 19, ids: positions };
  const h = name === "Mini" ? 12 : 18;
  return {
    w: 11,
    h,
    ids: Array.from({ length: 11 * h }, (_, i) => {
      const x = i % 11,
        y = Math.floor(i / 11);
      return x * h + (x % 2 ? y : h - 1 - y);
    }),
  };
}
export function validate({ w, h, ids }: Layout) {
  if (
    ![w, h].every((n) => Number.isInteger(n) && n >= 7 && n <= 40) ||
    !Array.isArray(ids) ||
    ids.length !== w * h ||
    new Set(ids).size !== ids.length ||
    ids.some((i) => !Number.isInteger(i) || i < 0 || i > 65535)
  )
    throw Error("Use a complete 7–40 cell rectangle with unique positions.");
}
export class Game {
  w: number;
  n: number;
  mode: string;
  seed: number;
  count: number;
  snakes: number[][];
  food: number[] = [];
  rocks: number[] = [];
  gates: number[] = [];
  dir = 1;
  turns: number[] = [];
  score = 0;
  status = "Ready";
  constructor(
    board: Layout,
    mode = "Classic",
    seed = 1,
    count = 3,
    density = 6,
  ) {
    validate(board);
    this.w = board.w;
    this.n = board.ids.length;
    this.mode = mode;
    this.seed = seed;
    this.count = mode === "Multi-food" ? count : 1;
    const a = Math.floor(board.h * 0.57) * this.w + Math.floor(this.w * 0.5);
    this.snakes = [[a, a - 1, a - 2]];
    if (board.w >= 11)
      this.snakes[0].push(
        a - 2 + this.w,
        a - 2 + 2 * this.w,
        a - 3 + 2 * this.w,
        a - 4 + 2 * this.w,
      );
    if (mode === "Twin")
      this.snakes.push([
        a - 2 * this.w,
        a - 1 - 2 * this.w,
        a - 2 - 2 * this.w,
      ]);
    const safe = [a + 1, a + 2, a - this.w, a + this.w];
    if (mode === "Portal") this.gates = [this.w + 1, this.n - this.w - 2];
    if (mode === "Maze") {
      const candidates = this.free().filter((i) => !safe.includes(i));
      const goal = Math.min(40, Math.floor((this.n * density) / 100));
      while (candidates.length && this.rocks.length < goal) {
        this.rocks.push(
          candidates.splice(this.random(candidates.length), 1)[0],
        );
        const seen = new Set([a]);
        for (const i of seen)
          for (const d of [1, -1, this.w, -this.w]) {
            const j = this.step(i, d);
            if (j >= 0 && !this.rocks.includes(j)) seen.add(j);
          }
        if (seen.size !== this.n - this.rocks.length) this.rocks.pop();
      }
    }
    this.spawn();
  }
  random(n: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((this.seed / 2 ** 32) * n);
  }
  free() {
    const used = new Set([
      ...this.food,
      ...this.rocks,
      ...this.gates,
      ...this.snakes.flat(),
    ]);
    return Array.from({ length: this.n }, (_, i) => i).filter(
      (i) => !used.has(i),
    );
  }
  spawn() {
    while (this.food.length < this.count) {
      const f = this.free();
      if (!f.length) {
        if (!this.food.length) this.status = "Victory";
        break;
      }
      this.food.push(f[this.random(f.length)]);
    }
  }
  step(i: number, d: number) {
    let j = i + d;
    if (
      Math.abs(d) === 1 &&
      Math.floor(j / this.w) !== Math.floor(i / this.w)
    ) {
      if (!["Wrap", "Peaceful"].includes(this.mode)) return -1;
      j -= d * this.w;
    }
    return ["Wrap", "Peaceful"].includes(this.mode)
      ? (j + this.n) % this.n
      : j < 0 || j >= this.n
        ? -1
        : j;
  }
  turn(d: number) {
    if (
      this.status !== "Playing" ||
      this.turns.length >= 2 ||
      Math.abs(this.turns.at(-1) ?? this.dir) === Math.abs(d)
    )
      return false;
    this.turns.push(d);
    return true;
  }
  tick() {
    if (this.status !== "Playing") return;
    this.dir = this.turns.shift() ?? this.dir;
    const entries = this.snakes.map((s) => this.step(s[0], this.dir));
    const heads = entries.map((i) =>
      this.gates.includes(i) ? this.gates[1 - this.gates.indexOf(i)] : i,
    );
    const occupied = this.snakes.flatMap((s, k) =>
      this.food.includes(heads[k]) ? s : s.slice(0, -1),
    );
    if (
      new Set(heads).size < heads.length ||
      [...entries, ...heads].some(
        (i) =>
          i < 0 ||
          this.rocks.includes(i) ||
          (this.mode !== "Peaceful" && occupied.includes(i)),
      )
    ) {
      this.status = "Game over";
      return;
    }
    heads.forEach((i, k) => {
      const s = this.snakes[k];
      s.unshift(i);
      if (this.food.includes(i)) {
        this.food.splice(this.food.indexOf(i), 1);
        this.score++;
      } else s.pop();
    });
    this.spawn();
  }
}
