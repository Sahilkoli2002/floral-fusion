// Floral Fusion — backend server (Node.js + Express).
// Serves the website from /public and exposes a JSON API under /api.
// Data lives in data/db.json (created automatically on first run).

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// ---------- tiny .env loader (so you don't need any extra package) ----------
(function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
})();

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "floral2026";
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SEED_FILE = path.join(__dirname, "data", "seed.json");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- database (a simple JSON file, saved safely) ----------
let db = { products: [], orders: [], orderCounter: 1000 };

function loadSeed() {
  return JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
}
function saveDb() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
function loadDb() {
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } else {
    db = { products: loadSeed(), orders: [], orderCounter: 1000 };
    saveDb();
  }
}
loadDb();

// ---------- helpers ----------
const clean = (v, max = 200) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const cleanMultiline = (v, max = 2000) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);

function slugify(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "product";
  let slug = base, n = 1;
  while (db.products.some((p) => p.id === slug)) slug = `${base}-${n++}`;
  return slug;
}

const SWATCH_OK = /^[#a-zA-Z0-9(),.% \-]{1,200}$/;
const TAGS = ["", "New", "Best Seller", "Popular", "Custom"];

function sanitizePersonalize(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 3).map((f) => {
    const type = ["text", "textarea", "select"].includes(f && f.type) ? f.type : "text";
    const out = { label: clean(f && f.label, 60), type, placeholder: clean(f && f.placeholder, 100) };
    if (type === "select") {
      out.options = (Array.isArray(f.options) ? f.options : []).map((o) => clean(o, 60)).filter(Boolean).slice(0, 20);
      if (!out.options.length) out.type = "text";
    }
    return out;
  }).filter((f) => f.label);
}

function validateProduct(body, partial = false) {
  const errors = [];
  const out = {};
  if (!partial || body.name !== undefined) {
    out.name = clean(body.name, 100);
    if (!out.name) errors.push("Name is required.");
  }
  if (!partial || body.category !== undefined) {
    out.category = clean(body.category, 40);
    if (!out.category) errors.push("Category is required.");
  }
  if (!partial || body.price !== undefined) {
    out.price = Math.round(Number(body.price) * 100) / 100;
    if (!isFinite(out.price) || out.price < 0 || out.price > 100000) errors.push("Price must be a number between 0 and 100000.");
  }
  if (!partial || body.stock !== undefined) {
    out.stock = Math.floor(Number(body.stock));
    if (!isFinite(out.stock) || out.stock < 0 || out.stock > 1000000) errors.push("Stock must be a whole number, 0 or more.");
  }
  if (body.tag !== undefined) out.tag = TAGS.includes(clean(body.tag, 20)) && clean(body.tag, 20) ? clean(body.tag, 20) : null;
  if (body.swatch !== undefined) out.swatch = SWATCH_OK.test(String(body.swatch)) ? String(body.swatch) : "linear-gradient(150deg,#f6e3d3,#e3b7a4)";
  if (body.short !== undefined) out.short = clean(body.short, 160) || "A handmade piece from our maker network.";
  if (body.desc !== undefined) out.desc = cleanMultiline(body.desc, 2000) || "A handmade piece from our maker network.";
  if (body.maker !== undefined) out.maker = clean(body.maker, 80) || "Floral Fusion Studio";
  if (body.personalize !== undefined) out.personalize = sanitizePersonalize(body.personalize);
  return { errors, out };
}

