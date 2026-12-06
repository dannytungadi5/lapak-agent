// Caption pack generator: the product Lapak Agent sells.
// Deterministic per business, so a re-order for the same business stays consistent
// unless the inputs change. Bahasa Indonesia output, written for UMKM Instagram.

export type Tone = "ramah" | "semangat" | "santai" | "elegan";

export interface PackRequest {
  businessName: string; // e.g. "Dapoer Mpok Ati"
  category: string; // e.g. "makanan" | "minuman" | "fashion" | "jasa" | "kerajinan" | lainnya
  mainProduct: string; // e.g. "ayam geprek" or "tote bag kanvas"
  city?: string; // e.g. "Surabaya"
  tone?: Tone;
  promo?: string; // optional running promo, e.g. "gratis ongkir radius 3 km"
  priceNote?: string; // optional price info, e.g. "mulai Rp15.000"
  menuItems?: string[]; // up to 5 menu items
  signatureDish?: string;
  orderChannel?: string; // e.g. "WhatsApp", "GoFood", "DM"
  halal?: boolean;
  openingHours?: string;
}

export interface DayPlan {
  day: number;
  theme: string;
  caption: string;
  hashtags: string[];
  bestTime: string; // WIB posting suggestion
}

export interface CaptionPack {
  business: PackRequest;
  days: DayPlan[];
  generatedAt: string;
  language: "id";
  engine?: "template" | "llm" | "mixed";
}

// Seeded PRNG (mulberry32) so the same business gets a stable pack.
function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TONE_EMOJI: Record<Tone, string[]> = {
  ramah: ["😊", "🤗", "💛", "🌼"],
  semangat: ["🔥", "💪", "🚀", "⚡"],
  santai: ["😌", "🍃", "☕", "🌤️"],
  elegan: ["✨", "🤍", "🌙", "💎"],
};

// {ch} = " lewat <kanal dari brief>" or "" when the brief has no channel.
const CTA: Record<Tone, string[]> = {
  ramah: ["Yuk dipesan, kami tunggu ya{ch} 😊", "Pesan{ch} ya 💛", "Tanya menu dulu juga boleh{ch} 🤗"],
  semangat: ["Gas order{ch} 🔥", "Pesan{ch} ya! 💪", "Order{ch} ya ⚡"],
  santai: ["Santai aja, pesan{ch} kalau mau 😌", "Pesan{ch} kapan aja 🍃", "Order gampang{ch} ☕"],
  elegan: ["Silakan pesan{ch} ✨", "Silakan hubungi kami untuk pemesanan{ch} 🤍", "Kami siap melayani pesanan Anda{ch} 🌙"],
};

const CATEGORY_HASHTAGS: Record<string, string[]> = {
  makanan: ["#kuliner", "#jajanan", "#kulinerlokal", "#foodie", "#makanan"],
  minuman: ["#kopikekinian", "#minumanlokal", "#ngopi", "#minuman", "#kedaikopi"],
  fashion: ["#ootd", "#fashionlokal", "#styleindonesia", "#brandlokal", "#outfit"],
  jasa: ["#jasa", "#layanan", "#usahalokal", "#umkmjasa"],
  kerajinan: ["#handmade", "#kerajinanlokal", "#buatanindonesia", "#craft"],
  default: ["#umkm", "#usahalokal", "#bisnisonline", "#lokalpride"],
};

