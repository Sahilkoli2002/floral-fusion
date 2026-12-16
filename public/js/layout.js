// Puts the same header and footer on every customer page.
(function () {
  const page = location.pathname.split("/").pop() || "index.html";
  const active = (names) => (names.includes(page) ? "active" : "");
  const header = `
  <header><nav>
    <a href="index.html" class="logo">Floral <span>Fusion</span></a>
    <ul class="nav-links">
      <li><a href="shop.html" class="${active(["shop.html", "product.html"])}">Shop</a></li>
      <li><a href="index.html#matchmaker">Gift Finder</a></li>
      <li><a href="index.html#story">Our Story</a></li>
      <li><a href="index.html#custom">Custom Orders</a></li>
    </ul>
    <div class="nav-cta">
      <a href="cart.html" class="cart-link" aria-label="Cart">
        <svg viewBox="0 0 24 24"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.3 4.6A1 1 0 0 0 5.6 19H17M17 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM9 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span class="cart-badge" id="cart-count">0</span>
      </a>
      <a href="index.html#matchmaker" class="btn btn-filled">Gift Finder</a>
    </div>
  </nav></header>`;
  const footer = `
  <footer id="custom">
    <div class="wrap footer-grid">
      <div>
        <div class="footer-logo">Floral Fusion</div>
        <p class="footer-note">Handmade crafts and personalised gifts, matched to the person you're giving to — not just the occasion.</p>
      </div>
      <div><h5>Shop</h5><ul>
        <li><a href="shop.html">All Pieces</a></li><li><a href="shop.html">Personalisable</a></li>
        <li><a href="index.html#matchmaker">Gift Finder</a></li></ul></div>
      <div><h5>Company</h5><ul>
        <li><a href="index.html#story">Our Story</a></li><li><a href="#">Meet The Makers</a></li><li><a href="#">Sustainability</a></li></ul></div>
      <div><h5>Support</h5><ul>
        <li><a href="#">Contact Us</a></li><li><a href="#">Shipping &amp; Returns</a></li><li><a href="cart.html">My Cart</a></li></ul></div>
    </div>
    <div class="wrap footer-bottom">
      <span>© ${new Date().getFullYear()} Floral Fusion. Made with care by independent artisans.</span>
      <span>Instagram · Pinterest · TikTok · <a href="admin.html" style="color:#8a7080;text-decoration:underline;">Store Admin</a></span>
    </div>
  </footer>`;
  const h = document.getElementById("site-header"), f = document.getElementById("site-footer");
  if (h) h.innerHTML = header;
  if (f) f.innerHTML = footer;
  if (typeof updateCartBadge === "function") updateCartBadge();
})();
