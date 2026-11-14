import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const baseUrl = process.env.POLIRESTAURANTE_URL || "http://127.0.0.1:5000";
const password = process.env.POLIRESTAURANTE_DEMO_PASSWORD;
if (!password) throw new Error("Define POLIRESTAURANTE_DEMO_PASSWORD para la prueba visual.");

const profile = await mkdtemp(path.join(tmpdir(), "polirestaurante-chrome-"));
const port = 9327;
const chrome = spawn(chromePath, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--window-size=1440,1000",
  `${baseUrl}/`,
], { stdio: "ignore" });

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function debuggerTarget() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json());
      const page = targets.find((target) => target.type === "page" && target.url.startsWith(baseUrl));
      if (page) return page;
    } catch { /* Chrome todavía está iniciando. */ }
    await delay(150);
  }
  throw new Error("Chrome no expuso la página local para la prueba.");
}

const target = await debuggerTarget();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
let commandId = 0;
const pending = new Map();
socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
});
function command(method, params = {}) {
  const id = ++commandId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
async function screenshot(name) {
  const result = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(new URL(name, import.meta.url), Buffer.from(result.data, "base64"));
}

try {
  await command("Page.enable");
  await command("Runtime.enable");
  await delay(900);
  await screenshot("welcome-desktop.png");
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await screenshot("welcome-mobile.png");
  await command("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  const loginResult = await evaluate(`(async () => {
    document.querySelector('#omitir-animacion').click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    document.querySelector('#usuario-login').value = 'demo_admin';
    document.querySelector('#contrasena').value = ${JSON.stringify(password)};
    document.querySelector('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (!document.querySelector('#app-shell').hidden) return document.querySelector('#session-role').textContent;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return document.querySelector('#login-message').textContent || 'TIMEOUT';
  })()`);
  if (loginResult !== "Administrador") throw new Error(`El login visual no abrió el panel: ${loginResult}`);
  await evaluate(`(async () => {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (document.querySelectorAll('#metric-grid .metric-card').length > 0) return true;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return false;
  })()`);
  await screenshot("dashboard-desktop.png");

  const categoryResult = await evaluate(`(async () => {
    document.querySelector('[data-route="categorias"]').click();
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const count = document.querySelector('#record-count').textContent;
      if (!count.startsWith('0 ') && !count.includes('Esperando')) return count;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return document.querySelector('#record-count').textContent;
  })()`);
  await screenshot("categorias-desktop.png");
  await command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await screenshot("categorias-mobile.png");

  const moduleCount = await evaluate("document.querySelectorAll('#module-navigation .nav-item').length");
  console.log(JSON.stringify({ loginRole: loginResult, categoryResult, moduleCount }));
} finally {
  socket.close();
  chrome.kill();
  await delay(250);
  await rm(profile, { recursive: true, force: true });
}
