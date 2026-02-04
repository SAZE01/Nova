const cart = {};

let isCartOpen = false;
let lastFocusedElement = null;

function money(amount) {
  const value = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} ${CURRENCY_LABEL}`;
}

function nowISO() {
  return new Date().toLocaleString(LOCALE, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function generatePurchaseId() {
  const rand = Math.floor(Math.random() * 9000) + 1000;
  const ts = Date.now().toString().slice(-7);
  return `ORD-${ts}-${rand}`;
}

function getProductById(productId) {
  return PRODUCTS.find((p) => p.id === productId);
}

function cartItemCount() {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

function buildCartLines() {
  const lines = [];
  for (const [productId, qty] of Object.entries(cart)) {
    const product = getProductById(productId);
    if (!product) continue;

    lines.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty,
      lineTotal: product.price * qty,
    });
  }
  return lines;
}

function computeTotals(lines) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const tax = subtotal * TAX_RATE;
  const shipping = subtotal > 0 ? SHIPPING_FEE : 0;
  const total = subtotal + tax + shipping;

  return { subtotal, tax, shipping, total };
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function saveCartToStorage() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
  }
}

function loadCartFromStorage() {
  try {
    for (const key of Object.keys(cart)) delete cart[key];
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;

    for (const [productId, qty] of Object.entries(parsed)) {
      if (typeof qty === "number" && Number.isFinite(qty) && qty >= 1) {
        const product = getProductById(productId);
        if (product) cart[productId] = Math.floor(qty);
      }
    }
  } catch {
  }
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  grid.innerHTML = "";

  for (const product of PRODUCTS) {
    const card = document.createElement("article");
    card.className = "product";

    card.innerHTML = `
      <div class="product__media" aria-hidden="true">
        <span class="product__badge">${escapeHtml(product.tag)}</span>
      </div>

      <div>
        <h3 class="product__name">${escapeHtml(product.name)}</h3>
        <p class="product__desc">${escapeHtml(product.description)}</p>
      </div>

      <div class="product__row">
        <span class="pill">${money(product.price)}</span>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-ghost" type="button" data-action="dec" data-id="${product.id}">-</button>
          <button class="btn btn-primary" type="button" data-action="add" data-id="${product.id}">Add</button>
        </div>
      </div>
    `;

    grid.appendChild(card);
  }

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");

    if (action === "add") addToCart(id, 1);
    if (action === "dec") addToCart(id, -1);
  });
}

function renderCart() {
  loadCartFromStorage();
  const wrap = document.getElementById("cartItems");
  const empty = document.getElementById("cartEmpty");

  if (!wrap || !empty) return;

  const lines = buildCartLines();
  wrap.innerHTML = "";

  if (lines.length === 0) {
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }

  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "cart-row";

    row.innerHTML = `
      <div>
        <div class="cart-row__title">${escapeHtml(line.name)}</div>
        <div class="cart-row__meta">${escapeHtml(line.id)} • ${money(line.price)} each</div>
      </div>

      <div class="qty" aria-label="Quantity controls">
        <button type="button" data-action="dec" data-id="${line.id}" aria-label="Decrease quantity">-</button>
        <span aria-label="Quantity">${line.qty}</span>
        <button type="button" data-action="inc" data-id="${line.id}" aria-label="Increase quantity">+</button>
      </div>
    `;

    wrap.appendChild(row);
  }

  wrap.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");

    if (action === "inc") addToCart(id, 1);
    if (action === "dec") addToCart(id, -1);
  });

  const totals = computeTotals(lines);
  document.getElementById("subtotal").textContent = money(totals.subtotal);
  document.getElementById("tax").textContent = money(totals.tax);
  document.getElementById("shipping").textContent = money(totals.shipping);
  document.getElementById("grandTotal").textContent = money(totals.total);

  document.getElementById("cartCount").textContent = String(cartItemCount());
}

function setCartOpen(open) {
  const drawer = document.getElementById("cartDrawer");
  const closeBtn = document.getElementById("closeCartBtn");

  if (!drawer) return;

  isCartOpen = open;

  if (open) {
    lastFocusedElement = document.activeElement;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");

    renderCart();

    if (closeBtn) closeBtn.focus();
  } else {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }
}

function setupCartDrawer() {
  const openBtn = document.getElementById("openCartBtn");
  const heroBtn = document.getElementById("heroCartBtn");
  const navCartBtn = document.getElementById("navCartBtn");
  const closeBtn = document.getElementById("closeCartBtn");
  const backdrop = document.getElementById("cartBackdrop");

  if (openBtn) openBtn.addEventListener("click", () => setCartOpen(true));
  if (heroBtn) heroBtn.addEventListener("click", () => setCartOpen(true));
  if (navCartBtn) navCartBtn.addEventListener("click", () => setCartOpen(true));
  if (closeBtn) closeBtn.addEventListener("click", () => setCartOpen(false));
  if (backdrop) backdrop.addEventListener("click", () => setCartOpen(false));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isCartOpen) {
      setCartOpen(false);
    }
  });
}

function setupMobileNav() {
  const btn = document.getElementById("menuBtn");
  const nav = document.getElementById("mainNav");
  if (!btn || !nav) return;

  function setOpen(open) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("is-open", open);
  }

  btn.addEventListener("click", () => {
    const isOpen = btn.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  nav.addEventListener("click", (e) => {
    const item = e.target.closest("a,button");
    if (!item) return;
    setOpen(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setOpen(false);
    }
  });
}

function renderYear() {
  $("#year").text(String(new Date().getFullYear()));
}

function addToCart(productId, delta) {
  const product = getProductById(productId);
  if (!product) return;

  const current = cart[productId] ?? 0;
  const next = current + delta;

  if (next <= 0) {
    delete cart[productId];
  } else {
    cart[productId] = next;
  }

  saveCartToStorage();

  renderCart();
}

function clearCart() {
  for (const key of Object.keys(cart)) delete cart[key];
  saveCartToStorage();
  renderCart();
}


function setupActions() {
  $("#clearCartBtn").on("click", function() {
    clearCart();
  });
}
loadCartFromStorage();
renderYear();
renderProducts();
setupMobileNav();
setupCartDrawer();
setupActions();
renderCart();
