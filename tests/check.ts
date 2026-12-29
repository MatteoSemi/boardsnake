import test from "node:test";
import assert from "node:assert/strict";
import { Game, layout, validate, modes } from "../src/game.ts";
import { Kilter, MoonBoard, Queue, chunks } from "../src/boards.ts";
const start = (mode = "Classic") => {
  const g = new Game(layout("Mini"), mode);
  g.status = "Playing";
  return g;
};
test("directions and buffer", () => {
  const g = start();
  g.food = [0];
  const a = g.snakes[0][0];
  g.snakes[0] = [a, a - 1, a - 2];
  assert(!g.turn(-1));
  assert(g.turn(-11));
  assert(g.turn(-1));
  assert(!g.turn(11));
  g.tick();
  assert.equal(g.snakes[0][0], a - 11);
  g.tick();
  g.turn(11);
  g.tick();
  assert.equal(g.snakes[0][0], a - 1);
});
test("growth and pause", () => {
  const g = start();
  g.food = [g.snakes[0][0] + 1];
  g.status = "Paused";
  g.tick();
  assert.equal(g.score, 0);
  g.status = "Playing";
  g.tick();
  assert.equal(g.score, 1);
  assert.equal(g.snakes[0].length, 8);
  assert(!g.snakes[0].includes(g.food[0]));
});
test("vacated tail, self and peaceful overlap", () => {
  for (const m of ["Classic", "Peaceful"]) {
    const g = start(m);
    g.food = [0];
    g.snakes = [[12, 23, 24, 13]];
    g.tick();
    assert.equal(g.status, "Playing");
    g.snakes = [[12, 23, 24, 13, 14]];
    g.tick();
    assert.equal(g.status, m === "Classic" ? "Game over" : "Playing");
  }
});
test("wall and wrap", () => {
  for (const mode of ["Classic", "Wrap"]) {
    const g = start(mode);
    g.snakes = [[10]];
    g.tick();
    assert.equal(g.snakes[0][0], mode === "Wrap" ? 0 : 10);
    assert.equal(g.status, mode === "Wrap" ? "Playing" : "Game over");
  }
});
test("portal exit", () => {
  const g = start("Portal");
  g.snakes = [[11]];
  g.tick();
  assert.equal(g.snakes[0][0], g.gates[1]);
  g.snakes = [[11, g.gates[1], 0]];
  g.tick();
  assert.equal(g.status, "Game over");
});
test("maze and twins", () => {
  for (const m of ["Maze", "Twin"]) {
    const g = start(m);
    g.snakes = m === "Maze" ? [[12]] : [[12], [13, 14]];
    g.rocks = m === "Maze" ? [13] : [];
    g.tick();
    assert.equal(g.status, "Game over");
  }
});
test("victory", () => {
  const g = start();
  g.snakes = [[0]];
  g.food = [1];
  g.rocks = Array.from({ length: 130 }, (_, i) => i + 2);
  g.tick();
  assert.equal(g.status, "Victory");
});
test("all modes reproducible, unique complete layouts", () => {
  for (const mode of modes) assert.deepEqual(start(mode), start(mode));
  for (const b of ["Kilter", "Mini", "MoonBoard"]) validate(layout(b));
  const b = layout("Mini");
  b.ids[0] = b.ids[1];
  assert.throws(() => validate(b));
  b.ids.pop();
  assert.throws(() => validate(b));
});
test("Aurora single, clear, fragmentation and multi packet", () => {
  const k = new Kilter(true);
  assert.deepEqual([...k.encode(new Map())], [1, 1, 171, 2, 84, 3]);
  assert.deepEqual(
    [...k.encode(new Map([[4660, 2]]))],
    [1, 4, 165, 2, 84, 52, 18, 192, 3],
  );
  const data = k.encode(new Map(Array.from({ length: 169 }, (_, i) => [i, 0])));
  assert.deepEqual([data[4], data[262], data[520]], [82, 81, 83]);
  assert(chunks(data).every((p) => p.length <= 20));
  assert.throws(() => new Kilter(false).encode(new Map([[1024, 0]])));
  assert.deepEqual(
    [...new Kilter(false).encode(new Map([[257, 0]]))],
    [1, 3, 125, 2, 80, 1, 49, 3],
  );
});
test("MoonBoard grammar, positions, unsupported colours", () => {
  const m = new MoonBoard(),
    ids = layout("MoonBoard").ids;
  assert.equal(
    new TextDecoder().decode(
      m.encode(
        new Map([
          [ids[187], 0],
          [ids[1], 2],
          [ids[188], 3],
        ]),
      ),
    ),
    "l#S0,E18,P35#",
  );
  assert.equal(new TextDecoder().decode(m.encode(new Map())), "l##");
  assert.throws(() => m.encode(new Map([[198, 1]])));
  assert.throws(() => m.encode(new Map([[1, 4]])));
});
test("serialized latest frame and failure", async () => {
  const log: number[] = [];
  const q = new Queue(
    async (part) => {
      await new Promise((r) => setTimeout(r, 4));
      log.push(part[0]);
      if (part[0] === 4) throw Error();
    },
    () => log.push(-1),
  );
  for (const n of [1, 2, 3]) q.push(new Uint8Array(21).fill(n));
  await q.active;
  assert.deepEqual(log, [1, 1, 3, 3]);
  assert.equal(q.dropped, 1);
  q.push(Uint8Array.of(4));
  await q.active;
  assert(q.closed);
  assert.equal(log.at(-1), -1);
});
test("disconnect cancels remaining fragments", async () => {
  let writes = 0;
  const q = new Queue(async () => {
    writes++;
  }, assert.fail);
  q.push(new Uint8Array(41));
  q.closed = true;
  await q.active;
  assert.equal(writes, 1);
});
