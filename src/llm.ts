// Optional LLM generation (Google Gemini, free tier) with a strict quality gate.
// If the key is missing, the call fails, or the output does not pass the gate,
// callers fall back to the deterministic template generator.
import type { CaptionPack, DayPlan, PackRequest } from "./generator.js";

const MODEL_DEFAULT = "gemini-3.5-flash-lite";
const BANNED = [/terenak/i, /nomor\s*(1|satu)/i, /paling\s+murah/i, /termurah/i, /terbaik/i, /dijamin/i, /\bpasti\b/i, /\bviral\b/i, /\bsehat\b/i, /tanpa\s+pengawet/i, /murah\s+banget/i];
// Words that imply a fact we only allow when the owner supplied it.
const NEEDS_INPUT: { re: RegExp; field: (r: PackRequest) => boolean }[] = [
  { re: /\bhalal\b/i, field: (r) => r.halal === true },
  { re: /\b(diskon|promo|gratis|bonus|bundle|paket hemat)\b/i, field: (r) => Boolean(r.promo) },
  { re: /\bpaket\b/i, field: (r) => Boolean(r.promo) || /paket/i.test((r.menuItems ?? []).join(" ")) },
  { re: /Rp\s?\d|\d+\s?(rb|ribu|k)\b/i, field: (r) => Boolean(r.priceNote || r.promo) },
  { re: /\b(buka|tutup)\b.*\d|\bjam\s+\d/i, field: (r) => Boolean(r.openingHours) },
];

function words(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));
}
function jaccard(a: Set<string>, b: Set<string>): number {
  let i = 0;
  for (const w of a) if (b.has(w)) i++;
  return i / (a.size + b.size - i || 1);
}

function prompt(req: PackRequest): string {
  const lines = [
    `Nama usaha: ${req.businessName}`,
    `Kategori: ${req.category}`,
    `Produk utama: ${req.mainProduct}`,
    req.city ? `Kota: ${req.city}` : "",
    `Gaya bahasa: ${req.tone ?? "ramah"}`,
    req.menuItems?.length ? `Menu: ${req.menuItems.slice(0, 5).join(", ")}` : "",
    req.signatureDish ? `Menu andalan: ${req.signatureDish}` : "",
    req.priceNote ? `Info harga (hanya ini yang boleh disebut): ${req.priceNote}` : "Harga: jangan sebut angka harga.",
    req.promo ? `Promo berjalan: ${req.promo}` : "",
    req.orderChannel ? `Cara pesan: ${req.orderChannel}` : "",
    req.openingHours ? `Jam buka: ${req.openingHours}` : "",
    req.halal === true ? "Pemilik menyatakan produk halal (boleh disebut 'halal')." : "Jangan klaim halal.",
  ].filter(Boolean);
  return `Kamu penulis caption Instagram untuk usaha kecil di Indonesia. Tulis paket 7 hari (hari 1 sampai 7) dalam Bahasa Indonesia yang natural, sesuai gaya bahasa.
Aturan: kalimat pertama harus menarik perhatian; satu ajakan bertindak (CTA) per caption; panjang caption 80 sampai 220 karakter; maksimal 3 emoji; 5 sampai 8 hashtag (campur nama kota, produk, dan umum); jangan mengarang fakta, harga, testimoni, atau klaim ("terenak", "nomor 1", "dijamin") yang tidak ada di data; tema tiap hari berbeda (sorotan menu, di balik dapur, cara pesan, promo atau paket, cerita resep dari data, akhir pekan, ajakan mencoba).
Data usaha:
${lines.join("\n")}
Contoh gaya (jangan disalin): usaha kopi, gaya santai: {"day":2,"theme":"Sorotan menu","caption":"Sore gini paling enak ngopi pelan-pelan. Es kopi susu gula aren Kopi Sore, manisnya pas, ampasnya nggak pahit. Mampir ya.","hashtags":["#KopiSore","#Surabaya","#KopiSusu","#NgopiSore","#KulinerSurabaya"],"bestTime":"16:00 WIB"}
Contoh gaya: ayam geprek, gaya semangat: {"day":1,"theme":"Sorotan menu","caption":"Yang suka pedas, ini giliran kamu! Ayam geprek garing dengan sambal bawang diulek dadakan. DM sekarang, siap diantar.","hashtags":["#AyamGeprek","#Malang","#PedasMantap","#KulinerMalang","#MakanSiang"],"bestTime":"11:30 WIB"}
Balas HANYA JSON array berisi 7 objek: {"day":1,"theme":"...","caption":"...","hashtags":["#..."],"bestTime":"HH:MM WIB"}.`;
}

