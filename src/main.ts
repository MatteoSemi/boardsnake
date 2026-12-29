import "./style.css";
import {
  createElement,
  Play,
  Pause,
  Settings2,
  RotateCcw,
  Trophy,
  Bluetooth,
  X,
} from "lucide";
import { Game, layout, modes, validate, type Layout } from "./game.ts";
import { frame, draw, palette } from "./render.ts";
const $ = (id: string) => document.getElementById(id)!;
const btn = (id: string) => $(id) as HTMLButtonElement;
const dialog = document.querySelector("dialog")!;
const options: Record<string, string[]> = {
  Board: ["Kilter", "MoonBoard", "Mini", "Custom"],
  Mode: modes,
  Speed: ["Normal", "Slow", "Fast"],
  "Speed limit": ["250", "300", "200"],
  Difficulty: ["Standard", "Relaxed", "Hard"],
  "Maze density (%)": ["6", "3", "12"],
  Food: ["3", "1", "5"],
  "Swipe distance": ["24", "18", "32"],
  "Snake colour": ["Lime", "Gold"],
  "Phone preview": ["On", "Off"],
  Appearance: ["Dark", "Light"],
  Sound: ["Off", "On"],
  Vibration: ["On", "Off"],
  "Keep awake": ["On", "Off"],
  "Flip horizontal": ["Off", "On"],
  "Flip vertical": ["Off", "On"],
};
const prefs: Record<string, string> = JSON.parse(localStorage.prefs || "{}");
const select = (key: string) => $(key) as HTMLSelectElement;
for (const [key, values] of Object.entries(options)) {
  prefs[key] ??= values[0];
  $("options").insertAdjacentHTML(
    "beforeend",
    `<label>${key}<select id="${key}">${values.map((v) => "<option>" + v + "</option>").join("")}</select></label>`,
  );
}
function icon(
  id: string,
  node: Parameters<typeof createElement>[0],
  label = "",
) {
  $(id).replaceChildren(createElement(node), label);
}
icon("settings", Settings2);
icon("close", X);
icon("restart", RotateCcw);
let board: Layout,
  game: Game,
  moon = false,
  timer = 0,
  best = Number(localStorage.best || 0);
