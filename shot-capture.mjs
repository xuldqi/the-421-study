// Capture the four entry screenshots by actually playing the game.
//
//   node shot-capture.mjs [chrome-binary]
//
// It starts the local server, opens the game in headless Chrome over the
// DevTools Protocol (Node 22's built-in WebSocket, no dependencies), clicks
// the real hotspots / keypad keys / dial buttons a player would click, and
// saves a JPEG after each beat of the clue chain:
//   1-room.jpg       the study as you wake up in it
//   2-drawer.jpg     drawer open, brass key in the bag
//   3-safe-dial.jpg  safe dials turned to 7-3-9, ready to open
//   4-escaped.jpg    the win screen after walking out
// Every frame is a real render of game/index.html; nothing is composited.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const chromeBin = process.argv[2] || 'google-chrome';
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts'], { cwd: here, stdio: 'ignore' });
const chrome = spawn(chromeBin, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--user-data-dir=/tmp/escape-room-chrome-profile',
  `--remote-debugging-port=${PORT}`, '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

async function pageSocketUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* chrome not up yet */ }
    await sleep(250);
  }
  throw new Error('headless Chrome never came up');
}

const ws = new WebSocket(await pageSocketUrl());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const waiting = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && waiting.has(msg.id)) {
    waiting.get(msg.id)(msg);
    waiting.delete(msg.id);
  }
});
function cdp(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => waiting.set(id, resolve));
}
async function evaluate(expression) {
  const msg = await cdp('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  if (msg.result?.exceptionDetails) {
    throw new Error('page error: ' + JSON.stringify(msg.result.exceptionDetails).slice(0, 400));
  }
  return msg.result?.result?.value;
}
const click = (selector) =>
  evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
async function shot(name) {
  await sleep(650); // let CSS transitions settle before the frame
  const msg = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const file = join(here, 'screenshots', name);
  writeFileSync(file, Buffer.from(msg.result.data, 'base64'));
  console.log('wrote', file);
}
async function typeCode(code) {
  for (const digit of code) await click(`#padKeys button[data-key="${digit}"]`);
  await click('#padKeys button[data-key="确认"]');
}

try {
  mkdirSync(join(here, 'screenshots'), { recursive: true });
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
  });
  await cdp('Page.navigate', { url: 'http://localhost:8323/' });
  await sleep(1200);

  // Beat 1: the room as it greets you, clock stopped at 4:21.
  await shot('1-room.jpg');

  // Beat 2: focus the desk and key in the clock/calendar code.
  await click('[data-focus="desk"]');
  await sleep(300);
  await typeCode('0421');
  await sleep(500);
  const afterDrawer = await evaluate('window.__escape.state()');
  if (!afterDrawer.drawerOpen || !afterDrawer.bag.brass) {
    throw new Error('drawer beat failed: ' + JSON.stringify(afterDrawer));
  }
  await shot('2-drawer.jpg');

  // Beat 3: brass key in the safe lock, dials turned moon-star-sun.
  await click('[data-focus="safe"]');
  await sleep(300);
  await click('#actBtn');
  await sleep(300);
  for (let i = 0; i < 7; i++) await click('#dials button[data-dial="0"][data-dir="1"]');
  for (let i = 0; i < 3; i++) await click('#dials button[data-dial="1"][data-dir="1"]');
  for (let i = 0; i < 9; i++) await click('#dials button[data-dial="2"][data-dir="1"]');
  await sleep(300);
  await shot('3-safe-dial.jpg');

  // Beat 4: open the safe, count the books at the door, walk out.
  await click('#actBtn');
  await sleep(900);
  await click('[data-focus="door"]');
  await sleep(300);
  await typeCode('3142');
  await sleep(400);
  await click('#actBtn');
  await sleep(1400);
  const end = await evaluate('window.__escape.state()');
  if (!end.escaped) throw new Error('escape beat failed: ' + JSON.stringify(end));
  await shot('4-escaped.jpg');
  console.log('all four screenshots captured, final state:', JSON.stringify(end));
} finally {
  ws.close();
  chrome.kill();
  server.kill();
}