export function validateDays(raw: unknown, req?: PackRequest): DayPlan[] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  const out: DayPlan[] = [];
  for (let i = 0; i < 7; i++) {
    const d = raw[i] as Record<string, unknown>;
    const caption = typeof d?.caption === "string" ? d.caption.trim() : "";
    const theme = typeof d?.theme === "string" ? d.theme.trim() : "";
    const tags = Array.isArray(d?.hashtags) ? (d.hashtags as unknown[]).filter((t): t is string => typeof t === "string") : [];
    const bestTime = typeof d?.bestTime === "string" ? d.bestTime : "18:00 WIB";
    if (caption.length < 60 || caption.length > 300 || !theme) return null;
    if (tags.length < 4 || tags.length > 10) return null;
    if (BANNED.some((re) => re.test(caption))) return null;
    if (req && NEEDS_INPUT.some((n) => n.re.test(caption) && !n.field(req))) return null;
    if (!/^\d{1,2}[:.]\d{2}/.test(bestTime)) return null;
    out.push({
      day: i + 1,
      theme,
      caption,
      hashtags: tags.map((t) => (t.startsWith("#") ? t : `#${t.replace(/\s+/g, "")}`)),
      bestTime,
    });
  }
  for (let i = 0; i < out.length; i++)
    for (let j = i + 1; j < out.length; j++)
      if (jaccard(words(out[i].caption), words(out[j].caption)) > 0.6) return null;
  return out;
}

type Env = Record<string, string | undefined>;

async function callModel(env: Env, text: string): Promise<string> {
  if (env.NVIDIA_API_KEY) {
    // NVIDIA API Catalog (OpenAI-compatible). Check NVIDIA's terms before production use.
    const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.NVIDIA_API_KEY}` },
      body: JSON.stringify({
        model: env.NVIDIA_MODEL ?? "google/gemma-3-12b-it",
        messages: [{ role: "user", content: text }],
        temperature: 0.8,
        max_tokens: 2500,
      }),
    });
    if (!res.ok) throw new Error(`nvidia ${res.status}`);
    const d = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return (d.choices?.[0]?.message?.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, "");
  }
  if (env.GEMINI_API_KEY) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL ?? MODEL_DEFAULT}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
        }),
      },
    );
    if (!res.ok) throw new Error(`gemini ${res.status}`);
    const d = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return d.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  }
  throw new Error("no llm key");
}

export async function generateDaysWithLLM(req: PackRequest, env: Env): Promise<DayPlan[] | null> {
  if (!env.NVIDIA_API_KEY && !env.GEMINI_API_KEY) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const days = validateDays(JSON.parse(await callModel(env, prompt(req))), req);
      if (days) return days;
    } catch {
      /* retry once, then fall back */
    }
  }
  return null;
}

export async function generatePackSmart(
  req: PackRequest,
  env: Env,
  template: (r: PackRequest) => CaptionPack,
): Promise<CaptionPack> {
  const base = template(req); // also validates required fields
  const days = await generateDaysWithLLM(req, env);
  if (days) return { ...base, days, engine: "llm" };
  return { ...base, engine: "template" };
}