// ---------- images (uploaded as data URLs, saved to public/uploads) ----------
function saveImage(dataUrl, baseName) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) throw new Error("Image must be a PNG, JPG or WebP file.");
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 4 * 1024 * 1024) throw new Error("Image is too large (max 4 MB).");
  const ext = m[1] === "jpeg" ? "jpg" : m[1];
  const file = `${baseName}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
  return `/uploads/${file}`;
}
function deleteImage(url) {
  if (!url || !url.startsWith("/uploads/")) return;
  const file = path.join(UPLOAD_DIR, path.basename(url));
  if (file.startsWith(UPLOAD_DIR) && fs.existsSync(file)) fs.unlinkSync(file);
}

// ---------- admin sessions ----------
const sessions = new Map(); // token -> expiry time
const SESSION_MS = 8 * 60 * 60 * 1000;
const loginAttempts = new Map(); // ip -> {count, resetAt}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function isAdmin(req) {
  const t = parseCookies(req).ff_admin;
  const exp = t && sessions.get(t);
  if (exp && exp > Date.now()) return true;
  if (t) sessions.delete(t);
  return false;
}
function requireAdmin(req, res, next) {
  if (isAdmin(req)) return next();
  res.status(401).json({ error: "Please log in to the admin panel." });
}
function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function rateLimit(map, key, limit, windowMs) {
  const now = Date.now();
  const rec = map.get(key);
  if (!rec || rec.resetAt < now) { map.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  rec.count++;
  return rec.count <= limit;
}

// ---------- app ----------
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});
app.use(express.json({ limit: "7mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ----- public: products -----
app.get("/api/products", (req, res) => res.json(db.products));
app.get("/api/products/:id", (req, res) => {
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Product not found." });
  res.json(p);
});

// ----- public: place an order -----
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
app.post("/api/orders", (req, res) => {
  const body = req.body || {};
  const c = body.customer || {};
  const customer = {
    name: clean(c.name, 100), email: clean(c.email, 120), phone: clean(c.phone, 40),
    address: clean(c.address, 200), city: clean(c.city, 80), zip: clean(c.zip, 20),
    notes: cleanMultiline(c.notes, 500),
  };
  if (!customer.name || !customer.address || !customer.city || !customer.zip) return res.status(400).json({ error: "Please fill in your name and full shipping address." });
  if (!EMAIL_RE.test(customer.email)) return res.status(400).json({ error: "Please enter a valid email address." });
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) return res.status(400).json({ error: "Your cart is empty." });

  // Merge duplicate product lines so stock is checked on the total quantity.
  const need = {};
  const lines = [];
  for (const it of body.items) {
    const p = db.products.find((x) => x.id === it.id);
    const qty = Math.floor(Number(it.qty));
    if (!p) return res.status(409).json({ error: "Sorry, an item in your cart is no longer available. Please review your cart." });
    if (!(qty >= 1 && qty <= 99)) return res.status(400).json({ error: "Invalid quantity." });
    need[p.id] = (need[p.id] || 0) + qty;
    const pers = {};
    if (it.personalization && typeof it.personalization === "object") {
      Object.entries(it.personalization).slice(0, 5).forEach(([k, v]) => { pers[clean(k, 60)] = clean(v, 300); });
    }
    lines.push({ id: p.id, name: p.name, price: p.price, qty, personalization: pers });
  }
  for (const [id, qty] of Object.entries(need)) {
    const p = db.products.find((x) => x.id === id);
    if (p.stock < qty) return res.status(409).json({ error: p.stock === 0 ? `Sorry, "${p.name}" just sold out.` : `Sorry, only ${p.stock} of "${p.name}" left in stock.` });
  }

  const subtotal = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;
  const shipping = subtotal > 75 ? 0 : 6.5;
  db.orderCounter += 1;
  const order = {
    id: `FF-${db.orderCounter}`, createdAt: new Date().toISOString(), status: "new", customer,
    items: lines, subtotal, shipping, total: Math.round((subtotal + shipping) * 100) / 100,
  };
  for (const [id, qty] of Object.entries(need)) db.products.find((x) => x.id === id).stock -= qty;
  db.orders.unshift(order);
  saveDb();
  res.status(201).json({ id: order.id, total: order.total });
});

// ----- public: AI gift matchmaker -----
const mmLimit = new Map();
const OCCASION_WEIGHTS = {
  "Anniversary": { Jewelry: 3, Keepsakes: 3, "Wall Art": 2, Bouquets: 2 },
  "Birthday": { Jewelry: 2, Home: 2, Bouquets: 2, "Wall Art": 1, Stationery: 1 },
  "New Home": { Home: 3, "Wall Art": 3, Kitchen: 3, Bouquets: 1 },
  "Just Because": { Stationery: 2, Jewelry: 2, Home: 2, Bouquets: 1 },
  "Sympathy": { Keepsakes: 3, "Wall Art": 2, Home: 2, Bouquets: 1 },
};
const VIBE_WORDS = {
  "Romantic": ["rose", "blush", "birth", "bouquet", "resin", "gold", "personalis"],
  "Minimal & Modern": ["moss", "ceramic", "vase", "glaze", "engrav", "birch", "neutral"],
  "Rustic & Warm": ["terracotta", "dried", "wreath", "rattan", "maple", "wood", "candle", "wildflower"],
  "Bright & Playful": ["bright", "playful", "colour", "seed", "bookmark", "earrings", "wildflower"],
};

function ruleBasedMatches(occasion, vibe, budget) {
  const weights = OCCASION_WEIGHTS[occasion] || OCCASION_WEIGHTS["Just Because"];
  const words = VIBE_WORDS[vibe] || [];
  return db.products
    .filter((p) => p.stock > 0 && (!budget || p.price <= budget))
    .map((p) => {
      const text = `${p.name} ${p.short} ${p.desc}`.toLowerCase();
      let score = (weights[p.category] || 0) * 2;
      words.forEach((w) => { if (text.includes(w)) score += 1; });
      if (p.personalize && p.personalize.length && ["Anniversary", "Birthday"].includes(occasion)) score += 1;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price)
    .slice(0, 3)
    .map(({ p }) => ({
      id: p.id,
      reason: `A ${p.category.toLowerCase()} piece that suits a ${occasion.toLowerCase()} with a ${vibe.toLowerCase()} feel. ${p.short}`,
    }));
}

async function aiMatches(occasion, vibe, recipient, budget) {
  const catalog = db.products.filter((p) => p.stock > 0 && (!budget || p.price <= budget))
    .map((p) => ({ id: p.id, name: p.name, category: p.category, price: p.price, description: p.short }));
  if (catalog.length < 1) return [];
  const prompt = `You are the gift matchmaker for Floral Fusion, a handmade crafts and personalised gifts shop.
