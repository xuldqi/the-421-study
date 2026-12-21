// Screenshot capture + smoke test via headless Chrome DevTools Protocol.
// Drives the real UI (clicks the room, types on the keypads, turns the dials)
// and captures four real renders into screenshots/. No dependencies.
// Usage: node shot-capture.mjs [chrome-binary]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const chromeBin = process.argv[2] ?? '/opt/meta-chromium/chrome';
const PORT = 9337;
const pageUrl = pathToFileURL(join(root, 'game', 'index.html')).href;

const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/escape-room-chrome',
  '--window-size=1440,940',
  'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitJson(path) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
      if (res.ok) return await res.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('chrome debugging port never came up');
}

const targets = await waitJson('/json');
const wsUrl = targets.find(t => t.type === 'page').webSocketDebuggerUrl;
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let nextId = 1;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + (msg.params.exceptionDetails?.text ?? ''));
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = nextId++;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
  const file = join(root, 'screenshots', name);
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(name, statSync(file).size, 'bytes');
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 940, deviceScaleFactor: 1, mobile: false,
  });
  await send('Page.navigate', { url: pageUrl });
  await sleep(900);
  mkdirSync(join(root, 'screenshots'), { recursive: true });

  // 1. The room as you wake up in it: three locks, clues in plain sight.
  await shot('1-room.jpg');

  // 2. Drawer keypad: type 0421 from the clock/calendar clue, drawer opens,
  //    brass key lands in the inventory bar.
  await evaluate(`document.querySelector('#desk').click()`);
  await sleep(250);
  for (const k of ['0', '4', '2', '1', 'ok']) {
    await evaluate(`document.querySelector('[data-key="${k}"]').click()`);
    await sleep(140);
  }
  await sleep(750);
  console.log('after drawer:', await evaluate(
    `JSON.stringify({drawer:__escapeRoom.state.drawerOpen, bag:__escapeRoom.state.bag})`));
  await shot('2-drawer.jpg');

  // 3. Safe: brass key first, then the moon/star/sun dials turned to 7-3-9.
  await evaluate(`document.querySelector('#safe').click()`);
  await sleep(250);
  await evaluate(`document.querySelector('#useBrass').click()`);
  await sleep(300);
  for (const [dial, times] of [[0, 7], [1, 3], [2, 9]]) {
    for (let i = 0; i < times; i++) {
      await evaluate(
        `document.querySelector('[data-dial="${dial}"][data-dir="1"]').click()`);
      await sleep(90);
    }
  }
  await sleep(350);
  console.log('dials:', await evaluate(`__escapeRoom.state.dials.join('')`));
  await shot('3-safe-dial.jpg');

  // 4. Open the safe, read the note, type the book-count code on the door
  //    keypad, turn the door key: victory.
  await evaluate(`document.querySelector('#trySafe').click()`);
  await sleep(800);
  await evaluate(`document.querySelector('#door').click()`);
  await sleep(250);
  for (const k of ['3', '1', '4', '2', 'ok']) {
    await evaluate(`document.querySelector('[data-key="${k}"]').click()`);
    await sleep(140);
  }
  await sleep(350);
  await evaluate(`document.querySelector('#useDoorKey').click()`);
  await sleep(1200);
  console.log('escaped:', await evaluate(`__escapeRoom.state.escaped`));
  await shot('4-escaped.jpg');

  // Self-test page: the real puzzle logic end to end.
  await send('Page.navigate', { url: pageUrl + '?selftest=1' });
  await sleep(700);
  console.log(await evaluate(`document.querySelector('#selftest').textContent`));
  console.log('title:', await evaluate(`document.title`));
  console.log('console errors:', consoleErrors.length ? consoleErrors : 'none');
} finally {
  ws.close();
  chrome.kill('SIGKILL');
}