function dayPlans(
  req: PackRequest,
  rnd: () => number,
): DayPlan[] {
  const b = req.businessName;
  const p = req.mainProduct;
  const city = req.city && !req.businessName.toLowerCase().includes(req.city.toLowerCase()) ? ` di ${req.city}` : "";
  const tone = req.tone ?? "ramah";
  const emo = TONE_EMOJI[tone];
  const cta = CTA[tone];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const promoLine = req.promo ? ` Promo: ${req.promo}.` : "";
  const priceLine = req.priceNote ? ` Harga ${req.priceNote}.` : "";

  const you = tone === "elegan" ? "Anda" : "kamu";
  const e = () => pick(emo);
  const chPart = req.orderChannel?.trim() ? ` lewat ${req.orderChannel.trim()}` : "";
  const c = () => pick(cta).replace("{ch}", chPart);

  const ch = req.orderChannel?.trim() || "DM";
  const menu = (req.menuItems ?? []).slice(0, 5);
  const menuLine = menu.length ? ` Menu: ${menu.join(", ")}.` : "";
  const dish = req.signatureDish?.trim();
  const themes: Array<{ theme: string; caption: string; time: string }> = [
    {
      theme: "Sapaan pembuka minggu",
      caption: `Halo! ${e()} Minggu baru dari ${b}${city}. Ada ${p} untuk ${you} minggu ini.${priceLine} ${c()}`,
      time: "08:00 WIB",
    },
    {
      theme: "Sorotan menu",
      caption: `${dish ? `Menu andalan: ${dish}.` : `Kenalan dengan ${p} dari ${b}.`}${menuLine}${promoLine} ${e()} ${c()}`,
      time: "12:00 WIB",
    },
    {
      theme: "Tentang kami",
      caption: `${b} menyajikan ${p}${city}. ${e()} Terima kasih sudah mampir ke akun kami.${menuLine} ${c()}`,
      time: "16:00 WIB",
    },
    {
      theme: "Cara pesan",
      caption: `Mau pesan ${p}? Sebutkan menu yang ${you} mau ke ${b}. ${e()}${priceLine} ${c()}`,
      time: "19:00 WIB",
    },
    {
      theme: "Info menu",
      caption: `${menu.length ? `Pilihan menu ${b}: ${menu.join(", ")}.` : `${b} menyajikan ${p}.`} ${e()}${priceLine} ${c()}`,
      time: "11:00 WIB",
    },
    {
      theme: "Akhir pekan",
      caption: `Akhir pekan ditemani ${p} dari ${b}${city}. ${e()}${promoLine} ${c()}`,
      time: "10:00 WIB",
    },
    {
      theme: "Ajakan mencoba",
      caption: `Belum coba ${p} dari ${b}? ${e()} Yuk coba.${priceLine} ${c()}`,
      time: "17:00 WIB",
    },
  ];

  const slug = (x: string) => "#" + x.replace(/\b\w/g, (m) => m.toUpperCase()).replace(/[^A-Za-z0-9]/g, "");
  const cty = req.city ? slug(req.city) : "";
  const anchor = [slug(req.businessName), cty].filter((t) => t.length > 1);
  const pool: string[] = [req.category && !/^(makanan|minuman)$/i.test(req.category) ? slug(req.category) : "", cty && /makanan|minuman/i.test(req.category) ? `#Kuliner${cty.slice(1)}` : ""];
  for (const m of [...req.mainProduct.split(/\s+dan\s+|,/), ...(req.menuItems ?? []), req.signatureDish ?? ""]) if (m.trim()) pool.push(slug(m));
  for (const w of req.mainProduct.split(/\s+/).length <= 2 ? req.mainProduct.split(/\s+/) : []) if (w.length >= 4 && !/^(dan|level)$/i.test(w)) pool.push(slug(w));
  if (cty) pool.push(`${slug(req.businessName)}${cty.slice(1)}`);
  const uniq = (a: string[]) => { const seen = new Set<string>(); return a.filter((t) => { const k = t.toLowerCase(); if (t.length <= 2 || t.length > 26 || seen.has(k)) return false; seen.add(k); return true; }); };
  const extra = uniq(pool).filter((t) => !anchor.includes(t));
  const tagsFor = (n: number) => {
    const k = 5 + Math.floor(rnd() * 4);
    const rot = extra.length ? extra.slice(n % extra.length).concat(extra.slice(0, n % extra.length)) : [];
    return uniq([...anchor, ...rot]).slice(0, k);
  };

  return themes.map((t, i) => ({
    day: i + 1,
    theme: t.theme,
    caption: t.caption,
    hashtags: tagsFor(i),
    bestTime: t.time,
  }));
}

export function generatePack(req: PackRequest): CaptionPack {
  if (!req.businessName?.trim() || !req.mainProduct?.trim() || !req.category?.trim()) {
    throw new Error("businessName, category and mainProduct are required");
  }
  const rnd = mulberry32(
    seedFrom(`${req.businessName}|${req.category}|${req.mainProduct}`),
  );
  return {
    business: req,
    days: dayPlans(req, rnd),
    generatedAt: new Date().toISOString(),
    language: "id",
  };
}
