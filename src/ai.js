// Client compatible OpenAI (OpenAI, Google AI Studio, Groq, OpenRouter…) — configuré uniquement via .env
const SYSTEM =
  "Tu es un expert en marketing de formation. Tu rédiges des descriptions courtes et percutantes pour des pages de cours en ligne. Réponds uniquement en français. Maximum 4 phrases.";

const userPrompt = (c) =>
  `Génère une description marketing pour ce cours :\nTitre : ${c.title}\nDurée : ${c.duration_hours} heures\nFormateur spécialisé en : ${c.specialty}`;

function config() {
  const key = process.env.OPENAI_API_KEY;
  if (!key || key.endsWith("..."))
    throw new Error("clé API absente ou invalide (OPENAI_API_KEY).");
  const base = (
    process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"
  ).replace(/\/+$/, "");
  return {
    key,
    url: `${base}/chat/completions`,
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
  };
}

async function call(course, stream) {
  const { key, url, model } = config();
  let r;
  try {
    r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        stream,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userPrompt(course) },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    throw new Error(`erreur réseau (${e.message}).`);
  }
  if (!r.ok) {
    const reason =
      r.status === 401 || r.status === 403
        ? "clé invalide"
        : r.status === 429
          ? "quota dépassé"
          : `HTTP ${r.status}`;
    throw new Error(`${reason}.`);
  }
  return r;
}

async function generate(course) {
  const r = await call(course, false);
  const json = await r.json();
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("réponse vide.");
  return text;
}

async function stream(course, onChunk) {
  const r = await call(course, true);
  const dec = new TextDecoder();
  let buf = "",
    full = "";
  for await (const part of r.body) {
    buf += dec.decode(part, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop();
    for (const line of lines) {
      const l = line.trim();
      if (!l.startsWith("data:")) continue;
      const d = l.slice(5).trim();
      if (d === "[DONE]") continue;
      try {
        const t = JSON.parse(d).choices?.[0]?.delta?.content;
        if (t) {
          full += t;
          onChunk(t);
        }
      } catch {
        /* ligne incomplète ignorée */
      }
    }
  }
  if (!full.trim()) throw new Error("réponse vide.");
  return full.trim();
}

module.exports = { generate, stream };
