import type { Game } from "./game.ts";
export const palette = [
  "#9ce94d",
  "#d6ff84",
  "#ff5959",
  "#68a6ff",
  "#c38aff",
  "#53e4e6",
];
export type Frame = Map<number, number>;
export function frame(g: Game, moon: boolean) {
  const f: Frame = new Map();
  g.rocks.forEach((i) => f.set(i, 3));
  g.gates.forEach((i) => f.set(i, moon ? 3 : 4));
  g.food.forEach((i) => f.set(i, 2));
  g.snakes.forEach((s, k) => {
    s.forEach((i) => f.set(i, k ? (moon ? 3 : 5) : 0));
    if (!k && !moon) f.set(s[0], 1);
  });
  return f;
}
export function draw(svg: Element, g: Game, f: Frame, colors: string[]) {
  const w = g.w;
  svg.setAttribute("viewBox", `0 0 ${w * 24} ${(24 * g.n) / w}`);
  const xy = (i: number) => [12 + (i % w) * 24, 12 + Math.floor(i / w) * 24];
  let html = "";
  for (let i = 0; i < g.n; i++) {
    const [x, y] = xy(i);
    html += `<circle cx="${x}" cy="${y}" r="2.35" fill="var(--dot)"/>`;
  }
  for (const s of g.snakes)
    s.slice(1).forEach((i, k) => {
      const [x, y] = xy(i),
        [a, b] = xy(s[k]);
      if (Math.hypot(x - a, y - b) === 24)
        html += `<path d="M${x} ${y}L${a} ${b}" stroke="${colors[f.get(i)!]}" stroke-width="19"/>`;
    });
  for (const [i, c] of f) {
    const [x, y] = xy(i),
      head = g.snakes.some((s) => s[0] === i);
    html += `<g transform="translate(${x} ${y})" fill="${colors[c]}">`;
    if (head)
      html += `<g transform="rotate(${g.dir === 1 ? 0 : g.dir === -1 ? 180 : g.dir > 0 ? 90 : -90})"><rect x="-12" y="-12" width="25" height="24" rx="10"/><g fill="#15211c"><circle cx="5" cy="5" r="2.6"/><circle cx="5" cy="-5" r="2.6"/></g><path d="M12 0h6l3 -2m-3 2 3 2" fill="none" stroke="#ff7373" stroke-width="2"/></g>`;
    else if (c === 2)
      html +=
        '<path d="M0 -8Q1 -16 10 -15Q9 -8 0 -8" fill="#abe863"/><path d="M0 -7C-15 -13 -14 11 -4 11Q0 10 4 11C14 11 15 -13 0 -7"/><path d="M-6 0q0 -3 2 -3" stroke="#ffbbbb" stroke-width="2" fill="none"/>';
    else if (g.gates.includes(i))
      html +=
        '<circle r="9" stroke="' +
        colors[c] +
        '" stroke-width="4" fill="none"/>';
    else
      html += g.rocks.includes(i)
        ? '<rect x="-9" y="-9" width="18" height="18" rx="5"/>'
        : '<circle r="9.5"/>';
    html += "</g>";
  }
  svg.innerHTML = html;
}
