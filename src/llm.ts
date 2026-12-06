// Optional LLM generation (Google Gemini, free tier) with a strict quality gate.
// If the key is missing, the call fails, or the output does not pass the gate,
// callers fall back to the deterministic template generator.
import type { CaptionPack, DayPlan, PackRequest } from "./generator.js";

const MODEL_DEFAULT = "gemini-3.5-flash-lite";
const BANNED = [/terenak/i, /nomor\s*(1|satu)/i, /paling\s+murah/i, /termurah/i, /terbaik/i, /dijamin/i, /\bpasti\b/i, /\bviral\b/i, /\bsehat\b/i, /tanpa\s+pengawet/i, /murah\s+banget/i, /pilihan\s+berkualitas/i, /berkualitas/i, /\bsegar\b/i, /bahan\s+pilihan/i, /cabai\s+pilihan/i, /resep\s+rahasia/i, /favorit\s+pelanggan/i, /\bpaling\b/i, /energi/i, /leleh/i, /memanjakan/i, /kehangatan/i, /istirahat/i, /orang (terdekat|tersayang)/i, /hari libur/i, /santap (siang|malam|pagi)/i, /makan (malam|pagi)/i, /sarapan/i, /brunch/i, /tanpa ribet/i, /pilihan pas/i, /lengkap tanpa/i, /kemudahan/i, /keelokan/i, /keindahan/i, /sempurna/i, /\bpas\b/i, /eksklusif/i, /keluarga/i, /\bsekarang\b/i, /praktis/i, /nagih/i, /keringetan/i, /pesan sekarang/i, /waktu yang pas/i, /\bpas banget\b/i, /bikin\s+\w+/i, /\bselalu\b/i, /setiap hari/i, /dinantikan/i, /wajib coba/i, /menggugah/i, /traktir/i, /teman kantor/i, /makan siang/i, /jam istirahat/i, /\bfoodie\b/i, /umkmnaikkelas/i, /kedai/i, /teliti/i, /\bsetia\b/i, /porsi\w*\s+(pas|cukup|besar)/i, /keaslian/i, /\bkhas\b/i, /disiapkan/i, /\bdi balik dapur\b/i, /mari mampir/i, /untuk keluarga/i, /pelanggan\s+setia/i, /\bantre\b/i, /\badmin\b/i, /\bdi bio\b/i, /kontak (kami|di)/i, /berawal dari/i, /dapur kecil/i, /langsung di dapur/i, /diracik/i, /dirangkai/i, /konsisten/i, /sekarang juga/i, /\bsegera\b/i, /hari ini juga/i, /amankan/i, /mengamankan/i, /istimewa/i, /kelezatan/i, /sensasi/i, /🛵/, /khusus .* ini/i, /setiap hari kami/i, /jangan (lewatkan|tunggu)/i, /terkasih/i, /berkumpul/i, /bersama orang/i, /[\u{1F46A}\u{1F468}\u{1F469}\u{1F467}\u{1F466}]/u, /ketahanan/i, /buktikan/i, /tantang/i, /komitmen/i, /sesuai (dengan )?(harapan|selera|kebutuhan)/i, /menyajikan produk/i];
const FOOD_PROPS = ["panas", "hangat", "fresh", "dadakan", "diulek", "homemade", "resep", "racikan", "khas", "pulen", "renyah", "gurih", "empuk", "juicy", "lembut", "crispy", "kenyal", "wangi", "harum", "gembul"];
// Words that imply a fact we only allow when the owner supplied it.
const inBrief = (r: PackRequest, re: RegExp) => re.test(JSON.stringify(r));
const NEEDS_INPUT: { re: RegExp; field: (r: PackRequest) => boolean }[] = [
  { re: /\b(kehabisan|stok terbatas|terbatas|buruan|segera amankan|jangan sampai)\b/i, field: (r) => inBrief(r, /terbatas/i) },
  { re: /\b(whatsapp|wa|gofood|grabfood|shopeefood|aplikasi|link di bio|website|telepon)\b/i, field: (r) => Boolean(r.orderChannel) && /whatsapp|wa|gofood|grabfood|shopee|aplikasi|bio|web|telepon/i.test(r.orderChannel ?? "") },
  { re: /\b(kedai|outlet|cabang|toko|restoran|cafe)\b/i, field: (r) => inBrief(r, /kedai|outlet|cabang|toko|restoran|cafe/i) },
  { re: /\b(diantar|antar|delivery|ongkir|pengiriman)\b/i, field: (r) => inBrief(r, /antar|delivery|ongkir|kirim|gofood|grabfood|shopeefood/i) },
  { re: /\bhalal\b/i, field: (r) => r.halal === true },
  { re: /\b(diskon|promo|gratis|bonus|bundle|paket hemat)\b/i, field: (r) => Boolean(r.promo) },
  { re: /\bpaket\b/i, field: (r) => Boolean(r.promo) || /paket/i.test((r.menuItems ?? []).join(" ")) },
  { re: /Rp\s?\d|\d+\s?(rb|ribu|k)\b/i, field: (r) => Boolean(r.priceNote || r.promo) },
  { re: /\b(buka|tutup)\b.*\d|\bjam\s+\d/i, field: (r) => Boolean(r.openingHours) },
];

