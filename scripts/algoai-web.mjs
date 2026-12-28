#!/usr/bin/env node
// Serves this fork's web build in front of an existing T3 Code server, proxying its routes.
// HTTPS with --tls-cert/--tls-key, read again when the files change; --redirect-http redirects plain HTTP on the same port;
// --listen can be repeated; --public-host sends pages opened by another address to that name;
// --downloads serves a folder at /downloads/, over HTTP too (phones fetch the CA cert there).
import * as NodeFS from "node:fs";
import * as NodeHttp from "node:http";
import * as NodeHttps from "node:https";
import * as NodeNet from "node:net";
import * as NodePath from "node:path";
import * as NodeUtil from "node:util";

const { values } = NodeUtil.parseArgs({
  options: {
    listen: { type: "string", multiple: true, default: ["100.100.0.12:443"] },
    backend: { type: "string", default: "100.100.0.12:3773" },
    dist: { type: "string", default: NodePath.join(import.meta.dirname, "../apps/web/dist") },
    "tls-cert": { type: "string" },
    "tls-key": { type: "string" },
    "redirect-http": { type: "boolean", default: false },
    downloads: { type: "string" },
    "public-host": { type: "string" },
  },
});

const splitHostPort = (value) => {
  const index = value.lastIndexOf(":");
  return { host: value.slice(0, index), port: Number(value.slice(index + 1)) };
};
const listens = values.listen.map(splitHostPort);
const backend = splitHostPort(values.backend);
const distRoot = NodePath.resolve(values.dist);
const downloadsRoot = values.downloads === undefined ? null : NodePath.resolve(values.downloads);

// Same lists as packages/shared/src/devProxy.ts, which Vite uses for single-origin dev.
const PROXIED_PREFIXES = ["/api", "/oauth", "/.well-known", "/ws", "/mcp"];
const ORIGIN_PRESERVING_PREFIXES = new Set(["/oauth", "/.well-known", "/mcp", "/ws"]);

const proxiedPrefix = (pathname) =>
  PROXIED_PREFIXES.find((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

// Cookies span ports, so :3773 and this front would share a browser session: the server's
// cookies get the prefix here, and only prefixed ones reach it, without the prefix.
const COOKIE_PREFIX = "algoai_";

const toBackendCookies = (header) =>
  (header ?? "")
    .split(";")
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(COOKIE_PREFIX))
    .map((cookie) => cookie.slice(COOKIE_PREFIX.length))
    .join("; ");

const toBrowserSetCookies = (setCookies, encrypted) =>
  setCookies.map((cookie) => {
    const renamed = `${COOKIE_PREFIX}${cookie.trimStart()}`;
    return encrypted && !/;\s*secure\s*(;|$)/i.test(renamed) ? `${renamed}; Secure` : renamed;
  });

// Before the prefix, this front left Secure t3_session* cookies, which HTTP :3773 cannot
// overwrite, so its pairing timed out. Expire them once per browser, then leave :3773's alone.
const LEGACY_CLEARED = `${COOKIE_PREFIX}legacy_cookies_cleared`;
const legacyCookieClears = (req) => {
  const names = (req.headers.cookie ?? "").split(";").map((cookie) => cookie.trim().split("=")[0]);
  if (!req.socket.encrypted || names.includes(LEGACY_CLEARED)) return [];
  return [
    ...names
      .filter((name) => name.startsWith("t3_session"))
      .map((name) => `${name}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`),
    `${LEGACY_CLEARED}=1; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax`,
  ];
};

// The server rebuilds request URLs (DPoP proofs, OAuth, pairing) from Host and X-Forwarded-Proto,
// so a TLS request must say so, and a DPoP-signed one (the mobile app) keeps its Host: otherwise
// the proof, signed for https://<this front>, fails as an invalid credential.
const backendHeaders = (req, prefix) => {
  const { cookie: _browserCookies, ...requestHeaders } = req.headers;
  const cookie = toBackendCookies(req.headers.cookie);
  const headers = {
    ...requestHeaders,
    ...(cookie === "" ? {} : { cookie }),
    "x-forwarded-proto": req.socket.encrypted ? "https" : "http",
  };
  return ORIGIN_PRESERVING_PREFIXES.has(prefix) || req.headers.dpop !== undefined
    ? headers
    : { ...headers, host: `${backend.host}:${backend.port}` };
};

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
  ".apk": "application/vnd.android.package-archive",
  ".crt": "application/x-x509-ca-cert",
};

