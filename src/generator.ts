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

const CTA: Record<Tone, string[]> = {
  ramah: [
    "Yuk dipesan, kami tunggu ya 😊",
    "Boleh banget DM dulu untuk tanya-tanya 🤗",
    "Pesan lewat DM atau WA di bio ya 💛",
  ],
  semangat: [
    "Gas order sekarang sebelum kehabisan 🔥",
    "DM sekarang, slot hari ini terbatas! 💪",
    "Jangan tunggu besok, order hari ini! ⚡",
  ],
  santai: [
    "Santai aja, DM kalau mau pesan 😌",
    "Mampir lewat DM kapan aja 🍃",
    "Order gampang, tinggal DM ☕",
  ],
  elegan: [
    "Silakan DM untuk pemesanan ✨",
    "Detail dan pemesanan melalui DM 🤍",
    "Kami siap melayani lewat DM 🌙",
  ],
};

const CATEGORY_HASHTAGS: Record<string, string[]> = {
  makanan: ["#kuliner", "#makananenak", "#jajanan", "#kulinerlokal", "#foodie"],
  minuman: ["#minumansegar", "#kopikekinian", "#minumanlokal", "#ngopi", "#segar"],
  fashion: ["#ootd", "#fashionlokal", "#styleindonesia", "#brandlokal", "#outfit"],
  jasa: ["#jasaprofesional", "#layananterbaik", "#usahalokal", "#jasamurah"],
  kerajinan: ["#handmade", "#kerajinanlokal", "#buatanindonesia", "#craft"],
  default: ["#umkm", "#usahalokal", "#bisnisonline", "#lokalpride"],
};

function dayPlans(
  req: PackRequest,
  rnd: () => number,
): DayPlan[] {
  const b = req.businessName;
  const p = req.mainProduct;
  const city = req.city ? ` di ${req.city}` : "";
  const tone = req.tone ?? "ramah";
  const emo = TONE_EMOJI[tone];
  const cta = CTA[tone];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const promoLine = req.promo ? ` Promo: ${req.promo}.` : "";
  const priceLine = req.priceNote ? ` Harga ${req.priceNote}.` : "";

  const e = () => pick(emo);
  const c = () => pick(cta);

  const themes: Array<{ theme: string; caption: string; time: string }> = [
    {
      theme: "Sapaan pembuka minggu",
      caption: `Selamat pagi! ${e()} Minggu baru, semangat baru dari ${b}${city}. Hari ini kami siap lagi dengan ${p} kesukaan kamu.${priceLine} ${c()}`,
      time: "08:00 WIB",
    },
    {
      theme: "Sorotan produk",
      caption: `Kenapa ${p} dari ${b} beda? Karena semua dibuat fresh dan teliti, satu per satu, bukan massal. ${e()} Coba sendiri dan rasakan bedanya.${promoLine} ${c()}`,
      time: "12:00 WIB",
    },
    {
      theme: "Cerita di balik usaha",
      caption: `${b} mulai dari dapur dan niat sederhana: bikin ${p} yang kami sendiri bangga menyajikannya. ${e()} Terima kasih sudah jadi bagian dari perjalanan ini. ${c()}`,
      time: "16:00 WIB",
    },
    {
      theme: "Bukti pelanggan",
      caption: `Katanya sekali coba ${p} kami pasti balik lagi. ${e()} Terima kasih untuk semua pelanggan setia${city}! Kamu kapan giliran coba? ${c()}`,
      time: "19:00 WIB",
    },
    {
      theme: "Edukasi ringan",
      caption: `Tips dari kami: ${p} paling enak dinikmati saat masih fresh, jadi pesan dekat waktu mau makan ya. ${e()}${priceLine} ${c()}`,
      time: "11:00 WIB",
    },
    {
      theme: "Akhir pekan",
      caption: `Akhir pekan enaknya ditemani ${p}. ${e()} ${b} tetap buka dan siap antar${city}.${promoLine} ${c()}`,
      time: "10:00 WIB",
    },
    {
      theme: "Penutup minggu & stok",
      caption: `Tutup minggu ini dengan ${p} favorit kamu. ${e()} Stok terbatas setiap harinya karena semua dibuat fresh.${priceLine} ${c()}`,
      time: "17:00 WIB",
    },
  ];

  const baseTags = [
    ...(CATEGORY_HASHTAGS[req.category.toLowerCase()] ?? CATEGORY_HASHTAGS.default),
    "#umkmindonesia",
    "#umkmnaikkelas",
  ];
  if (req.city) {
    const cty = req.city.toLowerCase().replace(/\s+/g, "");
    baseTags.push(`#${cty}`, CATEGORY_HASHTAGS[req.category.toLowerCase()] ? `#kuliner${cty}` : `#umkm${cty}`);
  }
  const bizTag = `#${req.businessName.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
  baseTags.push(bizTag);

  return themes.map((t, i) => ({
    day: i + 1,
    theme: t.theme,
    caption: t.caption,
    hashtags: [...baseTags].slice(0, 10 + Math.floor(rnd() * 3)),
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
