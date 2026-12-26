// Proxy do GitHub: evita o limite baixo da API sem login no navegador.
// Rotas permitidas (allowlist): só as que a ferramenta usa.
// GITHUB_TOKEN é opcional no ambiente da Vercel e nunca vai para o navegador.
const cache = new Map(); // chave -> {at, status, type, link, body}
const TTL = 5 * 60 * 1000;
const NAME = /^[\w.-]+$/;

function allowed(raw) {
  let u;
  try { u = new URL("https://api.github.com/" + raw.replace(/^\/+/, "")); } catch { return null; }
  const p = u.pathname.replace(/^\/+/, "");
  const seg = p.split("/");
  const q = u.searchParams;
  if (p === "search/repositories") {
    const query = q.get("q") || "";
    if (!/topic:(llm|red-team|ai-agent)\b/.test(query)) return null;
    const out = new URLSearchParams({ sort: "stars", order: "desc", per_page: "10", q: query });
    return "search/repositories?" + out;
  }
  if (p === "search/issues") {
    const query = q.get("q") || "";
    if (!/^repo:[\w.-]+\/[\w.-]+\+type:issue\+state:open$/.test(query.replace(/ /g, "+"))) return null;
    return "search/issues?per_page=1&q=" + encodeURIComponent(query);
  }
  if (seg[0] === "repos" && NAME.test(seg[1] || "") && NAME.test(seg[2] || "") && !seg[1].includes("..") && !seg[2].includes("..")) {
    if (seg.length === 3) return p;
    if (seg.length === 4 && seg[3] === "readme") return p;
    if (seg.length === 4 && seg[3] === "contributors") return p + "?per_page=1";
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Método não permitido." });
  const path = allowed(String(req.query.path || ""));
  if (!path) return res.status(400).json({ error: "Consulta não permitida neste proxy." });
  const raw = req.query.accept === "raw";
  const key = path + "|" + (raw ? "raw" : "json");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) {
    res.setHeader("Content-Type", hit.type);
    if (hit.link) res.setHeader("Link", hit.link);
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.setHeader("X-Cache", "HIT");
    return res.status(hit.status).send(hit.body);
  }
  const headers = {
    Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
    "User-Agent": "RadarDePautas-CyberHuntLab",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  let r;
  try {
    r = await fetch("https://api.github.com/" + path, { headers });
  } catch {
    return res.status(502).json({ error: "Não consegui falar com o GitHub agora. Tente de novo em instantes." });
  }
  const body = await r.text();
  const remaining = r.headers.get("x-ratelimit-remaining");
  if ((r.status === 403 || r.status === 429) && (remaining === "0" || r.headers.get("retry-after"))) {
    const reset = Number(r.headers.get("x-ratelimit-reset")) * 1000;
    const hora = reset ? new Date(reset).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "";
    return res.status(429).json({
      error: "O GitHub limitou as consultas por enquanto" + (hora ? "; libera de novo por volta das " + hora : "") +
        ". Com um GITHUB_TOKEN na Vercel esse limite fica bem maior.",
      reset: reset || null,
    });
  }
  if (!r.ok) {
    return res.status(r.status === 404 ? 404 : 502).json({
      error: r.status === 404 ? "Repositório não encontrado no GitHub." : "O GitHub respondeu " + r.status + ". Tente de novo em instantes.",
    });
  }
  const type = r.headers.get("content-type") || "application/json";
  const link = r.headers.get("link") || "";
  cache.set(key, { at: Date.now(), status: 200, type, link, body });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  res.setHeader("Content-Type", type);
  if (link) res.setHeader("Link", link);
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.setHeader("X-Cache", "MISS");
  return res.status(200).send(body);
};
module.exports.allowed = allowed;