const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// /downloads/ lists the folder, a link such as `latest` in place of the file it points at; a file is sent as an attachment, never the SPA shell.
function serveDownload(req, res, pathname) {
  const name = decodeURIComponent(pathname.slice("/downloads/".length));
  if (name === "") {
    const files = NodeFS.existsSync(downloadsRoot)
      ? NodeFS.readdirSync(downloadsRoot)
          .filter((file) => !file.startsWith("."))
          .sort()
      : [];
    const target = (file) =>
      NodePath.basename(NodeFS.realpathSync(NodePath.join(downloadsRoot, file)));
    const linked = new Map(
      files.filter((file) => target(file) !== file).map((file) => [target(file), file]),
    );
    const items = files
      .filter((file) => !linked.has(file))
      .map((file) => {
        const version = /-(\d+(?:\.\d+)+-\d+)\.apk$/.exec(target(file))?.[1];
        const note = version === undefined ? "" : ` (${version})`;
        return `<li><a href="${encodeURIComponent(file)}">${escapeHtml(file)}</a>${escapeHtml(note)}</li>`;
      })
      .join("");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" });
    return res.end(
      `<!doctype html><meta name="viewport" content="width=device-width"><title>AlgoAI for SysOps/DevOps downloads</title><h1>AlgoAI for SysOps/DevOps downloads</h1><ul>${items}</ul>`,
    );
  }
  const filePath = NodePath.join(downloadsRoot, name);
  if (
    name.includes("/") ||
    !filePath.startsWith(downloadsRoot + NodePath.sep) ||
    !NodeFS.existsSync(filePath) ||
    !NodeFS.statSync(filePath).isFile()
  ) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return res.end("Not found\n");
  }
  res.writeHead(200, {
    "content-type": CONTENT_TYPES[NodePath.extname(filePath)] ?? "application/octet-stream",
    "content-length": NodeFS.statSync(filePath).size,
    "content-disposition": `attachment; filename="${NodePath.basename(NodeFS.realpathSync(filePath))}"`,
    "cache-control": "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  NodeFS.createReadStream(filePath).pipe(res);
}

const isDownload = (pathname) =>
  downloadsRoot !== null && (pathname === "/downloads" || pathname.startsWith("/downloads/"));

// The host's zone, read each time: Node keeps the one it started with. The clients show times in it.
function hostTimeZone() {
  try {
    const [, zone] = NodeFS.realpathSync("/etc/localtime").split("/zoneinfo/");
    return /^[\w+/-]+$/.test(zone ?? "") ? zone : "UTC";
  } catch {
    return "UTC";
  }
}

function servePage(req, res) {
  const page = NodeFS.readFileSync(NodePath.join(distRoot, "index.html"), "utf8").replace(
    "<head>",
    `<head><meta name="algoai-time-zone" content="${hostTimeZone()}" />`,
  );
  res.writeHead(200, { "content-type": CONTENT_TYPES[".html"], "cache-control": "no-cache" });
  res.end(req.method === "HEAD" ? undefined : page);
}

function serveStatic(req, res, pathname) {
  const filePath = NodePath.join(distRoot, decodeURIComponent(pathname));
  if (
    !filePath.startsWith(distRoot + NodePath.sep) ||
    !NodeFS.existsSync(filePath) ||
    NodeFS.statSync(filePath).isDirectory()
  ) {
    // Client-side routes all render the SPA shell.
    return servePage(req, res);
  }
  if (filePath === NodePath.join(distRoot, "index.html")) return servePage(req, res);
  const isHashedAsset = pathname.startsWith("/assets/");
  res.writeHead(200, {
    "content-type": CONTENT_TYPES[NodePath.extname(filePath)] ?? "application/octet-stream",
    "cache-control": isHashedAsset ? "public, max-age=31536000, immutable" : "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  NodeFS.createReadStream(filePath).pipe(res);
}

if ((values["tls-cert"] === undefined) !== (values["tls-key"] === undefined)) {
  throw new Error("--tls-cert and --tls-key must be given together.");
}
const readTls = () => ({
  cert: NodeFS.readFileSync(values["tls-cert"]),
  key: NodeFS.readFileSync(values["tls-key"]),
});
const tls = values["tls-cert"] === undefined ? null : readTls();

// Only page navigations move: apps and pages already open on the old address keep working.
// Temporary (302), so taking the option away takes effect at once.
const publicHost = values["public-host"];
const opensPageElsewhere = (req) =>
  publicHost !== undefined &&
  req.socket.encrypted &&
  req.method === "GET" &&
  req.headers["sec-fetch-mode"] === "navigate" &&
  req.headers["sec-fetch-dest"] === "document" &&
  req.headers.host !== publicHost;

function handleRequest(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");
  if (isDownload(pathname)) {
    if (pathname === "/downloads") {
      res.writeHead(308, { location: "/downloads/" });
      return res.end();
    }
    return serveDownload(req, res, pathname);
  }
  if (pathname === "/algoai/time-zone") {
    res.writeHead(200, { "content-type": CONTENT_TYPES[".txt"], "cache-control": "no-store" });
    return res.end(hostTimeZone());
  }
  const prefix = proxiedPrefix(pathname);
  if (!prefix) {
    if (opensPageElsewhere(req)) {
      res.writeHead(302, {
        location: `https://${publicHost}${req.url}`,
        "cache-control": "no-store",
      });
      return res.end();
    }
    return serveStatic(req, res, pathname);
  }

  const upstream = NodeHttp.request(
    {
      host: backend.host,
      port: backend.port,
      method: req.method,
      path: req.url,
      headers: backendHeaders(req, prefix),
    },
    (upstreamRes) => {
      const headers = { ...upstreamRes.headers };
      const setCookies = [
        ...toBrowserSetCookies(headers["set-cookie"] ?? [], req.socket.encrypted),
        ...legacyCookieClears(req),
      ];
      if (setCookies.length > 0) headers["set-cookie"] = setCookies;
      res.writeHead(upstreamRes.statusCode ?? 502, headers);
      upstreamRes.pipe(res);
    },
  );
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502);
    res.end();
  });
  req.pipe(upstream);
}

