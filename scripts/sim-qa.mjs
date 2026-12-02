/**
 * 세션 iOS 시뮬레이터(`seedbook-<워크트리>`, `pnpm --filter @seedbook/mobile dev:ios-sim` 이 만든다)의 Seedbook Dev 를
 * computer-use 없이 조작한다. 다른 세션의 시뮬레이터는 고르지 않는다.
 *
 *   pnpm --filter @seedbook/mobile sim <명령> [인자]
 *
 * 앱 화면 (WebView DOM — 시뮬레이터의 Web Inspector 소켓에 ios_webkit_debug_proxy 를 잠깐 붙인다):
 *   text [--all]               지금 경로와 화면에 보이는 글자 (덮인·화면 밖 글자는 뺀다, --all 은 문서 전체)
 *   tap <대상>                 대상: 보이는 글자(완전히 같은 것 → 포함) 또는 CSS 선택자. `text=…`·`css=…` 로 강제
 *   type <대상> <글자>         입력칸(또는 그 label)에 글자를 넣는다
 *   wait <대상> [초]           대상이 보일 때까지 (기본 15초)
 *   eval <JS 식>               식의 값을 JSON 으로 (Promise 면 기다린다)
 *
 * 시스템 (xcrun simctl):
 *   screenshot [파일]          PNG (기본 apps/mobile/build/sim-qa/screenshots/sim-<시각>.png — 경로를 출력한다)
 *   open <주소|/앱 경로>       simctl openurl (https·kakao<키> 스킴 등). `/accounts/a1` 은 앱 딥링크 seedbook-dev://accounts/a1
 *                              로 열고 iOS 의 "Open in 씨드북 Dev?" 확인을 누른다
 *   push [--kind k] [--title t] [--body b] [--portfolioId id] [--rebalancingId id] | push <payload.json>
 *   privacy <grant|revoke|reset> <서비스>   카메라·사진·위치 등 (알림 권한은 simctl 로 못 준다 → ui-tap)
 *   appearance <light|dark>    화면 모드
 *   launch | terminate         Seedbook Dev 실행·종료
 *   rotate                     지원하지 않는다 (아래)
 *
 * 네이티브 시트·시스템 팝업 (접근성 CLI AXe — `brew install cameroncooke/axe/axe`):
 *   ui [--raw]                 화면 요소 목록 (종류 "이름" [값] (id=식별자)), --raw 는 위치까지 담은 AXe 트리 JSON
 *   ui-tap <이름> [--type Button] [--wait 초]   그 이름(없으면 그 글자가 들어간 이름)의 요소를 누른다 — 권한
 *                              팝업 Allow, 카카오 시트 Continue, 네이티브 탭 막대, 알림 배너 (기본 5초 기다린다)
 *   ui-tap --id <식별자>        식별자로 누른다
 *   ui-type <글자>             지금 포커스된 칸에 키보드로 입력
 *   home                       홈 버튼 (앱을 백그라운드로 — 알림 배너를 볼 때)
 *
 * 회전: simctl 에 회전 명령이 없고 AXe `rotate` 는 실기기·iPhone Duo 만 된다. 앱은 세로 전용(`UISupportedInterface
 * Orientations` = Portrait)이라 시뮬레이터 회전 QA 가 필요하면 `dev:ios-sim:show` 창의 Device > Rotate 를 사람이
 * 누르거나, 그것도 안 될 때만 computer-use 를 쓴다 (이유를 PR·보고에 적는다).
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findSimulator, simulatorName } from "./dev-app-lib.mjs";
import {
  DEV_BUNDLE_ID,
  findExpression,
  formatAgentRow,
  openUrlArgument,
  PRIVACY_SERVICES,
  parseAgentRows,
  pickAgentTarget,
  pickAppPage,
  pushPayload,
  screenTextExpression,
  tapExpression,
  typeExpression,
  webInspectorSocketFor,
} from "./sim-qa-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IWDP = "ios_webkit_debug_proxy";

function fail(message) {
  console.error(`[sim] ${message}`);
  process.exit(1);
}

function output(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...options });
}

function hasCommand(command) {
  return spawnSync("which", [command], { stdio: "ignore" }).status === 0;
}

/** 이 세션 시뮬레이터 UDID (켜져 있어야 한다). */
function sessionUdid() {
  const name = simulatorName(ROOT);
  const simulator = findSimulator(
    JSON.parse(output("xcrun", ["simctl", "list", "devices", "--json"])),
    name
  );
  if (!simulator)
    fail(`${name} 시뮬레이터가 없다 — pnpm --filter @seedbook/mobile dev:ios-sim 으로 만든다`);
  if (simulator.state !== "Booted")
    fail(`${name} 이 꺼져 있다 — pnpm --filter @seedbook/mobile dev:ios-sim 으로 켠다`);
  return simulator.udid;
}

