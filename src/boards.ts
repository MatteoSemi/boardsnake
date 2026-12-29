import type { Frame } from "./render.ts";
export const uart = "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  rx = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const ad = "4488b571-7806-4df6-bcff-a2897e4953ff";
interface Adapter {
  encode(frame: Frame): Uint8Array;
}
function check(id: number, max: number) {
  if (!Number.isInteger(id) || id < 0 || id > max)
    throw Error("Invalid LED position");
}
export class MoonBoard implements Adapter {
  max: number;
  constructor(mini = false) {
    this.max = mini ? 131 : 197;
  }
  encode(frame: Frame) {
    const list = Array.from(frame, ([id, c]) => {
      check(id, this.max);
      const role = ["S", "S", "E", "P"][c];
      if (!role) throw Error("Unsupported MoonBoard colour");
      return role + id;
    });
    return new TextEncoder().encode("l#" + list.join(",") + "#");
  }
}
export class Kilter implements Adapter {
  v3: boolean;
  gold: boolean;
  constructor(v3: boolean, gold = false) {
    this.v3 = v3;
    this.gold = gold;
  }
  encode(frame: Frame) {
    const v = this.v3,
      limit = v ? 84 : 127;
    const entries = Array.from(frame, ([id, c]) => {
      check(id, v ? 65535 : 1023);
      const color = (
        v
          ? [this.gold ? 216 : 24, 255, 192, 3, 163, 27]
          : [this.gold ? 224 : 48, 252, 192, 12, 204, 60]
      )[c];
      if (color === undefined) throw Error("Unsupported Kilter colour");
      return v ? [id & 255, id >> 8, color] : [id & 255, (id >> 8) | color];
    });
    const bytes: number[] = [];
    for (let i = 0; i < entries.length || i === 0; i += limit) {
      const last = i + limit >= entries.length;
      const cmd = (v ? 81 : 77) + (i === 0 ? (last ? 3 : 1) : last ? 2 : 0);
      const body = [cmd, ...entries.slice(i, i + limit).flat()];
      bytes.push(
        1,
        body.length,
        ~body.reduce((a, b) => a + b, 0) & 255,
        2,
        ...body,
        3,
      );
    }
    return Uint8Array.from(bytes);
  }
}
export function chunks(data: Uint8Array) {
  const parts = [];
  for (let i = 0; i < data.length; i += 20) parts.push(data.slice(i, i + 20));
  return parts;
}
export class Queue {
  active?: Promise<void>;
  pending?: Uint8Array;
  closed = false;
  dropped = 0;
  last = 0;
  average = 0;
  count = 0;
  write: (data: Uint8Array<ArrayBuffer>) => Promise<void>;
  fail: (e: unknown) => void;
  constructor(write: Queue["write"], fail: Queue["fail"]) {
    this.write = write;
    this.fail = fail;
  }
  push(data: Uint8Array) {
    if (this.closed) return;
    if (this.pending) this.dropped++;
    this.pending = data;
    this.active ??= this.drain();
  }
  async drain() {
    try {
      while (this.pending && !this.closed) {
        const data = this.pending;
        this.pending = undefined;
        const start = performance.now();
        for (const part of chunks(data)) {
          if (this.closed) return;
          await this.write(part);
        }
        this.last = Math.round(performance.now() - start);
        this.average += (this.last - this.average) / ++this.count;
      }
    } catch (e) {
      this.closed = true;
      this.fail(e);
    } finally {
      this.active = undefined;
    }
  }
}
export async function connect(
  moon: boolean,
  mini: boolean,
  gold: boolean,
  ids: number[],
  lost: (reason: string) => void,
) {
  const device = await navigator.bluetooth.requestDevice({
    filters: moon ? [{ namePrefix: "MoonBoard" }] : [{ services: [ad] }],
    optionalServices: [uart],
  });
  const server = device.gatt!;
  try {
    const version = device.name?.match(/@(\d+)$/)?.[1] ?? "2";
    if (!moon && !["2", "3"].includes(version))
      throw Error("Unsupported Aurora API");
    const adapter = moon
      ? new MoonBoard(mini)
      : new Kilter(version === "3", gold);
    adapter.encode(new Map(ids.map((i) => [i, 0])));
    await server.connect();
    const channel = await (
      await server.getPrimaryService(uart)
    ).getCharacteristic(rx);
    if (!channel.properties.writeWithoutResponse && !channel.properties.write)
      throw Error("Unsupported RX");
    const queue = new Queue(
      (part) =>
        channel.properties.writeWithoutResponse
          ? channel.writeValueWithoutResponse(part)
          : channel.writeValueWithResponse(part),
      (e) => {
        device.removeEventListener("gattserverdisconnected", drop);
        server.disconnect();
        lost("Write failed. Reconnect. " + String(e));
      },
    );
    function drop() {
      queue.closed = true;
      lost("Connection lost. LEDs may remain lit.");
    }
    device.addEventListener("gattserverdisconnected", drop, { once: true });
    let previous = "";
    return {
      queue,
      name: device.name,
      render(f: Frame) {
        const bytes = adapter.encode(f),
          key = bytes.join();
        if (previous !== key) {
          previous = key;
          queue.push(bytes);
        }
      },
      async disconnect() {
        queue.pending = undefined;
        await queue.active;
        if (!queue.closed) {
          queue.push(adapter.encode(new Map()));
          await queue.active;
        }
        queue.closed = true;
        device.removeEventListener("gattserverdisconnected", drop);
        server.disconnect();
      },
    };
  } catch (e) {
    server.disconnect();
    throw e;
  }
}
