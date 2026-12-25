import express from "express";
import cors from "cors";
import helmet from "helmet";
import dns from "node:dns/promises";
import net from "node:net";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const defaultPort = Number(process.env.PORT || 4000);
const timeoutMs = 12000;

function isPrivateIPv4(ip) {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
    (p[0] === 169 && p[1] === 254) ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) || p[0] >= 224;
}
function isPrivateIPv6(ip) {
  const s = ip.toLowerCase();
  return s === "::1" || s === "::" || s.startsWith("fc") ||
    s.startsWith("fd") || s.startsWith("fe8") || s.startsWith("fe9") ||
    s.startsWith("fea") || s.startsWith("feb") || s.startsWith("::ffff:127.") ||
    s.startsWith("::ffff:10.") || s.startsWith("::ffff:192.168.");
}
async function validatePublicUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error("Enter a valid URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS URLs are supported.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("Local network targets are blocked.");
  const ipType = net.isIP(host);
  if (ipType === 4 && isPrivateIPv4(host)) throw new Error("Private or reserved IP targets are blocked.");
  if (ipType === 6 && isPrivateIPv6(host)) throw new Error("Private or reserved IP targets are blocked.");
  if (!ipType) {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some(r => r.family === 4 ? isPrivateIPv4(r.address) : isPrivateIPv6(r.address))) {
      throw new Error("Host resolves to a private or reserved address, so it is blocked.");
    }
  }
  return url;
}
async function safeFetch(raw, options = {}) {
  const url = await validatePublicUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal, redirect: "manual" });
  } finally { clearTimeout(timer); }
}
const urlSchema = z.object({ url: z.string().min(8).max(2048) });

export function createApp({ clientOrigin, allowDesktopOrigin = false } = {}) {
  const app = express();
  app.use(helmet());
  const allowedOrigin = clientOrigin || process.env.CLIENT_ORIGIN || "http://localhost:5173";
  if (allowDesktopOrigin) {
    app.use(cors({
      origin(origin, callback) {
        if (!origin || origin === "null" || origin.startsWith("file://") || origin === allowedOrigin) {
          return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
      }
    }));
  } else {
    app.use(cors({ origin: allowedOrigin }));
  }
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true, service: "Sanju Testers API", version: "1.0.0" }));

app.post("/api/tests/website", async (req, res) => {
  const parsed = urlSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A valid URL is required." });
  const started = performance.now();
  try {
    const response = await safeFetch(parsed.data.url, { method: "GET", headers: { "User-Agent": "SanjuTesters/1.0 (authorized testing)" } });
    const body = await response.text();
    const elapsed = Math.round(performance.now() - started);
    const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim() || "Not found";
    res.json({
      target: parsed.data.url, status: response.status, statusText: response.statusText,
      ok: response.ok, responseTimeMs: elapsed, contentType: response.headers.get("content-type") || "unknown",
      pageSizeBytes: Buffer.byteLength(body), title,
      checkedAt: new Date().toISOString()
    });
  } catch (e) { res.status(400).json({ error: e.name === "AbortError" ? "Request timed out." : e.message || "Website test failed." }); }
});

