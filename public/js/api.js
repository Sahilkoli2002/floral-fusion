// Shared helpers: talking to the server + safe HTML escaping.
async function api(path, options) {
  const opts = Object.assign({ headers: { "Content-Type": "application/json" }, credentials: "same-origin" }, options || {});
  if (opts.body && typeof opts.body !== "string") opts.body = JSON.stringify(opts.body);
  const res = await fetch("/api" + path, opts);
  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || "Something went wrong. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

// Always escape text that came from the database before putting it in HTML.
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function money(n) { return "$" + Number(n).toFixed(2); }
function priceLabel(n) { return Number.isInteger(Number(n)) ? "$" + Number(n) : money(n); }

// Photo box style: uploaded image if there is one, otherwise the colour swatch.
function photoStyle(p) {
  return p.image ? `background:#eee url('${esc(p.image)}') center/cover no-repeat;` : `background:${esc(p.swatch)};`;
}

function productCardHtml(p) {
  const badge = p.stock === 0 ? `<span class="tag soldout">Sold out</span>` : (p.tag ? `<span class="tag">${esc(p.tag)}</span>` : "");
  const low = p.stock > 0 && p.stock <= 5 ? `<span class="low-stock">Only ${p.stock} left</span>` : "";
  return `<a href="product.html?id=${encodeURIComponent(p.id)}" class="product-card">
    <div class="product-photo" style="${photoStyle(p)}">${badge}</div>
    <div class="product-info">
      <span class="cat">${esc(p.category)}</span>
      <h4>${esc(p.name)}</h4>
      <span class="price">${priceLabel(p.price)}</span> ${low}
      <p>${esc(p.short)}</p>
    </div></a>`;
}