let lock: WakeLockSentinel | undefined, audio: AudioContext | undefined;
function reset() {
  if (link) send(new Map());
  pause();
  board =
    prefs.Board === "Custom"
      ? JSON.parse(localStorage.custom)
      : layout(prefs.Board);
  moon = ["MoonBoard", "Mini"].includes(prefs.Board);
  game = new Game(
    board,
    prefs.Mode,
    Date.now(),
    +prefs.Food,
    +prefs["Maze density (%)"],
  );
  if (
    !game.rocks.length &&
    game.food.length === 1 &&
    board.w >= 11 &&
    game.mode === "Classic"
  )
    game.food = [
      Math.floor(board.h * 0.32) * board.w + Math.floor(board.w * 0.73),
    ];
  $("board").textContent =
    (
      {
        Kilter: "Kilter Board",
        Mini: "MoonBoard Mini",
        Custom: "Custom Kilter",
      } as Record<string, string>
    )[prefs.Board] || prefs.Board;
  const preview = prefs["Phone preview"] === "On";
  document.body.classList.toggle(
    "light",
    preview && prefs.Appearance === "Light",
  );
  $("arena").style.visibility = preview ? "visible" : "hidden";
  render();
}
function render() {
  const playing = game.status === "Playing";
  icon("play", playing ? Pause : Play);
  btn("play").ariaLabel = playing ? "Pause" : "Play";
  $("score").textContent = String(game.score);
  if (game.score > best) localStorage.best = best = game.score;
  icon("best", Trophy, String(best));
  $("hint").textContent =
    game.status === "Ready"
      ? "Swipe anywhere to steer"
      : playing
        ? ""
        : game.status;
  const colors = [...palette];
  if (!moon && prefs["Snake colour"] === "Gold") colors[0] = "#ffce48";
  const f = frame(game, moon);
  if (prefs["Phone preview"] === "On")
    requestAnimationFrame(() => {
      if (game === current) draw($("field"), game, f, colors);
    });
  const current = game;
  if (playing) send(f);
}
function pause() {
  clearTimeout(timer);
  void lock?.release();
  if (game?.status === "Playing") {
    game.status = "Paused";
    render();
  }
}
function schedule() {
  let ms = ({ Slow: 600, Normal: 400, Fast: 250 } as Record<string, number>)[
    prefs.Speed
  ];
  ms *=
    prefs.Difficulty === "Hard"
      ? 0.85
      : prefs.Difficulty === "Relaxed"
        ? 1.25
        : 1;
  if (game.mode === "Speed")
    ms = Math.max(+prefs["Speed limit"], ms - game.score * 18);
  timer = window.setTimeout(
    () => {
      const old = game.score;
      game.tick();
      if (audio && old !== game.score && prefs.Sound === "On") {
        const tone = audio.createOscillator(),
          gain = audio.createGain();
        gain.gain.value = 0.04;
        tone.connect(gain).connect(audio.destination);
        tone.start();
        tone.stop(audio.currentTime + 0.08);
      }
      render();
      if (game.status === "Playing") schedule();
      else pause();
    },
    Math.max(ms, minimum()),
  );
}
btn("play").onclick = async () => {
  if (game.status === "Playing") return pause();
  if (["Game over", "Victory"].includes(game.status)) reset();
  if (prefs.Sound === "On") audio ??= new AudioContext();
  game.status = "Playing";
  render();
  schedule();
  if (prefs["Keep awake"] === "On")
    try {
      lock = await navigator.wakeLock.request("screen");
      if (game.status !== "Playing") void lock.release();
    } catch {}
};
btn("restart").onclick = () => reset();
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
document.onkeydown = (e) => {
  if (dialog.open) return;
  const d = (
    {
      arrowup: -game.w,
      w: -game.w,
      arrowdown: game.w,
      s: game.w,
      arrowleft: -1,
      a: -1,
      arrowright: 1,
      d: 1,
    } as Record<string, number>
  )[e.key.toLowerCase()];
  if (d) {
    game.turn(d);
    e.preventDefault();
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) btn("play").click();
  }
  if (e.code === "KeyR") btn("restart").click();
};
let start: PointerEvent | undefined;
const main = document.querySelector("main")!;
main.onpointerdown = (e) => {
  if (e.isPrimary && !(e.target as Element).closest("button")) {
    start = e;
    main.setPointerCapture(e.pointerId);
  }
};
main.onpointerup = main.onpointercancel = () => {
  start = undefined;
};
main.onpointermove = (e) => {
  if (!start || start.pointerId !== e.pointerId) return;
  const x = e.clientX - start.clientX,
    y = e.clientY - start.clientY;
  if (Math.max(Math.abs(x), Math.abs(y)) < +prefs["Swipe distance"]) return;
  start = undefined;
  if (
    game.turn(
      Math.abs(x) > Math.abs(y) ? Math.sign(x) : Math.sign(y) * game.w,
    ) &&
    prefs.Vibration === "On"
  )
    navigator.vibrate?.(12);
};
btn("settings").onclick = () => {
  pause();
  for (const key in prefs) select(key).value = prefs[key];
  diagnose();
  dialog.showModal();
};
btn("close").onclick = () => dialog.close();
btn("apply").onclick = () => {
  if (select("Board").value === "Custom" && !localStorage.custom)
    return alert("Import a Kilter rectangle under Calibration first.");
  for (const key in prefs) prefs[key] = select(key).value;
  localStorage.prefs = JSON.stringify(prefs);
  dialog.close();
  reset();
};
import { connect, uart, rx } from "./boards.ts";
import type { Frame } from "./render.ts";
let link: Awaited<ReturnType<typeof connect>> | undefined,
  error = "",
  busy = false;
