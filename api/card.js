// Busca o card social oficial do repositório no GitHub.
module.exports = async (req, res) => {
  const repo = String(req.query.repo || "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.includes("..")) return res.status(400).end();
  const r = await fetch(`https://opengraph.githubassets.com/1/${repo}`);
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !type.startsWith("image/")) return res.status(404).end();
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "s-maxage=3600");
  res.send(Buffer.from(await r.arrayBuffer()));
};
