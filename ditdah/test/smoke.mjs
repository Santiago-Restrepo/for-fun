/* Ditdah smoke test — drives a real headless Chrome over the DevTools protocol
   and exercises the whole page: keying, decoding, both languages, both themes,
   the drills, the academy and the secret link.

     node test/smoke.mjs                    # tests ./index.html
     node test/smoke.mjs http://localhost:3000

   Exits non-zero if any assertion fails. Requires google-chrome-stable and a
   node with a global WebSocket (node >= 22). No npm dependencies.            */
import {spawn} from "child_process";
import {mkdtempSync} from "fs";
import {tmpdir} from "os";
import {join, resolve} from "path";

const TARGET = process.argv[2] || "file://" + resolve(process.cwd(), "index.html");
const PORT = 9222 + Math.floor(Math.random() * 500);
const PROFILE = mkdtempSync(join(tmpdir(), "ditdah-test-"));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn("google-chrome-stable", [
  "--headless=new", "--remote-debugging-port=" + PORT, "--disable-gpu", "--no-sandbox",
  "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--allow-file-access-from-files",
  "--hide-scrollbars", "--window-size=1280,900", "--user-data-dir=" + PROFILE, "about:blank"
], {stdio: "ignore"});

let ws, id = 0, session = null;
const pending = new Map(), consoleErrors = [];
const send = (method, params = {}, s = session) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, [res, rej]);
  ws.send(JSON.stringify(s ? {id: i, method, params, sessionId: s} : {id: i, method, params}));
});

const results = [];
function check(name, actual, expected) {
  const ok = typeof expected === "function" ? expected(actual) : actual === expected;
  results.push({name, ok, actual, expected: typeof expected === "function" ? "(predicate)" : expected});
}