function words(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));
}
function firstSentenceSim(a: string, b: string): boolean {
  const f = (t: string) => t.split(/[.!?]/)[0].toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
  const x = f(a), y = f(b);
  return x.length > 8 && (x === y || jaccard(words(x), words(y)) > 0.5);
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
Aturan: kalimat pertama harus menarik perhatian; satu ajakan bertindak (CTA) per caption; panjang caption 80 sampai 220 karakter; maksimal 3 emoji; 5 sampai 8 hashtag (hanya: nama usaha, nama usaha+kota, kota, "kuliner"+kota, produk utama, nama menu persis; tanpa kata umum tunggal); jangan mengarang fakta, harga, testimoni, atau klaim ("terenak", "nomor 1", "dijamin") yang tidak ada di data; tema "promo atau paket" HANYA jika brief berisi promo, selain itu pakai tema lain; jika brief tidak menulis "Cara pesan", jangan menyebut DM, Instagram, WhatsApp atau kanal apa pun, cukup ajak "hubungi kami"; hanya satu ajakan per caption; hashtag hanya dari nama usaha, kota, produk, dan menu; jangan menyebut kanal pesan selain yang ada di brief (jangan tulis "bio", "admin", "kontak"); jangan menulis cerita asal usaha, proses dapur, atau kata mendesak (segera, sekarang juga, amankan); JANGAN pakai kata: paling, segar, berkualitas, terbaik, energi, bahan pilihan; jangan menyebut rasa atau tekstur (pulen, renyah, gurih, lembut, crispy) yang tidak tertulis di data; kalimat pembuka tiap hari harus berbeda; tema tiap hari berbeda (sorotan menu, di balik dapur, cara pesan, promo atau paket, tentang kami, akhir pekan, ajakan mencoba).
Data usaha:
${lines.join("\n")}
Contoh gaya (jangan disalin): usaha kopi, gaya santai: {"day":2,"theme":"Sorotan menu","caption":"Es kopi susu gula aren dari Kopi Sore. Menu hari ini tersedia lewat pesan ke kami.","hashtags":["#KopiSore","#Surabaya","#EsKopiSusu","#GulaAren","#KulinerSurabaya"],"bestTime":"16:00 WIB"}
Contoh gaya: ayam geprek, gaya semangat: {"day":1,"theme":"Sorotan menu","caption":"Yang suka pedas, ini giliran kamu! Ayam geprek dari Geprek Bang Ali, level pedas sesuai pilihanmu. Hubungi kami untuk memesan.","hashtags":["#GeprekBangAli","#Malang","#AyamGeprek","#KulinerMalang","#LevelPedas"],"bestTime":"11:30 WIB"}
Balas HANYA JSON array berisi 7 objek: {"day":1,"theme":"...","caption":"...","hashtags":["#..."],"bestTime":"HH:MM WIB"}.`;
}

export function checkDay(d: unknown, i: number, req?: PackRequest): { day?: DayPlan; why?: string } {
  const x = d as Record<string, unknown>;
  const caption = typeof x?.caption === "string" ? x.caption.trim() : "";
  const theme = typeof x?.theme === "string" ? x.theme.trim() : "";
  const tags = Array.isArray(x?.hashtags) ? (x.hashtags as unknown[]).filter((t): t is string => typeof t === "string") : [];
  const bestTime = typeof x?.bestTime === "string" ? x.bestTime : "18:00 WIB";
  if (caption.length < 60 || caption.length > 300 || !theme) return { why: "length/theme" };
  if (tags.length < 5 || tags.length > 8) return { why: "hashtags" };
  const ban = BANNED.find((re) => re.test(caption + " " + tags.join(" ")));
  if (ban) return { why: "banned " + ban };
  if (req) {
    const brief = JSON.stringify(req).toLowerCase();
    const prop = FOOD_PROPS.find((w) => new RegExp(`\\b${w}\\b`, "i").test(caption) && !brief.includes(w));
    if (prop) return { why: "food property not in brief: " + prop };
    if (/di balik dapur/i.test(theme)) return { why: "kitchen theme not in brief" };
    if (/segar|enak|favorit|hits|juara|nampol|suasana|cafe|khas/i.test(tags.join(" ") + " " + caption)) return { why: "claim word in tags/caption" };
    if (/antar|delivery|ongkir/i.test(tags.join(" ")) && !/antar|delivery|ongkir|kirim|gofood|grabfood|shopeefood/i.test(brief)) return { why: "hashtag delivery not in brief" };
    if (/promo|paket|diskon|gratis/i.test(theme + caption) && !req.promo) return { why: "promo not in brief" };
    const k = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cityK = k(req.city ?? "");
    const allowed = new Set<string>([k(req.businessName), cityK, cityK ? "kuliner" + cityK : "", cityK && !k(req.businessName).includes(cityK) ? k(req.businessName) + cityK : "", k(req.mainProduct), ...req.mainProduct.split(/\s+dan\s+|,/).map(k), ...(req.menuItems ?? []).map(k), k(req.signatureDish ?? ""), /^(makanan|minuman)$/i.test(req.category) ? "" : k(req.category)].filter(Boolean));
    const badTag = tags.find((t) => !allowed.has(k(t)));
    if (badTag) return { why: "hashtag not from brief: " + badTag };
    const briefTxt = JSON.stringify(req).toLowerCase();
    const meal = /sarapan|santap siang|makan siang|makan malam|santap malam|brunch/i.exec(caption);
    if (meal && !briefTxt.includes(meal[0].toLowerCase())) return { why: "mealtime use-case not in brief: " + meal[0] };
    const bn = req.businessName.toLowerCase();
    const cl = caption.toLowerCase();
    if (!cl.includes(bn) && cl.includes(bn.replace(/\s+/g, ""))) return { why: "business name misspelled" };
    const elegan = (req.tone ?? "ramah") === "elegan";
    if (elegan ? /\bkamu\b|\bkalian\b/i.test(caption) : /\banda\b/i.test(caption)) return { why: "pronoun does not match tone" };
    if (/(^|\s)(pemesanan|pesan|hubungi|silakan)\s*[^\w]*$/i.test(caption.replace(/[^\w\s]/g, "").trim())) return { why: "caption looks truncated" };
    const chn = (req.orderChannel ?? "").toLowerCase();
    if (/\b(dm|instagram|ig)\b/i.test(caption) && !/dm|instagram|ig/.test(chn)) return { why: "DM/Instagram channel not in brief" };
    if ((caption.match(/\b(dm|whatsapp|wa|gofood|grabfood|shopeefood)\b/gi) ?? []).length > 1) return { why: "duplicate channel mention" };
    if (!/cara pesan/i.test(theme)) {
      const ctaSent = caption.split(/[.!?]+/).filter((t) => /\b(pesan|order|hubungi|dm|chat|tanya|mampir|singgah|datang|dipesan|yuk)\b/i.test(t)).length;
      if (ctaSent > 1) return { why: "more than one CTA" };
    }
    const need = NEEDS_INPUT.find((n) => n.re.test(caption) && !n.field(req));
    if (need) return { why: "unsupported claim " + need.re };
  }
  if (!/^\d{1,2}[:.]\d{2}/.test(bestTime)) return { why: "time" };
  return {
    day: {
      day: i + 1,
      theme,
      caption,
      hashtags: tags.map((t) => (t.startsWith("#") ? t : `#${t.replace(/\s+/g, "")}`)),
      bestTime,
    },
  };
}

