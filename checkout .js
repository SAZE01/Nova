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

function generateOrderId() {
  const rand = Math.floor(Math.random() * 9000) + 1000;
  const ts = Date.now().toString().slice(-7);
  return `CMD-${ts}-${rand}`;
}

const CUSTOMER_STORAGE_KEY = "novastore.customer.v1";
const ORDERS_STORAGE_KEY = "novastore.orders.v1";

function getProductById(productId) {
  return PRODUCTS.find((p) => p.id === productId);
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function buildCartLines(cart) {
  const lines = [];
  for (const [productId, qty] of Object.entries(cart)) {
    if (typeof qty !== "number" || !Number.isFinite(qty) || qty <= 0) continue;
    const product = getProductById(productId);
    if (!product) continue;

    lines.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: Math.floor(qty),
      lineTotal: product.price * Math.floor(qty),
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

function renderYear() {
  $("#year").text(String(new Date().getFullYear()));
}

function renderSummary(lines) {
  const wrap = document.getElementById("summaryItems");
  const empty = document.getElementById("summaryEmpty");
  if (!wrap || !empty) return;

  wrap.innerHTML = "";

  if (lines.length === 0) {
    empty.hidden = false;
    return;
  }

  empty.hidden = true;

  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "summary-row";
    row.innerHTML = `
      <div>
        <div class="cart-row__title">${line.name}</div>
        <div class="cart-row__meta">${money(line.price)} • Qté: ${line.qty}</div>
      </div>
      <div class="pill">${money(line.lineTotal)}</div>
    `;
    wrap.appendChild(row);
  }
}

function renderTotals(totals) {
  $("#sumSubtotal").text(money(totals.subtotal));
  $("#sumTax").text(money(totals.tax));
  $("#sumShipping").text(money(totals.shipping));
  $("#sumTotal").text(money(totals.total));
}

function setCheckoutHint(text) {
  $("#checkoutHint").text(text);
}

function loadCustomer() {
  try {
    const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
    if (!raw) return { name: "", phone: "", address: "", note: "" };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { name: "", phone: "", address: "", note: "" };
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      address: typeof parsed.address === "string" ? parsed.address : "",
      note: typeof parsed.note === "string" ? parsed.note : "",
    };
  } catch {
    return { name: "", phone: "", address: "", note: "" };
  }
}

function saveCustomer(customer) {
  try {
    localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(customer));
  } catch {
  }
}

function prefillCustomerForm() {
  const customer = loadCustomer();
  $("#fullName").val(customer.name);
  $("#phone").val(customer.phone);
  $("#address").val(customer.address);
  $("#note").val(customer.note);
}

function setupCustomerAutosave() {
  const handler = () => {
    const customer = {
      name: $("#fullName").val().trim(),
      phone: $("#phone").val().trim(),
      address: $("#address").val().trim(),
      note: $("#note").val().trim(),
    };
    saveCustomer(customer);
  };

  $("#fullName, #phone, #address, #note").on("input", handler);
}

function loadOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOrders(orders) {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
  }
}

function addOrder(order) {
  const current = loadOrders();
  const next = [order, ...current].slice(0, 15);
  saveOrders(next);
  return next;
}

function renderOrderHistory(orders) {
  const wrap = document.getElementById("orderHistory");
  const empty = document.getElementById("orderHistoryEmpty");
  if (!wrap || !empty) return;

  wrap.innerHTML = "";

  if (!orders || orders.length === 0) {
    empty.hidden = false;
    return;
  }

  empty.hidden = true;

  for (const o of orders.slice(0, 5)) {
    const row = document.createElement("div");
    row.className = "summary-row";
    const totalText = typeof o.total === "number" ? money(o.total) : "";
    const dateText = typeof o.date === "string" ? o.date : "";
    const idText = typeof o.id === "string" ? o.id : "";
    const itemCountText = typeof o.itemCount === "number" ? `${o.itemCount} article${o.itemCount > 1 ? "s" : ""}` : "";
    const customerName = o.customer && typeof o.customer.name === "string" ? o.customer.name : "";

    const metaParts = [dateText, customerName, itemCountText].filter(Boolean);
    const metaText = metaParts.join(" • ");

    row.innerHTML = `
      <div>
        <div class="cart-row__title">${idText}</div>
        <div class="cart-row__meta">${metaText}</div>
      </div>
      <div class="pill">${totalText}</div>
    `;
    wrap.appendChild(row);
  }
}

function buildWhatsAppText({ orderId, date, customer, lines, totals }) {
  const itemLines = lines
    .map((it) => `- ${it.name} x ${it.qty} = ${money(it.lineTotal)}`)
    .join("\n");

  return (
    `Bonjour, je souhaite passer une commande.\n\n` +
    `Commande : ${orderId}\n` +
    `Date : ${date}\n\n` +
    `Client : ${customer.name}\n` +
    (customer.phone ? `Téléphone : ${customer.phone}\n` : "") +
    (customer.address ? `Adresse : ${customer.address}\n` : "") +
    (customer.note ? `Note : ${customer.note}\n` : "") +
    `\nArticles :\n${itemLines}\n\n` +
    `Sous-total : ${money(totals.subtotal)}\n` +
    `Taxe : ${money(totals.tax)}\n` +
    `Livraison : ${money(totals.shipping)}\n` +
    `Total : ${money(totals.total)}\n`
  );
}

function openWhatsApp(message) {
  const url = `https://wa.me/${encodeURIComponent(WHATSAPP_NUMBER)}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function validateAndGetCustomer() {
  const name = document.getElementById("fullName").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const address = document.getElementById("address").value.trim();
  const note = document.getElementById("note").value.trim();

  if (!name) {
    document.getElementById("fullName").focus();
    alert("Veuillez saisir votre nom.");
    return null;
  }

  return { name, phone, address, note };
}

function clearCartStorage() {
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
  }
}

function rerenderFromStorage() {
  const cart = loadCart();
  const lines = buildCartLines(cart);
  const totals = computeTotals(lines);
  renderSummary(lines);
  renderTotals(totals);
  return { lines, totals };
}

function setupConfirm() {
  const btn = document.getElementById("confirmBtn");
  if (!btn) return;

  btn.addEventListener("click", () => {
    const { lines, totals } = rerenderFromStorage();
    if (lines.length === 0) {
      alert("Votre panier est vide.");
      return;
    }

    const customer = validateAndGetCustomer();
    if (!customer) return;

    saveCustomer(customer);

    const orderId = generateOrderId();
    const date = nowISO();

    const orders = addOrder({
      id: orderId,
      date,
      total: totals.total,
      itemCount: lines.reduce((s, l) => s + l.qty, 0),
      customer: { name: customer.name, phone: customer.phone },
      lines,
    });
    renderOrderHistory(orders);

    const message = buildWhatsAppText({ orderId, date, customer, lines, totals });
    openWhatsApp(message);

    clearCartStorage();
    rerenderFromStorage();
    setCheckoutHint(`Commande enregistrée : ${orderId}. WhatsApp va s’ouvrir pour confirmer.`);
  });
}

renderYear();
prefillCustomerForm();
setupCustomerAutosave();
rerenderFromStorage();
renderOrderHistory(loadOrders());
setCheckoutHint(`Votre commande sera envoyée au numéro WhatsApp du magasin : ${WHATSAPP_NUMBER}`);
setupConfirm();
