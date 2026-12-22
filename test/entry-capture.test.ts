import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const tool = "scripts/ops/tuti-entry-capture";
const { restrictPage } = createRequire(import.meta.url)("../scripts/ops/tuti-entry-capture.cjs");
const context = () => ({ newCDPSession: async () => ({ on() {}, send() {} }) });

test("개발 앱의 Next HMR만 연결하고 초기 렌더링 메시지를 그대로 전달한다", async () => {
  let handle!: (socket: object) => void;
  await restrictPage({
    routeWebSocket(_: string, callback: typeof handle) { handle = callback; },
    context,
  });
  for (const [url, allowed] of [
    ["ws://localhost:3000/_next/webpack-hmr?id=sample", true],
    ["ws://localhost:3000/_next/hmr?id=sample", true],
    ["ws://localhost:3000/_next/webpack-hmr/other", false],
    ["ws://localhost:5050/_next/webpack-hmr", false],
    ["ws://example.org:3000/_next/hmr", false],
    ["ws://user@localhost:3000/_next/hmr", false],
  ] as const) {
    const payload = Buffer.from([0, 1, 2]);
    let closed = false, connected = false, forwarded;
    handle({
      url: () => url,
      close() { closed = true; },
      connectToServer() {
        connected = true;
        return { onMessage(fn: (data: Buffer) => void) { fn(payload); } };
      },
      send(data: Buffer) { forwarded = data; },
    });
    assert.equal(closed, !allowed);
    assert.equal(connected, allowed);
    assert.equal(forwarded, allowed ? payload : undefined);
  }
});

test("캡처 전용 명령은 추가 인자를 거부하고 개발 앱 네트워크와 지정된 출력만 사용한다", () => {
  for (const value of ["", "http://localhost:5050", "--privileged"]) {
    assert.equal(spawnSync("sh", [tool, value]).status, 2);
  }
  const script = readFileSync(tool, "utf8");
  assert.match(script, /--pull=never --network=container:tuti-dev/);
  assert.match(script, /--cap-drop ALL --security-opt no-new-privileges --read-only/);
  assert.equal(script.match(/--mount/g)?.length, 1);
  assert.doesNotMatch(script, /docker\.sock|--privileged|network=host/);
  assert.match(readFileSync("scripts/ops/install-entry-capture", "utf8"), /NOPASSWD: \/usr\/local\/sbin\/tuti-entry-capture ""/);
});

test("엔트리와 같은 출처의 GET만 허용하고 리다이렉트를 따라가지 않는다", async () => {
  let handle!: (event: object) => Promise<void>;
  const actions: string[] = [];
  await restrictPage({
    routeWebSocket() {},
    context: () => ({ newCDPSession: async () => ({
      on(name: string, callback: typeof handle) {
        assert.equal(name, "Fetch.requestPaused");
        handle = callback;
      },
      async send(name: string, options: { patterns: { requestStage: string }[] }) {
        if (name === "Fetch.enable") {
          assert.deepEqual(options.patterns.map(p => p.requestStage), ["Request", "Response"]);
        } else actions.push(name);
      },
    }) }),
  });
  for (const [url, method, nav, status, expected] of [
    ["http://localhost:3000/entry", "GET", true, 200, "ok"],
    ["http://localhost:3000/_next/app.js", "GET", false, 200, "ok"],
    ["http://localhost:3000/entry", "GET", true, 302, "abort"],
    ["http://localhost:3000/other", "GET", true, 200, "abort"],
    ["http://localhost:3000/entry", "POST", false, 200, "abort"],
    ["http://localhost:5050/entry", "GET", false, 200, "abort"],
    ["https://example.org/", "GET", false, 200, "abort"],
  ] as const) {
    actions.length = 0;
    await handle({
      requestId: "test", request: { url, method },
      resourceType: nav ? "Document" : "Script", responseStatusCode: status,
    });
    assert.deepEqual(actions, [expected === "ok" ? "Fetch.continueRequest" : "Fetch.failRequest"]);
  }
});
