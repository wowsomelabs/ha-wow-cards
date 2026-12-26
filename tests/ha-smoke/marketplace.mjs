/*
 * Installs a release through the real Home Assistant Marketplace, in a throwaway container.
 *
 * The Marketplace needs a connected GitHub account to add a repository, so its GitHub endpoints
 * point to a small server in this script. That server offers release-assets/ as the latest
 * release. The install code itself is Home Assistant's own, untouched.
 *
 * Usage: npm run build && scripts/ops/pack-release.sh, then
 *   node tests/ha-smoke/marketplace.mjs 2026.11.3
 *   ASSETS=some/folder node tests/ha-smoke/marketplace.mjs stable
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";

const VERSION = process.argv[2] || "stable";
const ASSETS = process.env.ASSETS || "release-assets";
const REPO = "wowsomelabs/ha-wow-cards";
const TAG = "v99.0.0";
const NAME = `wow-marketplace-${VERSION}-${process.pid}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

if (!existsSync(ASSETS)) throw new Error(`${ASSETS} is missing: run scripts/ops/pack-release.sh first`);
const assets = readdirSync(ASSETS);
const modules = readdirSync("dist").filter((f) => /\.(js|png)$/.test(f));

function github() {
  const date = "2026-01-01T00:00:00Z";
  const release = {
    id: 1, tag_name: TAG, name: TAG, body: "", draft: false, prerelease: false, target_commitish: "main",
    created_at: date, published_at: date, html_url: `https://github.com/${REPO}/releases/tag/${TAG}`,
    assets: assets.map((name, i) => ({
      id: i + 1, name, size: statSync(path.join(ASSETS, name)).size, download_count: 0, state: "uploaded",
      content_type: "application/octet-stream", created_at: date, updated_at: date,
      browser_download_url: `https://github.com/${REPO}/releases/download/${TAG}/${name}`,
    })),
  };
  const blob = (file) => ({ path: file, mode: "100644", type: "blob", sha: "0".repeat(40), size: 1, url: "" });
  const tree = [blob("hacs.json"), blob("README.md"), { ...blob("dist"), mode: "040000", type: "tree" }, ...modules.map((f) => blob(`dist/${f}`))];
  const api = {
    "": {
      id: 1, name: "ha-wow-cards", full_name: REPO, description: "WOW Cards", default_branch: "main", fork: false, archived: false,
      private: false, has_issues: true, stargazers_count: 0, open_issues_count: 0, topics: [], pushed_at: date, updated_at: date,
      created_at: date, owner: { login: "wowsomelabs", id: 1 }, html_url: `https://github.com/${REPO}`,
    },
    "/releases": [release],
    [`/releases/tags/${TAG}`]: release,
    [`/git/trees/${TAG}`]: { sha: "0".repeat(40), url: "", tree, truncated: false },
    "/branches/main": { name: "main", commit: { sha: "0".repeat(40), url: "" } },
    "/contents/hacs.json": {
      name: "hacs.json", path: "hacs.json", type: "file", encoding: "base64", content: readFileSync("hacs.json").toString("base64"),
    },
  };
  const server = http.createServer((req, res) => {
    const url = req.url.split("?")[0];
    const file = url.split(`/${REPO}/releases/download/${TAG}/`)[1];
    const raw = url.split(`/raw/${REPO}/${TAG}/`)[1];
    const local = file ? assets.includes(file) && path.join(ASSETS, file)
      : raw && (raw === "hacs.json" || raw === "README.md" || modules.includes(raw.replace("dist/", ""))) && raw;
    const json = url.startsWith(`/api/repos/${REPO}`) && api[url.slice(`/api/repos/${REPO}`.length)];
    if (!local && !json) { res.writeHead(404, { "content-type": "application/json" }); res.end("{}"); return; }
    res.writeHead(200, { "content-type": json ? "application/json; charset=utf-8" : "application/octet-stream" });
    res.end(json ? JSON.stringify(json) : readFileSync(local));
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

function start(port) {
  const relay = `http://host.docker.internal:${port}`;
  // Fails here, and not with a confusing error later, if Home Assistant moves these settings
  const patch = `
import pathlib
def swap(name, *pairs):
    file = pathlib.Path("/usr/src/homeassistant/homeassistant/components/marketplace", name)
    text = file.read_text()
    for old, new in pairs:
        assert text.count(old) == 1, f"{name}: expected one {old}"
        text = text.replace(old, new)
    file.write_text(text)
swap("profiles.py", ('api="https://api.github.com"', 'api="${relay}/api"'),
     ('github="https://github.com"', 'github="${relay}"'),
     ('raw="https://raw.githubusercontent.com"', 'raw="${relay}/raw"'))
swap("base.py", ("token=config_entry.data.get(CONF_TOKEN)", 'token="test"'))`;
  docker("run", "-d", "--name", NAME, "-p", "127.0.0.1::8123", "--add-host", "host.docker.internal:host-gateway", "-e", `PATCH=${patch}`,
    "--entrypoint", "sh", `ghcr.io/home-assistant/home-assistant:${VERSION}`, "-c", 'python3 -c "$PATCH" && exec python3 -m homeassistant -c /config');
  return `http://${docker("port", NAME, "8123").trim().split("\n")[0]}`;
}

async function connect(base) {
  const client = base + "/";
  for (let i = 0; ; i++) {
    try { if ((await fetch(base + "/api/onboarding")).ok) break; } catch { /* still starting */ }
    if (i === 120) throw new Error("Home Assistant did not start within 2 minutes");
    await sleep(1000);
  }
  const user = await fetch(base + "/api/onboarding/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: client, name: "WOW", username: "wow", password: "wow-test-" + Date.now(), language: "en" }),
  });
  const { auth_code } = await user.json();
  const token = await fetch(base + "/auth/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code: auth_code, client_id: client }) });
  const { access_token } = await token.json();

  const sock = new WebSocket(base.replace(/^http/, "ws") + "/api/websocket");
  const pending = new Map();
  let id = 0;
  await new Promise((resolve, reject) => {
    sock.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "auth_required") sock.send(JSON.stringify({ type: "auth", access_token }));
      else if (m.type === "auth_ok") resolve();
      else if (m.type === "auth_invalid") reject(new Error("token rejected"));
      else if (m.type === "result") pending.get(m.id)?.(m);
    };
  });
  const send = (msg) => new Promise((resolve) => { pending.set(++id, resolve); sock.send(JSON.stringify({ id, ...msg })); });
  const call = async (msg) => {
    const r = await send(msg);
    if (!r.success) throw new Error(`${msg.type}: ${r.error.message}`);
    return r.result;
  };
  return { send, call, close: () => sock.close() };
}