function simctl(...args) {
  const result = spawnSync("xcrun", ["simctl", ...args], { stdio: "inherit" });
  if (result.status !== 0) fail(`simctl ${args[0]} 실패 (exit ${result.status})`);
}

// ---------- 앱 화면 (Web Inspector) ----------

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 세션 프록시 상태 파일 (gitignore 된 apps/mobile/build 아래). 명령마다 시각을 갱신해 쉬는 시간을 잰다. */
const PROXY_STATE = path.join(ROOT, "apps/mobile/build/sim-qa/proxy.json");
/** 이만큼 아무 명령도 없으면 세션 프록시가 스스로 내려간다. */
const PROXY_IDLE_MS = 15 * 60_000;

function readProxyState() {
  try {
    return JSON.parse(readFileSync(PROXY_STATE, "utf8"));
  } catch {
    return null;
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function stopProxy() {
  const state = readProxyState();
  if (state?.pid && isAlive(state.pid)) process.kill(state.pid);
  rmSync(PROXY_STATE, { force: true });
}

/** 그 시뮬레이터의 Web Inspector 소켓 (다른 세션 시뮬레이터 것은 고르지 않는다). */
function inspectorSocket(udid) {
  const socket = webInspectorSocketFor(
    udid,
    output("ps", ["-axo", "pid=,command="]),
    spawnSync("lsof", ["-aUc", "launchd_sim", "-Fpn"], { encoding: "utf8" }).stdout ?? ""
  );
  if (!socket) fail("이 시뮬레이터의 Web Inspector 소켓을 찾지 못했다 — 시뮬레이터를 다시 켠다");
  return socket;
}

/**
 * 세션 프록시 (`__keeper`, 백그라운드): 그 시뮬레이터의 Web Inspector 소켓에만 붙은 ios_webkit_debug_proxy 를
 * 띄워 둔다. 시뮬레이터의 webinspectord 는 launchd 가 연결이 올 때 띄우고 마지막 연결이 끊기면 바로 내려가는데,
 * launchd 는 내려간 지 10초 안에는 다시 띄우지 않는다 (ThrottleInterval) — 명령마다 프록시를 띄웠다 끄면 다음 명령이
 * 10초씩 기다린다. 그래서 프록시를 명령 사이에도 붙여 둔다. 처음 띄운 webinspectord 는 첫 연결에 답하지 않아 빈
 * 연결(primer)을 먼저 붙인다. 15분 동안 명령이 없거나, 시뮬레이터가 꺼져 소켓이 없어지면 스스로 내려간다.
 */
async function runKeeper(udid, socket) {
  const primer = connect(socket);
  primer.on("error", () => undefined);
  await delay(800);
  const [listPort, pagePort] = [await freePort(), await freePort()];
  const proxy = spawn(IWDP, ["-F", "-s", `unix:${socket}`, "-c", `null:${listPort},:${pagePort}`], {
    stdio: "ignore",
  });
  const shutdown = () => {
    proxy.kill();
    primer.destroy();
    if (readProxyState()?.pid === process.pid) rmSync(PROXY_STATE, { force: true });
    process.exit(0);
  };
  proxy.on("exit", shutdown);
  process.on("SIGTERM", shutdown);
  mkdirSync(path.dirname(PROXY_STATE), { recursive: true });
  writeFileSync(PROXY_STATE, JSON.stringify({ pid: process.pid, udid, socket, pagePort }));
  setInterval(() => {
    let idle = 0;
    try {
      idle = Date.now() - statSync(PROXY_STATE).mtimeMs;
    } catch {
      return shutdown();
    }
    if (idle > PROXY_IDLE_MS || !existsSync(socket)) shutdown();
  }, 10_000);
}

/** 세션 프록시 포트 — 없거나 다른 시뮬레이터·소켓 것이면 새로 띄운다. */
async function ensureProxy(udid) {
  if (!hasCommand(IWDP)) fail(`${IWDP} 가 없다 — brew install ios-webkit-debug-proxy`);
  const socket = inspectorSocket(udid);
  const state = readProxyState();
  if (state && isAlive(state.pid) && state.udid === udid && state.socket === socket) {
    const now = new Date();
    utimesSync(PROXY_STATE, now, now);
    return { port: state.pagePort, fresh: false };
  }
  stopProxy();
  const keeper = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), "__keeper", udid, socket],
    {
      detached: true,
      stdio: "ignore",
    }
  );
  keeper.unref();
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const started = readProxyState();
    if (started?.pid === keeper.pid) return { port: started.pagePort, fresh: true };
    await delay(100);
  }
  fail("Web Inspector 프록시를 띄우지 못했다");
}

