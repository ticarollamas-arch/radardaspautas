// Roteiro com Nemotron (NVIDIA). Variáveis na Vercel: NVIDIA_API_KEY e PANEL_PASSWORD (obrigatórias).
// Opcionais: NVIDIA_MODEL (padrão nvidia/nemotron-3-ultra-550b-a55b).
const MODEL = process.env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
const WARN = "Usa só no seu ambiente ou com permissão";
const FIELDS = ["title", "sub", "term", "say", "screen"];

const norm = s => String(s || "").toLowerCase().replace(/[.,!?:;"“”]/g, "").replace(/\s+/g, " ").trim();
const cleanCmd = l => String(l || "").trim().replace(/^\$\s+/, "").replace(/\s+#.*$/, "").trim();
const text = (v, max) => String(v == null ? "" : v).trim().slice(0, max);

function validate(out, allowedCmds, full) {
  if (!out || !Array.isArray(out.parts) || out.parts.length !== 6) return "o Nemotron não devolveu 6 partes";
  const allowed = new Set(allowedCmds.map(cleanCmd).filter(Boolean));
  for (let i = 0; i < 6; i++) {
    const p = out.parts[i] || {};
    for (const k of FIELDS) if (!text(p[k], 2000)) return `parte ${i + 1} sem ${k}`;
    if (text(p.screen, 200).length > 55) return `parte ${i + 1} com frase da tela longa demais`;
    if (!norm(p.say).includes(norm(p.screen))) return `parte ${i + 1} com frase da tela fora da narração`;
    const all = FIELDS.map(k => p[k]).join(" ").replace(/https?:\S+/g, "");
    if (/\brepo\b/i.test(all)) return `parte ${i + 1} usou a palavra repo`;
    if (i === 3 || i === 4) {
      for (const line of String(p.term).split("\n").map(cleanCmd).filter(Boolean)) {
        if (allowed.size && !allowed.has(line)) return `parte ${i + 1} com comando que não foi enviado: ${line}`;
      }
    }
  }
  if (!norm(out.parts[4].say).includes(norm(WARN))) return "parte 5 sem o aviso de uso autorizado";
  const caption = text(out.caption, 4000);
  if (!caption) return "sem legenda";
  if (full && !caption.includes("github.com/" + full)) return "legenda sem o link do repositório";
  if (!/permiss/i.test(caption)) return "legenda sem o aviso de uso autorizado";
  if (!caption.includes("#")) return "legenda sem hashtags";
  return "";
}

module.exports = async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") return fail(405, "Use POST.");
  const { NVIDIA_API_KEY: key, PANEL_PASSWORD: pass } = process.env;
  if (!key || !pass) return fail(500, "Falta NVIDIA_API_KEY ou PANEL_PASSWORD na Vercel.");
  if (req.headers["x-panel-password"] !== pass) return fail(401, "Senha do painel incorreta.");

  const b = req.body || {};
  const data = {
    full: text(b.full, 200),
    desc: text(b.desc, 500),
    stars: text(b.stars, 30),
    license: text(b.license, 60),
    what: text(b.what, 300),
    diff: text(b.diff, 300),
    req: text(b.req, 300),
    handle: text(b.handle, 80) || "@anacarolinelamas",
    cmds: Array.isArray(b.cmds) ? b.cmds.map(c => text(c, 500)).filter(Boolean).slice(0, 40)
      : text(b.cmds, 8000).split("\n").map(s => s.trim()).filter(Boolean).slice(0, 40),
    readme: text(b.readme, 12000),
  };
  if (!data.full || !data.what || !data.diff || !data.req) {
    return fail(400, "Preencha o repositório, o que faz, o diferencial e os requisitos.");
  }

  const system = [
    "Você monta roteiros curtos em português brasileiro para vídeos verticais sobre ferramentas de segurança do GitHub.",
    "Responda SOMENTE com JSON válido, sem markdown, neste formato exato:",
    '{"parts":[{"title":"","sub":"","term":"","say":"","screen":""} x6],"caption":""}',
    "Estrutura das 6 partes: 1 gancho com nome da ferramenta e o que ela faz; 2 repositório, estrelas e licença; 3 diferencial; 4 instalação e requisitos; 5 comandos básicos e aviso; 6 salva e segue, link do repositório na descrição.",
    "REGRAS DURAS:",
    "- Use somente os dados enviados. Nunca invente comando, número de estrelas, função, resultado ou requisito.",
    "- Nos campos term das partes 4 e 5, copie somente comandos da lista cmds enviada, um por linha, sem alterar. Se não houver comando adequado, deixe uma linha curta com o nome do repositório ou dos requisitos, sem inventar comando.",
    "- Estrelas: use exatamente o número enviado ou arredonde para baixo em milhar (ex.: 2324 vira mais de 2 mil estrelas). Se stars estiver vazio, não cite número.",
    "- Fale e escreva repositório, nunca repo.",
    `- A narração da parte 5 deve conter exatamente: ${WARN}.`,
    "- Cada screen tem no máximo 55 caracteres e deve estar contida, palavra por palavra, dentro do say da mesma parte.",
    "- Cada say é curto: 1 ou 2 frases, linguagem simples, sem exagero.",
    "- title curto em caixa alta; sub curto; term é o texto da caixa de terminal.",
    `- caption em português com link https://github.com/${data.full}, comandos usados das partes 4 e 5 copiados da lista, aviso ${WARN} e hashtags de cibersegurança.`,
  ].join("\n");

  let r;
  try {
    r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 2200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: "Dados reais lidos na tela:\n" + JSON.stringify(data) },
        ],
      }),
    });
  } catch (e) {
    return fail(502, "Não consegui chamar a API da NVIDIA.");
  }
  const payload = await r.json().catch(() => ({}));
  if (!r.ok) {
    return fail(502, r.status === 429 ? "Limite da API da NVIDIA atingido." : `NVIDIA falhou (${r.status}).`);
  }
  const content = payload.choices?.[0]?.message?.content || "";
  let out;
  try {
    out = JSON.parse(String(content).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch (e) {
    return fail(502, "O Nemotron não devolveu JSON válido. Tente de novo; o roteiro manual foi mantido.");
  }
  const problem = validate(out, data.cmds, data.full);
  if (problem) return fail(502, "Roteiro recusado na conferência: " + problem + ". O roteiro manual foi mantido.");

  res.status(200).json({
    parts: out.parts.map(p => Object.fromEntries(FIELDS.map(k => [k, text(p[k], 2000)]))),
    caption: text(out.caption, 4000),
  });
};

module.exports._validate = validate;