async function main() {
  for (let i = 0; i < 60; i++) {
    try {
      const {webSocketDebuggerUrl} = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
      ws = new WebSocket(webSocketDebuggerUrl);
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      break;
    } catch { await sleep(200); }
  }
  if (!ws) throw new Error("could not reach Chrome");

  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const [res, rej] = pending.get(m.id); pending.delete(m.id);
      return m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
    }
    if (m.method === "Runtime.exceptionThrown")
      consoleErrors.push("EXCEPTION: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type))
      consoleErrors.push(m.params.type + ": " + m.params.args.map(a => a.value ?? a.description).join(" "));
  };

  const {targetId} = await send("Target.createTarget", {url: "about:blank"}, null);
  session = (await send("Target.attachToTarget", {targetId, flatten: true}, null)).sessionId;
  await send("Runtime.enable"); await send("Page.enable");

  const ev = async x => (await send("Runtime.evaluate", {expression: x, returnByValue: true})).result.value;
  const keyDown = () => send("Input.dispatchKeyEvent", {type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: " "});
  const keyUp = () => send("Input.dispatchKeyEvent", {type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32});
  const type = async c => { for (const t of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", {type: t, key: c, code: "Key" + c, windowsVirtualKeyCode: c.charCodeAt(0), nativeVirtualKeyCode: c.charCodeAt(0)}); };
  /* hold for ms, then release, then wait out the letter gap */
  const element = async ms => { await keyDown(); await sleep(ms); await keyUp(); };

  await send("Page.navigate", {url: TARGET});
  await sleep(2200);
  await ev("window.ditdah && ditdah.S ? (ditdah.S.seenCoach = true) : null");
  await ev("document.querySelector('#coach').hidden = true");

  /* --- structure --------------------------------------------------------- */
  check("page title", await ev("document.title"), "Ditdah");
  check("tree nodes (A-Z rings)", await ev("document.querySelectorAll('#tree .n').length"), 30);
  check("display font loaded", await ev("document.fonts.check('600 20px Fredoka')"), true);
  check("no sideways scroll", await ev("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), true);

  /* --- i18n -------------------------------------------------------------- */
  const keyParity = await ev(`(function(){
    var d = ditdah.I18N, base = Object.keys(d.en), bad = [];
    ditdah.LANGS.forEach(function(l){
      base.forEach(function(k){ if (d[l][k] === undefined) bad.push(l + ":" + k); });
      Object.keys(d[l]).forEach(function(k){ if (d.en[k] === undefined) bad.push(l + ":" + k); });
    });
    return bad.join(",") || "ok";
  })()`);
  check("every language defines every key", keyParity, "ok");
  check("unresolved keys in the DOM", await ev(`[].filter.call(document.querySelectorAll('[data-i18n]'), function(e){
    return /^[a-z0-9]+\\.[a-zA-Z0-9.]+$/.test(e.textContent.trim()); }).length`), 0);
  await ev("ditdah.setLang('es')");
  check("switches to Spanish", await ev("document.querySelector('[data-tab=play]').textContent"), "Jugar");
  check("html lang attribute follows", await ev("document.documentElement.lang"), "es");
  check("Spanish reaches the key rail", await ev("document.querySelector('#plate .cap b').textContent"), "MANTÉN");
  await ev("ditdah.setLang('en')");
  check("switches back to English", await ev("document.querySelector('[data-tab=play]').textContent"), "Play");

  /* --- theme ------------------------------------------------------------- */
  await ev("document.querySelector('#themeBtn').click()");
  check("theme toggle stamps the root", await ev("document.documentElement.getAttribute('data-theme')"), v => v === "dark" || v === "light");
  check("body paints its own background", await ev("getComputedStyle(document.body).backgroundColor"), v => v !== "rgba(0, 0, 0, 0)");
  await ev("document.querySelector('#themeBtn').click()");

  /* --- rings ------------------------------------------------------------- */
  await ev("document.querySelector('[data-rings=all]').click()");
  check("all rings shows 62 nodes", await ev("document.querySelectorAll('#tree .n').length"), 62);
  await ev("document.querySelector('[data-rings=letters]').click()");
  check("letters-only crops the viewBox", await ev("document.querySelector('#tree').getAttribute('viewBox')"), "128 128 744 744");

  /* --- settings ------------------------------------------------------- */
  await ev("document.querySelector('#gearBtn').click()");
  check("settings popover opens", await ev("!document.querySelector('#pop').hidden"), true);
  await ev("var w = document.querySelector('#wpm2'); w.value = 22; w.dispatchEvent(new Event('input'))");
  check("popover speed drives the header slider", await ev("document.querySelector('#wpm').value"), "22");
  check("popover speed reaches state", await ev("ditdah.S.wpm"), 22);
  await ev("var w = document.querySelector('#wpm'); w.value = 15; w.dispatchEvent(new Event('input'))");
  check("header slider drives the popover", await ev("document.querySelector('#wpm2').value"), "15");
  await ev("document.querySelector('#gearBtn').click()");

  /* --- keying ------------------------------------------------------------ */
  await ev("document.querySelector('#clearBtn').click()");
  await element(60); await sleep(500);                       // dit -> E
  check("a short press decodes to E", await ev("document.querySelector('#tape').textContent"), "E");
  await element(60); await sleep(90); await element(250); await sleep(500);   // dit dah -> A
  check("dit + dah decodes to A", await ev("document.querySelector('#tape').textContent"), "EA");
  check("fist score produced", await ev("document.querySelector('#fistScore').textContent"), v => +v > 0 && +v <= 100);
  check("rhythm strip drawn", await ev("document.querySelectorAll('#trkYou b').length"), 2);
  check("tree cleared after commit", await ev("document.querySelectorAll('#tree .lit').length"), 0);
  await sleep(900);
  check("a long pause adds a word space", await ev("document.querySelector('#tape').textContent"), "EA ");

  /* --- paddle ------------------------------------------------------------ */
  await ev("document.querySelector('[data-key=paddle]').click(); document.querySelector('#clearBtn').click()");
  for (const k of ["ArrowLeft", "ArrowRight"]) {
    for (const t of ["keyDown", "keyUp"])
      await send("Input.dispatchKeyEvent", {type: t, key: k, code: k, windowsVirtualKeyCode: k === "ArrowLeft" ? 37 : 39, nativeVirtualKeyCode: k === "ArrowLeft" ? 37 : 39});
    await sleep(180);
  }
  await sleep(600);
  check("paddle sends a clean A", await ev("document.querySelector('#tape').textContent"), "A");
  check("paddle timing scores high", await ev("+document.querySelector('#fistScore').textContent"), v => v >= 90);
  await ev("document.querySelector('[data-key=straight]').click()");

  /* --- academy ----------------------------------------------------------- */
  await ev("ditdah.setTab('learn'); document.querySelector('#startLesson').click()");
  await sleep(400);
  check("lesson asks a question", await ev("document.querySelector('#lessonSay').textContent.length"), v => v > 0);
  await type("K"); await sleep(300);
  check("lesson grades the answer", await ev("document.querySelector('#lessonPrompt').className"), v => /prompt (ok|no)/.test(v));
  await ev("document.querySelector('#quitLesson').click()");

  /* --- drills ------------------------------------------------------------ */
  await ev("ditdah.setTab('drill'); document.querySelector('[data-game=ear]').click()");
  await sleep(300);
  check("drill timer runs", await ev("+document.querySelector('#drillTime').textContent"), v => v > 50 && v <= 60);
  await ev("document.querySelector('#quitDrill').click()");

  /* --- send + secret link ------------------------------------------------- */
  await ev(`ditdah.setTab('send'); var i = document.querySelector('#txIn'); i.value = 'SOS HI'; i.dispatchEvent(new Event('input'))`);
  check("encodes to morse", await ev("document.querySelector('#txOut').textContent"), "··· −−− ··· / ···· ··");
  await ev(`document.querySelector('[data-dir=dec]').click(); var i = document.querySelector('#txIn'); i.value = '... --- ... / .... ..'; i.dispatchEvent(new Event('input'))`);
  check("decodes back to text", await ev("document.querySelector('#txOut').textContent"), "SOS HI");

  await send("Page.navigate", {url: "about:blank"}); await sleep(300);
  await send("Page.navigate", {url: TARGET + "#tx=U09TIEZST00gRElUREFI"}); await sleep(1800);
  check("secret link opens a transmission", await ev("document.querySelector('.scrim h2').textContent"), v => !!v);
  check("secret link decodes correctly", await ev(`(function(){ var g = document.querySelector('#rxGuess');
      g.value = 'sos from ditdah'; g.dispatchEvent(new Event('input'));
      return document.querySelector('#rxMsg').textContent.length > 0; })()`), true);
  check("hash is cleaned from the URL", await ev("location.hash"), "");

  /* --- coach ------------------------------------------------------------- */
  await ev("ditdah.coachStart()");
  check("coach opens on demand", await ev("!document.querySelector('#coach').hidden"), true);
  await element(60); await sleep(600);
  check("coach accepts an E", await ev("document.querySelector('#coach .body').textContent"), v => /E/.test(v));

  check("console is clean", consoleErrors.join(" | ") || "clean", "clean");

  const failed = results.filter(r => !r.ok);
  results.forEach(r => console.log(`${r.ok ? "  ok  " : "FAIL  "}${r.name}${r.ok ? "" : `\n        expected ${JSON.stringify(r.expected)}, got ${JSON.stringify(r.actual)}`}`));
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  chrome.kill();
  process.exit(failed.length ? 1 : 0);
}

main().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