Pick the 3 best products from the catalog below for this gift.
Occasion: ${occasion}
Style/vibe: ${vibe}
Recipient: ${recipient || "not given"}
${budget ? "Budget (max price): " + budget : ""}

Catalog (JSON):
${JSON.stringify(catalog)}

Reply with ONLY a JSON array of exactly 3 objects (fewer if the catalog has fewer), each shaped like {"id":"<product id from catalog>","reason":"<one warm sentence, max 25 words, why it suits this gift>"}. No other text.`;
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error("AI request failed: " + r.status);
  const data = await r.json();
  const text = (data.content || []).map((b) => b.text || "").join("");
  const arr = JSON.parse(text.replace(/```json|```/g, "").trim());
  const valid = arr.filter((x) => x && catalog.some((c) => c.id === x.id)).slice(0, 3)
    .map((x) => ({ id: x.id, reason: clean(x.reason, 200) }));
  if (!valid.length) throw new Error("AI returned no valid picks");
  return valid;
}

app.post("/api/matchmaker", async (req, res) => {
  if (!rateLimit(mmLimit, req.ip, 20, 60 * 1000)) return res.status(429).json({ error: "Easy there! Please wait a minute and try again." });
  const b = req.body || {};
  const occasion = Object.keys(OCCASION_WEIGHTS).includes(b.occasion) ? b.occasion : "Just Because";
  const vibe = Object.keys(VIBE_WORDS).includes(b.vibe) ? b.vibe : "Romantic";
  const recipient = clean(b.recipient, 60);
  const budget = Number(b.budget) > 0 ? Number(b.budget) : 0;
  let picks, source = "rules";
  if (ANTHROPIC_API_KEY) {
    try { picks = await aiMatches(occasion, vibe, recipient, budget); source = "ai"; }
    catch (e) { console.warn("AI matchmaker fell back to rules:", e.message); }
  }
  if (!picks) picks = ruleBasedMatches(occasion, vibe, budget);
  res.json({
    source, occasion, vibe, recipient,
    picks: picks.map((x) => ({ ...x, product: db.products.find((p) => p.id === x.id) })).filter((x) => x.product),
  });
});

// ----- admin: login / logout -----
app.post("/api/admin/login", (req, res) => {
  if (!rateLimit(loginAttempts, req.ip, 8, 10 * 60 * 1000)) return res.status(429).json({ error: "Too many attempts. Please wait 10 minutes." });
  if (!safeEqual((req.body || {}).password || "", ADMIN_PASSWORD)) return res.status(401).json({ error: "That password isn't right." });
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + SESSION_MS);
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `ff_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${secure}`);
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => {
  const t = parseCookies(req).ff_admin;
  if (t) sessions.delete(t);
  res.setHeader("Set-Cookie", "ff_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
  res.json({ ok: true });
});
app.get("/api/admin/me", (req, res) => res.json({ admin: isAdmin(req) }));

// ----- admin: products -----
app.post("/api/admin/products", requireAdmin, (req, res) => {
  const { errors, out } = validateProduct(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join(" ") });
  const id = slugify(out.name);
  const product = {
    id, name: out.name, category: out.category, price: out.price, stock: out.stock,
    tag: out.tag || null, swatch: out.swatch || "linear-gradient(150deg,#f6e3d3,#e3b7a4)", image: null,
    short: out.short || "A handmade piece from our maker network.", desc: out.desc || "A handmade piece from our maker network.",
    maker: out.maker || "Floral Fusion Studio", personalize: out.personalize || [],
  };
  try { if (req.body.imageData) product.image = saveImage(req.body.imageData, id); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  db.products.push(product);
  saveDb();
  res.status(201).json(product);
});

app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Product not found." });
  const { errors, out } = validateProduct(req.body || {}, true);
  if (errors.length) return res.status(400).json({ error: errors.join(" ") });
  try {
    if (req.body.imageData) { const old = p.image; p.image = saveImage(req.body.imageData, p.id); deleteImage(old); }
    else if (req.body.removeImage) { deleteImage(p.image); p.image = null; }
  } catch (e) { return res.status(400).json({ error: e.message }); }
  Object.assign(p, out);
  saveDb();
  res.json(p);
});

app.patch("/api/admin/products/:id/stock", requireAdmin, (req, res) => {
  const p = db.products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Product not found." });
  const stock = Math.floor(Number((req.body || {}).stock));
  if (!isFinite(stock) || stock < 0 || stock > 1000000) return res.status(400).json({ error: "Stock must be a whole number, 0 or more." });
  p.stock = stock;
  saveDb();
  res.json(p);
});

app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
  const i = db.products.findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Product not found." });
  deleteImage(db.products[i].image);
  db.products.splice(i, 1);
  saveDb();
  res.json({ ok: true });
});

app.post("/api/admin/reset-products", requireAdmin, (req, res) => {
  db.products.forEach((p) => deleteImage(p.image));
  db.products = loadSeed();
  saveDb();
  res.json({ ok: true, count: db.products.length });
});

// ----- admin: orders -----
const STATUSES = ["new", "paid", "shipped", "completed", "cancelled"];
app.get("/api/admin/orders", requireAdmin, (req, res) => res.json(db.orders));
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const o = db.orders.find((x) => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: "Order not found." });
  const status = (req.body || {}).status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: "Invalid status." });
  // Cancelling puts the stock back; un-cancelling takes it out again.
  if (status === "cancelled" && o.status !== "cancelled") {
    o.items.forEach((l) => { const p = db.products.find((x) => x.id === l.id); if (p) p.stock += l.qty; });
  } else if (o.status === "cancelled" && status !== "cancelled") {
    for (const l of o.items) {
      const p = db.products.find((x) => x.id === l.id);
      if (p && p.stock < l.qty) return res.status(409).json({ error: `Not enough stock of "${l.name}" to re-open this order.` });
    }
    o.items.forEach((l) => { const p = db.products.find((x) => x.id === l.id); if (p) p.stock -= l.qty; });
  }
  o.status = status;
  saveDb();
  res.json(o);
});

// ----- fallbacks -----
app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") return res.status(413).json({ error: "That upload is too large." });
  if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid request." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side." });
});

app.listen(PORT, () => {
  console.log("\n🌸 Floral Fusion is running!");
  console.log(`   Shop:   http://localhost:${PORT}`);
  console.log(`   Admin:  http://localhost:${PORT}/admin.html`);
  if (ADMIN_PASSWORD === "floral2026") console.log("   ⚠️  You are using the default admin password. Change ADMIN_PASSWORD in your .env file before going live.");
  console.log(`   Gift matchmaker: ${ANTHROPIC_API_KEY ? "AI mode (Claude)" : "built-in rules mode (add ANTHROPIC_API_KEY for AI mode)"}\n`);
});
