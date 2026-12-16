// Shopping cart — lives in this browser (localStorage). The server double-checks
// prices and stock when an order is placed, so the cart can't cheat the shop.
const CART_KEY = "ff_cart_v2";

function getCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY)) || [];
    return c.filter((i) => i && i.id && i.qty > 0 && typeof i.price === "number");
  } catch (e) { return []; }
}
function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartBadge(); }
function clearCart() { localStorage.removeItem(CART_KEY); updateCartBadge(); }

function addToCart(product, qty, personalization) {
  const cart = getCart();
  const pers = personalization || {};
  const key = JSON.stringify(pers);
  const existing = cart.find((i) => i.id === product.id && JSON.stringify(i.personalization) === key);
  if (existing) existing.qty = Math.min(existing.qty + qty, 99);
  else cart.push({ id: product.id, name: product.name, price: product.price, category: product.category,
    swatch: product.swatch, image: product.image || null, qty, personalization: pers });
  saveCart(cart);
}
function removeFromCart(index) { const c = getCart(); c.splice(index, 1); saveCart(c); }
function updateQty(index, delta) {
  const c = getCart();
  if (!c[index]) return;
  c[index].qty = Math.max(1, Math.min(99, c[index].qty + delta));
  saveCart(c);
}
function cartCount() { return getCart().reduce((s, i) => s + i.qty, 0); }
function cartSubtotal() { return getCart().reduce((s, i) => s + i.price * i.qty, 0); }
function shippingFor(subtotal) { return subtotal > 75 || subtotal === 0 ? 0 : 6.5; }

function updateCartBadge() {
  const b = document.getElementById("cart-count");
  if (!b) return;
  const n = cartCount();
  b.textContent = n;
  b.style.display = n > 0 ? "flex" : "none";
}

// Refresh cart lines with the shop's latest prices/stock. Returns messages for the customer.
async function syncCartWithShop() {
  const notes = [];
  let products;
  try { products = await api("/products"); } catch (e) { return notes; }
  const cart = getCart();
  const next = [];
  cart.forEach((i) => {
    const p = products.find((x) => x.id === i.id);
    if (!p || p.stock === 0) { notes.push(`"${i.name}" is no longer available and was removed.`); return; }
    if (p.price !== i.price) notes.push(`The price of "${p.name}" changed to ${priceLabel(p.price)}.`);
    if (i.qty > p.stock) { notes.push(`Only ${p.stock} of "${p.name}" in stock — quantity adjusted.`); i.qty = p.stock; }
    i.name = p.name; i.price = p.price; i.swatch = p.swatch; i.image = p.image || null; i.category = p.category;
    i.maxStock = p.stock;
    next.push(i);
  });
  saveCart(next);
  return notes;
}