/** 앱 WebView 페이지 (세션 프록시의 페이지 목록에서). */
async function openAppPage(udid) {
  const { port, fresh } = await ensureProxy(udid);
  const deadline = Date.now() + (fresh ? 15_000 : 5_000);
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json`, {
        signal: AbortSignal.timeout(2_000),
      });
      const page = pickAppPage(await response.json());
      if (page) return page;
    } catch {
      // 프록시가 아직 듣지 않는다
    }
    await delay(200);
  }
  // 프록시 연결이 답을 못 받은 채일 수 있다 — 다음 명령은 새로 붙는다.
  stopProxy();
  fail(
    "앱 WebView 를 찾지 못했다 — Seedbook Dev 가 앞에 떠 있는지 본다 (sim launch, sim screenshot)"
  );
}

/**
 * WebKit 인스펙터 연결. 요즘 WebKit 은 페이지에 붙으면 `Target.targetCreated` 로 대상을 알려 주고 명령을
 * `Target.sendMessageToTarget` 로 감싸야 한다. 그 알림이 없으면(옛 WebKit) 바로 보낸다.
 */
async function connectInspector(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error(`인스펙터에 붙지 못했다: ${url}`)), {
      once: true,
    });
  });
  let targetId = null;
  let nextId = 1;
  const pending = new Map();
  const handle = (message) => {
    if (message.method === "Target.targetCreated") {
      targetId = message.params.targetInfo.targetId;
      return;
    }
    if (message.method === "Target.dispatchMessageFromTarget") {
      handle(JSON.parse(message.params.message));
      return;
    }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message ?? JSON.stringify(message.error)));
      else resolve(message.result);
    }
  };
  ws.addEventListener("message", (event) => handle(JSON.parse(String(event.data))));
  await delay(400);
  let outerId = 1_000_000;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      // 앱이 백그라운드면 WebView JS 가 멈춰 답이 오지 않는다.
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(
          new Error("앱 WebView 가 10초 안에 답하지 않았다 — 앱이 앞에 떠 있는지 본다 (sim launch)")
        );
      }, 10_000);
      pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      const message = JSON.stringify({ id, method, params });
      ws.send(
        targetId
          ? JSON.stringify({
              id: outerId++,
              method: "Target.sendMessageToTarget",
              params: { targetId, message },
            })
          : message
      );
    });
  return { send, close: () => ws.close() };
}

function unwrap(response) {
  if (response.wasThrown || response.result?.subtype === "error") {
    throw new Error(String(response.result?.description ?? "JS 예외").replace(/^Error: /, ""));
  }
  return response.result;
}

/** 식을 돌려 값을 돌려준다 (Promise 면 기다린다). */
async function evaluate(inspector, expression) {
  let result = unwrap(
    await inspector.send("Runtime.evaluate", {
      expression,
      returnByValue: false,
      emulateUserGesture: true,
    })
  );
  if (result.subtype === "promise" || result.className === "Promise") {
    result = unwrap(
      await inspector.send("Runtime.awaitPromise", {
        promiseObjectId: result.objectId,
        returnByValue: true,
      })
    );
    return result.value;
  }
  if (result.objectId) {
    const byValue = unwrap(
      await inspector.send("Runtime.callFunctionOn", {
        objectId: result.objectId,
        functionDeclaration: "function () { return this; }",
        returnByValue: true,
      })
    );
    return byValue.value;
  }
  return result.value;
}

async function withApp(run) {
  const page = await openAppPage(sessionUdid());
  const inspector = await connectInspector(page.webSocketDebuggerUrl);
  try {
    return await run(inspector);
  } finally {
    inspector.close();
  }
}

function print(value) {
  if (value === undefined) return;
  console.log(typeof value === "string" ? value : JSON.stringify(value, null, 2));
}

// ---------- 네이티브 (AXe) ----------

function requireAxe() {
  if (!hasCommand("axe"))
    fail("AXe 가 없다 — brew install cameroncooke/axe/axe (설치는 사용자 허락 뒤)");
}

/** 에이전트 스냅샷의 누를 수 있는 요소·글자 줄 (알림 배너 같은 시스템 위 요소까지). */
function agentRows(udid) {
  const result = JSON.parse(
    output("axe", ["describe-ui", "--agent", "--view", "full", "--udid", udid])
  );
  const capture = result?.data?.capture;
  if (!capture) fail(`AXe 스냅샷을 읽지 못했다: ${JSON.stringify(result?.error ?? result)}`);
  return parseAgentRows([...(capture.targets ?? []), ...(capture.text ?? [])]);
}

/** `axe tap <선택자>` (선택자가 null 이면 홈 버튼). */
function axeTap(selector, udid, label = selector?.join(" ")) {
  const args = selector ? ["tap", ...selector, "--udid", udid] : ["button", "home", "--udid", udid];
  const result = spawnSync("axe", args, { encoding: "utf8" });
  if (result.status !== 0) fail(`누르지 못했다 (${label ?? "home"}): ${result.stderr.trim()}`);
  print(selector ? `눌렀다: ${label}` : "홈 화면으로 갔다");
}

function flagValue(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return null;
  const value = args[index + 1];
  args.splice(index, 2);
  return value ?? null;
}

// ---------- 명령 ----------

const USAGE = `usage: sim <명령>
  앱 화면: text [--all] | tap <대상> | type <대상> <글자> | wait <대상> [초] | eval <JS 식>
  시스템:  screenshot [파일] | open <주소|/앱 경로> | push [--kind k --title t --body b …|<payload.json>]
           privacy <grant|revoke|reset> <서비스> | appearance <light|dark> | launch | terminate | rotate
  네이티브: ui [--raw] | ui-tap <이름> [--type Button] [--wait 초] | ui-tap --id <식별자> | ui-type <글자> | home`;

async function main() {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case "__keeper":
      return runKeeper(args[0], args[1]);
    case "stop-proxy":
      return stopProxy();
    case "text":
      return withApp(async (app) =>
        print(await evaluate(app, screenTextExpression({ all: args.includes("--all") })))
      );
    case "tap":
      if (!args[0]) fail("tap <대상>");
      return withApp(async (app) => print(await evaluate(app, tapExpression(args[0]))));
    case "type":
      if (args.length < 2) fail("type <대상> <글자>");
      return withApp(async (app) => print(await evaluate(app, typeExpression(args[0], args[1]))));
    case "wait": {
      if (!args[0]) fail("wait <대상> [초]");
      const seconds = Number(args[1] ?? 15);
      return withApp(async (app) => {
        const deadline = Date.now() + seconds * 1000;
        while (Date.now() < deadline) {
          const found = await evaluate(app, findExpression(args[0]));
          if (found) return print(`보인다: ${found}`);
          await delay(300);
        }
        fail(`${seconds}초 안에 보이지 않았다: ${args[0]}`);
      });
    }
    case "eval":
      if (!args[0]) fail("eval <JS 식>");
      return withApp(async (app) => print(await evaluate(app, args.join(" "))));

    case "screenshot": {
      const udid = sessionUdid();
      let file = args[0];
      if (!file) {
        const dir = path.join(ROOT, "apps/mobile/build/sim-qa/screenshots");
        mkdirSync(dir, { recursive: true });
        file = path.join(dir, `sim-${new Date().toISOString().replace(/[:.]/g, "-")}.png`);
      }
      output("xcrun", ["simctl", "io", udid, "screenshot", path.resolve(file)], {
        stdio: "ignore",
      });
      return print(path.resolve(file));
    }
    case "open": {
      let url;
      try {
        url = openUrlArgument(args[0]);
      } catch (error) {
        fail(error.message);
      }
      const udid = sessionUdid();
      simctl("openurl", udid, url);
      if (!args[0].startsWith("/")) return;
      // 앱 스킴 주소는 iOS 가 "Open in “씨드북 Dev”?" 를 묻는다 — 앱 안 경로를 열 때는 그 Open 을 누른다.
      requireAxe();
      const deadline = Date.now() + 5000;
      do {
        const tap = ["tap", "--label", "Open", "--element-type", "Button", "--udid", udid];
        if (spawnSync("axe", tap, { stdio: "ignore" }).status === 0) return print(`열었다: ${url}`);
        await delay(300);
      } while (Date.now() < deadline);
      return print(`${url} 를 보냈다 (Open 확인 창은 보이지 않았다)`);
    }
    case "push": {
      const udid = sessionUdid();
      let file = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null;
      if (file && !existsSync(file)) fail(`payload 파일이 없다: ${file}`);
      if (!file) {
        const options = {};
        for (const key of ["kind", "title", "body", "portfolioId", "rebalancingId"]) {
          const value = flagValue(args, `--${key}`);
          if (value !== null) options[key] = value;
        }
        file = path.join(mkdtempSync(path.join(tmpdir(), "sim-push-")), "payload.json");
        writeFileSync(file, JSON.stringify(pushPayload(options)));
      }
      return simctl("push", udid, DEV_BUNDLE_ID, file);
    }
    case "privacy": {
      const [action, service] = args;
      if (!["grant", "revoke", "reset"].includes(action) || !PRIVACY_SERVICES.includes(service))
        fail(
          `privacy <grant|revoke|reset> <${PRIVACY_SERVICES.join("|")}> — 알림 권한은 simctl 로 못 준다: ` +
            "앱이 묻게 한 뒤 ui-tap Allow (다시 물으려면 앱을 지우고 다시 설치)"
        );
      return simctl("privacy", sessionUdid(), action, service, DEV_BUNDLE_ID);
    }
    case "appearance":
      if (!["light", "dark"].includes(args[0])) fail("appearance <light|dark>");
      return simctl("ui", sessionUdid(), "appearance", args[0]);
    case "launch":
      return simctl("launch", sessionUdid(), DEV_BUNDLE_ID);
    case "terminate": {
      const result = spawnSync("xcrun", ["simctl", "terminate", sessionUdid(), DEV_BUNDLE_ID], {
        encoding: "utf8",
      });
      if (result.status === 0) return print("종료했다");
      if (/found nothing to terminate/.test(result.stderr)) return print("실행 중이 아니다");
      return fail(`simctl terminate 실패: ${result.stderr.trim()}`);
    }
    case "rotate":
      return fail(
        "시뮬레이터 회전은 명령으로 못 한다 (simctl 에 없고 AXe rotate 는 실기기·iPhone Duo 만). 앱은 세로 전용이다 — " +
          "꼭 봐야 하면 dev:ios-sim:show 창의 Device > Rotate, 그것도 안 될 때만 computer-use (이유를 적는다)"
      );

    case "ui": {
      requireAxe();
      const udid = sessionUdid();
      if (args.includes("--raw"))
        return print(JSON.parse(output("axe", ["describe-ui", "--udid", udid])));
      return print(agentRows(udid).map(formatAgentRow).join("\n"));
    }
    case "ui-tap": {
      requireAxe();
      const id = flagValue(args, "--id");
      const type = flagValue(args, "--type");
      const wait = Number(flagValue(args, "--wait") ?? 5);
      const name = args[0];
      if (!name && !id) fail("ui-tap <이름> [--type Button] [--wait 초] | ui-tap --id <식별자>");
      const udid = sessionUdid();
      if (id) return axeTap(["--id", id], udid);
      // 1) 일반 트리의 이름 (권한 팝업·시트·탭 막대). 2) 없으면 에이전트 스냅샷에서 이름(포함)으로 찾아 식별자로
      // 누른다 — 알림 배너는 일반 트리에 이름이 없고, 에이전트 탭은 배너 안 요소가 덮었다며 거절한다.
      const byLabel = ["tap", "--label", name, "--udid", udid];
      if (type) byLabel.push("--element-type", type);
      const deadline = Date.now() + wait * 1000;
      do {
        if (spawnSync("axe", byLabel, { stdio: "ignore" }).status === 0)
          return print(`눌렀다: ${name}`);
        const target = pickAgentTarget(agentRows(udid), name);
        if (target) return axeTap(["--id", target.id], udid, formatAgentRow(target));
        await delay(500);
      } while (Date.now() < deadline);
      return fail(`"${name}" 를 찾지 못했다 — sim ui 로 이름을 본다`);
    }
    case "home":
      requireAxe();
      return axeTap(null, sessionUdid());
    case "ui-type": {
      requireAxe();
      if (!args[0]) fail("ui-type <글자>");
      const result = spawnSync("axe", ["type", args.join(" "), "--udid", sessionUdid()], {
        stdio: "inherit",
      });
      if (result.status !== 0) fail("입력하지 못했다");
      return;
    }
    default:
      fail(USAGE);
  }
}

try {
  await main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
