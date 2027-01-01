/**
 * Under construction switch (Pages Function middleware, runs before every request).
 *
 *   ON:  KV namespace bound as SITE_FLAGS, key "under_construction" = "on"
 *   OFF: that key = "off" (or missing)
 *   Fallback when no KV binding: env var UNDER_CONSTRUCTION = "on" (needs a redeploy to change).
 *
 * Flipping the KV key takes effect within about a minute, with no code change or redeploy.
 * While ON, page requests get a 503 "under construction" page, except the paths in KEEP_OPEN.
 * Files (JS, CSS, images, robots.txt), /api/*, /aura/* and /excel-addin/* always pass through.
 * Branch preview hosts (*.myengineeringproject.pages.dev) always show the real site.
 */

type Env = {
  SITE_FLAGS?: { get(key: string): Promise<string | null> };
  UNDER_CONSTRUCTION?: string;
};
type Ctx = { request: Request; env: Env; next: () => Promise<Response> };

const KEEP_OPEN = new Set(["/privacy-policy", "/terms-of-service", "/support", "/guide"]);
const PASS_PREFIXES = ["/api/", "/aura/", "/assets/", "/images/", "/excel-addin/"];
const CACHE_MS = 30_000;
let cached: { on: boolean; at: number } | null = null;

async function isOn(env: Env): Promise<boolean> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.on;
  let on = false;
  try {
    const v = env.SITE_FLAGS ? await env.SITE_FLAGS.get("under_construction") : env.UNDER_CONSTRUCTION ?? null;
    on = (v ?? "").trim().toLowerCase() === "on";
  } catch {
    on = false; // never take the site down because the flag couldn't be read
  }
  cached = { on, at: Date.now() };
  return on;
}

function pagePath(pathname: string): string | null {
  let p = pathname.replace(/\/+$/, "") || "/";
  if (PASS_PREFIXES.some((x) => (p + "/").startsWith(x))) return null;
  p = p.replace(/\/index\.html$/, "") || "/";
  p = p.replace(/\.html$/, "");
  if (/\.[a-z0-9]{1,6}$/i.test(p)) return null; // a file (js, css, png, txt, xml, ...)
  return p;
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Under construction | My Engineering Project LLC</title>
<link rel="icon" href="/favicon.png">
<style>
  :root{--blue:#0f4d92;--gold:#d97706;--ink:#0f172a;--muted:#475569;--bg:#f8fafc}
  @media (prefers-color-scheme:dark){:root{--blue:#5b9be6;--gold:#f59e0b;--ink:#e2e8f0;--muted:#94a3b8;--bg:#0b1220}}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);color:var(--ink);
       font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}
  main{max-width:560px;text-align:center}
  img{width:96px;height:96px;object-fit:contain}
  h1{font-size:2rem;margin:20px 0 8px;color:var(--blue)}
  .bar{width:64px;height:4px;background:var(--gold);border-radius:2px;margin:16px auto}
  p{color:var(--muted);line-height:1.6;margin:8px 0}
  a{color:var(--blue)}
  footer{margin-top:32px;font-size:.85rem;color:var(--muted)}
</style></head>
<body><main>
  <img src="/images/mep-llc-logo.png" alt="My Engineering Project LLC logo">
  <h1>We're building something new</h1>
  <div class="bar"></div>
  <p>The My Engineering Project LLC website is under construction and will be back soon.</p>
  <p>Questions? Email <a href="mailto:dev@myengineeringproject.com">dev@myengineeringproject.com</a>.</p>
  <footer><a href="/privacy-policy">Privacy Policy</a> &middot; <a href="/terms-of-service">Terms of Service</a> &middot; <a href="/support">Support</a><br>
  &copy; My Engineering Project LLC</footer>
</main></body></html>`;

export const onRequest = async ({ request, env, next }: Ctx): Promise<Response> => {
  const url = new URL(request.url);
  if (url.hostname.endsWith(".myengineeringproject.pages.dev")) return next();
  if (request.method !== "GET" && request.method !== "HEAD") return next();
  const p = pagePath(url.pathname);
  if (p === null || KEEP_OPEN.has(p)) return next();
  if (!(await isOn(env))) return next();
  return new Response(request.method === "HEAD" ? null : PAGE, {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "retry-after": "86400", "cache-control": "no-store" },
  });
};