app.post("/api/tests/seo", async (req, res) => {
  const parsed = urlSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A valid URL is required." });
  try {
    const response = await safeFetch(parsed.data.url);
    const html = await response.text();
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim() || "";
    const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i)?.[1] ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i)?.[1] || "";
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    const canonical = /<link[^>]+rel=["']canonical["']/i.test(html);
    const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
    const images = [...html.matchAll(/<img\b([^>]*)>/gi)];
    const imagesWithAlt = images.filter(m => /\balt\s*=\s*["'][^"']*["']/i.test(m[1])).length;
    const checks = [
      { id:"title", label:"Page title", pass:title.length >= 10 && title.length <= 60, detail:title ? `${title.length} characters` : "Missing title" },
      { id:"description", label:"Meta description", pass:description.length >= 50 && description.length <= 160, detail:description ? `${description.length} characters` : "Missing description" },
      { id:"h1", label:"Main heading", pass:h1Count === 1, detail:`${h1Count} H1 elements found` },
      { id:"canonical", label:"Canonical URL", pass:canonical, detail:canonical ? "Canonical link found" : "No canonical link found" },
      { id:"viewport", label:"Mobile viewport", pass:viewport, detail:viewport ? "Viewport meta tag found" : "Viewport meta tag missing" },
      { id:"alt", label:"Image alt attributes", pass:images.length === 0 || imagesWithAlt === images.length, detail:`${imagesWithAlt} of ${images.length} images have alt attributes` }
    ];
    res.json({ target:parsed.data.url, status:response.status, score:Math.round(checks.filter(c=>c.pass).length/checks.length*100), checks });
  } catch (e) { res.status(400).json({ error:e.message || "SEO audit failed." }); }
});

app.post("/api/tests/links", async (req, res) => {
  const parsed = urlSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A valid URL is required." });
  try {
    const base = await validatePublicUrl(parsed.data.url);
    const response = await safeFetch(base.href);
    const html = await response.text();
    const found = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi)]
      .map(m => m[1]).filter(h => !/^(mailto:|tel:|javascript:|data:)/i.test(h));
    const unique = [...new Set(found.map(h => { try { return new URL(h, base).href; } catch { return null; } }).filter(Boolean))]
      .filter(h => new URL(h).origin === base.origin).slice(0, 15);
    const results = await Promise.all(unique.map(async link => {
      try {
        const r = await safeFetch(link, { method: "HEAD" });
        return { url: link, status: r.status, ok: r.status < 400 };
      } catch (e) { return { url: link, status: null, ok: false, error: e.message }; }
    }));
    res.json({ target: base.href, totalFound: found.length, checked: results.length, results, note: "Checks up to 15 same-origin links only." });
  } catch (e) { res.status(400).json({ error: e.message || "Link check failed." }); }
});

app.post("/api/tests/api", async (req, res) => {
  const schema = z.object({
    url: z.string().min(8).max(2048),
    method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
    headers: z.record(z.string()).optional(),
    body: z.string().max(50000).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid API test input." });
  const started = performance.now();
  try {
    const headers = { ...(parsed.data.headers || {}) };
    let body;
    if (["POST", "PUT", "PATCH"].includes(parsed.data.method) && parsed.data.body) {
      body = parsed.data.body;
      if (!headers["Content-Type"]) headers["Content-Type"] = "application/json";
    }
    const response = await safeFetch(parsed.data.url, { method: parsed.data.method, headers, body });
    const textBody = await response.text();
    res.json({
      target: parsed.data.url, method: parsed.data.method, status: response.status,
      statusText: response.statusText, ok: response.ok,
      responseTimeMs: Math.round(performance.now() - started),
      contentType: response.headers.get("content-type") || "unknown",
      response: textBody.slice(0, 20000), truncated: textBody.length > 20000
    });
  } catch (e) { res.status(400).json({ error: e.name === "AbortError" ? "Request timed out." : e.message || "API request failed." }); }
});

  return app;
}

export function startServer({ port = defaultPort, host, clientOrigin, allowDesktopOrigin = false } = {}) {
  const app = createApp({ clientOrigin, allowDesktopOrigin });
  return new Promise((resolve, reject) => {
    const server = host ? app.listen(port, host) : app.listen(port);
    server.once("error", reject);
    server.once("listening", () => {
      const address = server.address();
      const actualPort = typeof address === "object" && address ? address.port : port;
      const displayHost = host || "localhost";
      resolve({ server, port: actualPort, url: `http://${displayHost}:${actualPort}` });
    });
  });
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  startServer().then(({ url }) => console.log(`Sanju Testers API running at ${url}`));
}