const server = await github();
let failed = false;
try {
  const ha = await connect(start(server.address().port));
  for (let i = 0; ; i++) {
    const info = await ha.send({ type: "marketplace/info" });
    if (info.success && !info.result.startup) break;
    if (i === 60) throw new Error("The Marketplace did not start within a minute");
    await sleep(1000);
  }
  await ha.call({ type: "marketplace/warning/accept" });
  await ha.call({ type: "marketplace/repositories/add", repository: `https://github.com/${REPO}`, category: "plugin" });
  const repo = (await ha.call({ type: "marketplace/repositories/list", categories: ["plugin"] })).find((r) => r.full_name === REPO);
  await ha.call({ type: "marketplace/repository/install", repository: String(repo.id) });

  const installed = docker("exec", NAME, "ls", "/config/www/community/ha-wow-cards").split("\n");
  const missing = modules.filter((f) => !installed.includes(f));
  if (missing.length) throw new Error(`Installed without ${missing.join(", ")}`);
  const resources = await ha.call({ type: "lovelace/resources" });
  if (!resources.some((r) => r.url.includes("/ha-wow-cards/wow-cards.js"))) throw new Error("The dashboard resource was not added");
  ha.close();
  console.log(`✓ Home Assistant ${VERSION}: installed, ${modules.length} modules and the dashboard resource in place`);
} catch (err) {
  failed = true;
  console.error(`✗ Home Assistant ${VERSION}: ${err.message}`);
  try { console.error(execFileSync("sh", ["-c", `docker logs ${NAME} 2>&1 | grep -iE "error|warning|assert" | tail -20`], { encoding: "utf8" })); } catch { /* it never started */ }
} finally {
  try { docker("rm", "-f", NAME); } catch { /* it never started */ }
  server.close();
  server.closeAllConnections();
}
process.exit(failed ? 1 : 0);
