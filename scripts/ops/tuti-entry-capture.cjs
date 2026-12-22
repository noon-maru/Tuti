// Executed via stdin in browser-qa. localhost is the dev container, not the NAS.
const url = "http://localhost:3000/entry";
const origin = new URL(url).origin;
const selector = "[data-welcome-screen]";
const hmrPaths = new Set(["/_next/webpack-hmr", "/_next/hmr"]);

async function restrictPage(page, stats = { hmrConnections: 0, hmrMessages: 0, blockedRequests: 0 }) {
  // Next dev also delivers the initial React debug stream over this socket.
  await page.routeWebSocket("**/*", socket => {
    const target = new URL(socket.url());
    if (target.origin !== "ws://localhost:3000" || !hmrPaths.has(target.pathname) ||
        target.username || target.password) return socket.close();
    const server = socket.connectToServer();
    stats.hmrConnections++;
    server.onMessage(message => {
      stats.hmrMessages++;
      socket.send(message);
    });
  });
  // A synthetic route.fulfill document loses its loopback address space in
  // Chromium. Keep the browser's native response and intercept redirects before
  // Chromium follows them, without disabling Local Network Access checks.
  const session = await page.context().newCDPSession(page);
  session.on("Fetch.requestPaused", event => {
    const { requestId, request, resourceType, responseStatusCode } = event;
    const target = new URL(request.url);
    const blocked = target.origin !== origin || request.method !== "GET" ||
      (resourceType === "Document" && target.href !== url) ||
      (responseStatusCode >= 300 && responseStatusCode < 400);
    if (blocked) stats.blockedRequests++;
    const action = blocked
      ? session.send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" })
      : session.send("Fetch.continueRequest", { requestId });
    // Outstanding resource requests may be cancelled during page.close().
    return action.catch(() => {});
  });
  await session.send("Fetch.enable", { patterns: [
    { urlPattern: "*", requestStage: "Request" },
    { urlPattern: "*", requestStage: "Response" },
  ] });
}

async function main() {
  /* eslint-disable @typescript-eslint/no-require-imports -- CommonJS modules exist only in the pinned browser-qa image. */
  const { capture } = require("/opt/browser-qa/capture.cjs");
  const { chromium } = require("/opt/browser-qa/node_modules/playwright-core");
  /* eslint-enable @typescript-eslint/no-require-imports */
  let stats;
  const ok = await capture({
    chromium: {
      async launch(options) {
        const browser = await chromium.launch(options);
        return {
          close: () => browser.close(),
          async newPage(settings) {
            const page = await browser.newPage({ ...settings, serviceWorkers: "block" });
            stats = { hmrConnections: 0, hmrMessages: 0, blockedRequests: 0 };
            await restrictPage(page, stats);
            const screenshot = page.screenshot.bind(page);
            page.screenshot = async options => {
              await page.locator(`${selector} img:not([src*='tuti-wordmark'])`).first()
                .evaluate(async image => {
                  await image.decode();
                  await document.fonts.ready;
                }, undefined, { timeout: options.timeout });
              return screenshot(options);
            };
            return page;
          },
        };
      },
    },
    executablePath: process.env.IMPECCABLE_BROWSER,
    url, viewports: "320x568,390x844,1440x900",
    log: {
      info: console.info,
      error(message) {
        console.error(message);
        if (stats) console.error(JSON.stringify(stats));
      },
    },
    selector,
    output: "/captures", timeout: 45000,
  });
  if (!ok) process.exitCode = 1;
}

if (require.main === module || process.argv[1] === "-") {
  main().catch(() => { console.error("Entry capture failed"); process.exitCode = 1; });
}
module.exports = { restrictPage };