// Whole-pack check, kept for tests: all 7 days valid and no two days too similar.
export function validateDays(raw: unknown, req?: PackRequest): DayPlan[] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  const out: DayPlan[] = [];
  for (let i = 0; i < 7; i++) {
    const r = checkDay(raw[i], i, req);
    if (!r.day) return null;
    out.push(r.day);
  }
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) if (jaccard(words(out[i].caption), words(out[j].caption)) > 0.4 || firstSentenceSim(out[i].caption, out[j].caption)) return null;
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

function dayPrompt(req: PackRequest, days: number[]): string {
  return prompt(req).replace("paket 7 hari (hari 1 sampai 7)", `hari nomor ${days.join(", ")} saja`).replace("array berisi 7 objek", `array berisi ${days.length} objek (day diisi ${days.join(", ")})`);
}

function parseArr(t: string): unknown[] {
  const v = JSON.parse(t);
  return Array.isArray(v) ? v : [];
}

// Returns 7 slots: an accepted LLM day, or null where the model could not produce a valid one.
export async function generateDaysWithLLM(req: PackRequest, env: Env, log?: (m: string) => void): Promise<(DayPlan | null)[] | null> {
  if (!env.NVIDIA_API_KEY && !env.GEMINI_API_KEY) return null;
  const slots: (DayPlan | null)[] = Array(7).fill(null);
  let todo = [0, 1, 2, 3, 4, 5, 6];
  for (let attempt = 0; attempt < 3 && todo.length; attempt++) {
    try {
      const raw = parseArr(await callModel(env, attempt === 0 ? prompt(req) : dayPrompt(req, todo.map((i) => i + 1))));
      todo.forEach((slot, k) => {
        const r = checkDay(raw[k], slot, req);
        if (!r.day) return log?.(`day ${slot + 1}: ${r.why}`);
        const dup = slots.some((o) => !!o && (jaccard(words(o.caption), words(r.day!.caption)) > 0.4 || firstSentenceSim(o.caption, r.day!.caption)));
        if (dup) return log?.(`day ${slot + 1}: too similar`);
        slots[slot] = r.day;
      });
    } catch (e) {
      log?.("call failed: " + (e as Error).message);
    }
    todo = slots.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
  }
  return slots.some(Boolean) ? slots : null;
}

export async function generatePackSmart(
  req: PackRequest,
  env: Env,
  template: (r: PackRequest) => CaptionPack,
  log?: (m: string) => void,
): Promise<CaptionPack> {
  const base = template(req); // also validates required fields
  const slots = await generateDaysWithLLM(req, env, log);
  if (!slots) return { ...base, engine: "template", llmDays: 0 };
  const llmCount = slots.filter(Boolean).length;
  const days = slots.map((d, i) => d ?? base.days[i]);
  // Honest engine label: "llm" only when every day came from the model.
  return { ...base, days, engine: llmCount === 7 ? "llm" : "mixed", llmDays: llmCount };
}
