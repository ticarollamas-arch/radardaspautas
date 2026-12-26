// Voz fixa. Variáveis na Vercel: GEMINI_API_KEY e PANEL_PASSWORD (obrigatórias).
const MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.1-flash-tts-preview";
const VOICE = process.env.TTS_VOICE || "Kore";

module.exports = async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") return fail(405, "Use POST.");
  const { GEMINI_API_KEY: key, PANEL_PASSWORD: pass } = process.env;
  if (!key || !pass) return fail(500, "Falta GEMINI_API_KEY ou PANEL_PASSWORD na Vercel.");
  if (req.headers["x-panel-password"] !== pass) return fail(401, "Senha do painel incorreta.");
  const text = String((req.body && req.body.text) || "").trim();
  if (!text || text.length > 600) return fail(400, "Texto vazio ou longo demais.");

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Narre em português brasileiro, tom animado e claro: ${text}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
      },
    }),
  });
  const data = await r.json().catch(() => ({}));
  const part = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!r.ok || !part) {
    return fail(502, r.status === 429 ? "Limite gratuito do Gemini atingido." : `Gemini falhou (${r.status}).`);
  }
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("x-sample-rate", /rate=(\d+)/.exec(part.mimeType || "")?.[1] || "24000");
  res.send(Buffer.from(part.data, "base64")); // PCM 16 bits, mono
};