function handleUpgrade(req, socket, head) {
  const { pathname } = new URL(req.url, "http://localhost");
  const prefix = proxiedPrefix(pathname);
  if (!prefix) return socket.destroy();

  const upstream = NodeNet.connect(backend.port, backend.host, () => {
    const headers = backendHeaders(req, prefix);
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (const [name, value] of Object.entries(headers)) {
      for (const item of Array.isArray(value) ? value : [value]) lines.push(`${name}: ${item}`);
    }
    upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
    if (head.length > 0) upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
}

const httpsServer =
  tls === null ? null : NodeHttps.createServer(tls, handleRequest).on("upgrade", handleUpgrade);
// A renewed certificate serves new connections without a restart, which would drop the open ones.
// A pair that does not load, such as one half written, leaves the current one in use.
if (httpsServer !== null) {
  const reloadTls = () => {
    try {
      httpsServer.setSecureContext(readTls());
      console.log("AlgoAI web loaded the changed certificate");
    } catch (error) {
      console.error(`AlgoAI web keeps its certificate, the changed one fails: ${error.message}`);
    }
  };
  for (const file of [values["tls-cert"], values["tls-key"]]) {
    NodeFS.watchFile(file, { interval: 10_000 }, reloadTls);
  }
}
// Browsers keep settings per origin, so plain HTTP only points at the HTTPS one.
const httpServer =
  httpsServer === null
    ? NodeHttp.createServer(handleRequest).on("upgrade", handleUpgrade)
    : NodeHttp.createServer((req, res) => {
        if (isDownload(new URL(req.url, "http://localhost").pathname))
          return handleRequest(req, res);
        const host = req.headers.host ?? `${listens[0].host}:${listens[0].port}`;
        res.writeHead(308, { location: `https://${host}${req.url}` });
        res.end();
      }).on("upgrade", (_req, socket) => socket.destroy());

// Every TLS connection opens with a handshake record (0x16), so one port can take both.
function acceptHttpAndHttps(socket) {
  socket.once("data", (chunk) => {
    socket.pause();
    socket.unshift(chunk);
    (chunk[0] === 0x16 ? httpsServer : httpServer).emit("connection", socket);
    process.nextTick(() => socket.resume());
  });
  socket.on("error", () => socket.destroy());
}

const accept =
  httpsServer !== null && values["redirect-http"]
    ? acceptHttpAndHttps
    : (socket) => (httpsServer ?? httpServer).emit("connection", socket);

// The first address must work; another that cannot be opened (443 without the host's permission)
// is only reported, so the front stays up on the first.
listens.forEach(({ host, port }, index) => {
  NodeNet.createServer(accept)
    .on("error", (error) => {
      console.error(`AlgoAI web cannot listen on ${host}:${port}: ${error.message}`);
      if (index === 0) process.exit(1);
    })
    .listen(port, host, () => {
      console.log(
        `AlgoAI web on ${httpsServer === null ? "http" : "https"}://${host}:${port}${accept === acceptHttpAndHttps ? " (http redirected)" : ""} -> T3 server ${backend.host}:${backend.port}`,
      );
    });
});