function address(i: number) {
  let x = i % board.w,
    y = Math.floor(i / board.w);
  if (prefs["Flip horizontal"] === "On") x = board.w - 1 - x;
  if (prefs["Flip vertical"] === "On") y = board.h - 1 - y;
  return board.ids[y * board.w + x];
}
function send(f: Frame) {
  if (!link || busy) return;
  if (
    link.queue.pending ||
    (link.queue.last > 1200 && f.size > 1 && game.status === "Playing")
  ) {
    pause();
    $("hint").textContent = "Wall too slow. Check connection.";
    return;
  }
  link.render(new Map(Array.from(f, ([i, c]) => [address(i), c])));
}
function minimum() {
  return link ? Math.max(250, link.queue.last * 1.35) : 0;
}
function diagnose() {
  const q = link?.queue;
  document.querySelector("pre")!.textContent = JSON.stringify(
    {
      version: "0.1",
      board: prefs.Board,
      size: [board.w, board.h],
      status: link
        ? "Connected"
        : navigator.bluetooth
          ? "Simulation"
          : "Bluetooth unavailable",
      device: link?.name,
      uart,
      rx,
      colors: moon ? "green, red, blue" : "RGB222 / RGB332",
      lastMs: q?.last,
      meanMs: q?.average,
      dropped: q?.dropped,
      error,
    },
    null,
    2,
  );
}
btn("copy").onclick = () => {
  diagnose();
  void navigator.clipboard.writeText(
    document.querySelector("pre")!.textContent!,
  );
};
function update() {
  icon("connect", Bluetooth, link ? "Disconnect" : "Connect");
  for (const id of ["connect", "settings", "play", "restart"])
    btn(id).disabled = busy;
  for (const key of ["Board", "Snake colour"]) select(key).disabled = !!link;
  diagnose();
}
function lost(reason: string) {
  pause();
  link = undefined;
  error = reason;
  update();
  $("hint").textContent = reason.startsWith("Write")
    ? "Write failed. Reconnect."
    : reason;
}
btn("connect").onclick = async () => {
  pause();
  if (!isSecureContext || !navigator.bluetooth) {
    $("hint").textContent = "Use Android Chrome over HTTPS for Bluetooth.";
    return;
  }
  busy = true;
  update();
  try {
    if (link) {
      const old = link;
      await old.disconnect();
      if (link) {
        link = undefined;
        $("hint").textContent = "Disconnected · Simulation";
      }
    } else {
      $("hint").textContent = "Connecting…";
      link = await connect(
        moon,
        prefs.Board === "Mini",
        prefs["Snake colour"] === "Gold",
        board.ids,
        lost,
      );
      error = "";
      $("hint").textContent = "Connected · Check calibration before play";
    }
  } catch (e) {
    error = String(e);
    $("hint").textContent =
      e instanceof DOMException && e.name === "NotFoundError"
        ? "No device or service selected"
        : "Check Bluetooth, controller and layout.";
  } finally {
    busy = false;
    update();
  }
};
$("cal").innerHTML =
  '<p id="dimensions"></p><input aria-label="Cell" type="number" min="0" value="0" id="cell"><select aria-label="LED colour" id="color"><option>Body</option><option>Food</option><option>Obstacle</option></select><p id="address"></p>';
const cell = $("cell") as HTMLInputElement;
function info() {
  cell.max = String(board.ids.length - 1);
  $("dimensions").textContent =
    board.w +
    " × " +
    board.h +
    " · " +
    (moon ? "Green / red / blue" : "Body / red / blue") +
    " · Apply changes first";
  $("address").textContent = "LED " + (address(+cell.value) ?? "—");
}
cell.oninput = info;
dialog.addEventListener("toggle", info);
for (const name of [
  "Previous",
  "Single",
  "Next",
  "Corners",
  "Row",
  "Column",
  "Clear",
  "Import",
  "Export",
]) {
  const button = document.createElement("button");
  button.textContent = name;
  $("cal").append(button);
  button.onclick = () => {
    if (name === "Export") {
      const a = document.createElement("a");
      a.download = "layout.json";
      a.href =
        "data:application/json," + encodeURIComponent(JSON.stringify(board));
      a.click();
      return;
    }
    if (name === "Import") {
      if (link) return alert("Disconnect first.");
      const file = document.createElement("input");
      file.type = "file";
      file.accept = ".json";
      file.onchange = async () => {
        try {
          const data = JSON.parse(await file.files![0].text());
          validate(data);
          localStorage.custom = JSON.stringify(data);
          select("Board").value = "Custom";
        } catch {
          alert("Invalid Kilter rectangle. Check dimensions and unique IDs.");
        }
      };
      file.click();
      return;
    }
    if (!link) return alert("Connect to test LEDs.");
    if (name === "Previous") cell.stepDown();
    if (name === "Next") cell.stepUp();
    info();
    const i = +cell.value,
      w = board.w,
      n = board.ids.length;
    if (!Number.isInteger(i) || i < 0 || i >= n) return;
    const cells =
      name === "Corners"
        ? [0, w - 1, n - w, n - 1]
        : name === "Row"
          ? board.ids
              .map((_, j) => j)
              .filter((j) => Math.floor(i / w) === Math.floor(j / w))
          : name === "Column"
            ? board.ids.map((_, j) => j).filter((j) => j % w === i % w)
            : name === "Clear"
              ? []
              : [i];
    send(
      new Map(cells.map((j) => [j, [0, 2, 3][select("color").selectedIndex]])),
    );
  };
}
reset();
update();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  void navigator.serviceWorker.register("./sw.js");
