const money = new Intl.NumberFormat("ar-SA", {
  style: "currency",
  currency: "SAR",
  maximumFractionDigits: 2,
});

let productsCache = null;

function loadCart() {
  try {
    const raw = localStorage.getItem("bro_cart");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("bro_cart", JSON.stringify(cart));
}

function cartCount() {
  return loadCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function updateCartCountBadges() {
  const count = String(cartCount());
  const badges = document.querySelectorAll("#cart-count,[data-cart-count]");
  badges.forEach((badge) => {
    badge.textContent = count;
  });
}

async function getProducts() {
  if (productsCache) {
    return productsCache;
  }
  const response = await fetch("/api/products");
  if (!response.ok) {
    throw new Error("failed to fetch products");
  }
  const products = await response.json();
  productsCache = products;
  return products;
}

function addToCart(productId) {
  const cart = loadCart();
  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ id: productId, quantity: 1 });
  }
  saveCart(cart);
  updateCartCountBadges();
}

function setCartQuantity(productId, quantity) {
  let cart = loadCart();
  const nextQty = Math.max(0, Number(quantity || 0));

  if (nextQty === 0) {
    cart = cart.filter((item) => item.id !== productId);
  } else {
    const existing = cart.find((item) => item.id === productId);
    if (existing) {
      existing.quantity = nextQty;
    } else {
      cart.push({ id: productId, quantity: nextQty });
    }
  }

  saveCart(cart);
  updateCartCountBadges();
}

async function fetchCartPreview() {
  const response = await fetch("/api/cart/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: loadCart() }),
  });
  if (!response.ok) {
    throw new Error("failed to preview cart");
  }
  return response.json();
}

function baseHeader() {
  return `
    <header class="main-header">
      <div class="container">
        <a class="logo" href="/">BRO Store</a>
        <nav class="main-nav">
          <a href="/">الرئيسية</a>
          <a href="/contact">تواصل معنا</a>
          <a class="btn secondary" href="/cart">السلة (<span id="cart-count" data-cart-count>0</span>)</a>
        </nav>
      </div>
    </header>
  `;
}

function footer() {
  return `
    <footer class="footer">
      <div class="container">متجر مستقل بالكامل - بدون Shopify</div>
    </footer>
  `;
}

function productCard(product) {
  return `
    <article class="card product-card">
      <img class="card-image" src="${product.image}" alt="${product.name}" />
      <div class="card-body">
        <h3>${product.name}</h3>
        <p class="muted">${product.shortDescription || ""}</p>
        <p class="price">${money.format(product.price)}</p>
        <div class="main-nav">
          <a class="btn secondary" href="/product/${product.slug}">التفاصيل</a>
          <button class="btn js-add" data-product-id="${product.id}" type="button">أضف للسلة</button>
        </div>
      </div>
    </article>
  `;
}

async function initHomePage() {
  const root = document.getElementById("app");
  if (!root) return;

  root.innerHTML = `
    ${baseHeader()}
    <main class="container page-section">
      <section class="panel">
        <h1>متجر إلكتروني مستقل</h1>
        <p class="muted">نسخة تعمل بالكامل دون الاعتماد على Shopify.</p>
        <div class="main-nav">
          <input id="search-input" type="text" placeholder="ابحث عن منتج..." />
          <select id="category-select">
            <option value="all">كل التصنيفات</option>
          </select>
        </div>
      </section>
      <section class="page-section">
        <div id="products-grid" class="grid"></div>
      </section>
    </main>
    ${footer()}
  `;

  updateCartCountBadges();
  const products = await getProducts();
  const searchInput = document.getElementById("search-input");
  const categorySelect = document.getElementById("category-select");
  const grid = document.getElementById("products-grid");

  const categories = [...new Set(products.map((product) => product.category))];
  categorySelect.innerHTML =
    '<option value="all">كل التصنيفات</option>' +
    categories.map((category) => `<option value="${category}">${category}</option>`).join("");

  function renderFiltered() {
    const text = searchInput.value.trim().toLowerCase();
    const category = categorySelect.value;
    const filtered = products.filter((product) => {
      const inCategory = category === "all" || product.category === category;
      const inText =
        !text ||
        product.name.toLowerCase().includes(text) ||
        String(product.description || "").toLowerCase().includes(text);
      return inCategory && inText;
    });

    if (!filtered.length) {
      grid.innerHTML = "<p>لا توجد منتجات مطابقة.</p>";
      return;
    }
    grid.innerHTML = filtered.map(productCard).join("");
  }

  searchInput.addEventListener("input", renderFiltered);
  categorySelect.addEventListener("change", renderFiltered);
  grid.addEventListener("click", (event) => {
    const button = event.target.closest(".js-add");
    if (!button) return;
    const id = Number(button.dataset.productId);
    if (!Number.isFinite(id)) return;
    addToCart(id);
  });

  renderFiltered();
}

async function initProductPage() {
  const root = document.getElementById("app");
  if (!root) return;

  const slug = window.location.pathname.split("/").filter(Boolean).pop();
  if (!slug) {
    root.innerHTML = `${baseHeader()}<main class="container page-section"><p>صفحة منتج غير صالحة.</p></main>${footer()}`;
    return;
  }

  const response = await fetch(`/api/products/${slug}`);
  if (!response.ok) {
    root.innerHTML = `${baseHeader()}<main class="container page-section"><p>المنتج غير موجود.</p></main>${footer()}`;
    updateCartCountBadges();
    return;
  }

  const product = await response.json();
  root.innerHTML = `
    ${baseHeader()}
    <main class="container product-layout">
      <section>
        <img src="${product.image}" alt="${product.name}" />
      </section>
      <section class="panel">
        <h1>${product.name}</h1>
        <p class="muted">${product.category}</p>
        <p>${product.description || ""}</p>
        <p class="price">${money.format(product.price)}</p>
        <button class="btn" id="add-product" type="button">إضافة إلى السلة</button>
      </section>
    </main>
    ${footer()}
  `;
  updateCartCountBadges();
  const addButton = document.getElementById("add-product");
  addButton?.addEventListener("click", () => {
    addToCart(Number(product.id));
  });
}

async function renderCartPage() {
  const itemsContainer = document.getElementById("cart-items");
  if (!itemsContainer) return;

  let summary;
  try {
    summary = await fetchCartPreview();
  } catch {
    itemsContainer.innerHTML = "<p>تعذر تحميل السلة الآن.</p>";
    return;
  }

  if (!summary.items.length) {
    itemsContainer.innerHTML = "<p>السلة فارغة حاليا.</p>";
  } else {
    itemsContainer.innerHTML = summary.items
      .map(
        (item) => `
        <article class="cart-item">
          <img src="${item.image}" alt="${item.name}" />
          <div>
            <h4>${item.name}</h4>
            <p class="muted">${money.format(item.unitPrice)} × ${item.quantity}</p>
            <div class="main-nav">
              <button class="btn secondary js-minus" data-id="${item.id}" type="button">-</button>
              <span>${item.quantity}</span>
              <button class="btn secondary js-plus" data-id="${item.id}" type="button">+</button>
            </div>
          </div>
          <div>
            <p><strong>${money.format(item.lineTotal)}</strong></p>
            <button class="link-btn danger js-remove" data-id="${item.id}" type="button">حذف</button>
          </div>
        </article>
      `
      )
      .join("");
  }

  const subtotal = document.getElementById("subtotal");
  const shipping = document.getElementById("shipping");
  const tax = document.getElementById("tax");
  const total = document.getElementById("total");
  if (subtotal) subtotal.textContent = money.format(summary.subtotal);
  if (shipping) shipping.textContent = money.format(summary.shipping);
  if (tax) tax.textContent = money.format(summary.tax);
  if (total) total.textContent = money.format(summary.total);
}

function bindCartPage() {
  const itemsContainer = document.getElementById("cart-items");
  const clearButton = document.getElementById("clear-cart");
  if (!itemsContainer) return;

  itemsContainer.addEventListener("click", async (event) => {
    const plus = event.target.closest(".js-plus");
    const minus = event.target.closest(".js-minus");
    const remove = event.target.closest(".js-remove");

    if (!plus && !minus && !remove) {
      return;
    }

    const id = Number((plus || minus || remove).dataset.id);
    if (!Number.isFinite(id)) {
      return;
    }

    const cart = loadCart();
    const row = cart.find((item) => item.id === id);
    const currentQty = row ? row.quantity : 0;

    if (plus) {
      setCartQuantity(id, currentQty + 1);
    } else if (minus) {
      setCartQuantity(id, currentQty - 1);
    } else if (remove) {
      setCartQuantity(id, 0);
    }
    await renderCartPage();
  });

  clearButton?.addEventListener("click", async () => {
    saveCart([]);
    updateCartCountBadges();
    await renderCartPage();
  });
}

async function renderCheckoutSummary() {
  const summaryElement = document.getElementById("checkout-summary");
  if (!summaryElement) return;

  try {
    const summary = await fetchCartPreview();
    if (!summary.items.length) {
      summaryElement.innerHTML = "<p>لا توجد عناصر في السلة.</p>";
      return;
    }

    summaryElement.innerHTML = `
      ${summary.items
        .map(
          (item) =>
            `<p class="cart-total-line"><span>${item.name} × ${item.quantity}</span><span>${money.format(
              item.lineTotal
            )}</span></p>`
        )
        .join("")}
      <hr />
      <p class="cart-total-line"><span>المجموع الفرعي</span><span>${money.format(summary.subtotal)}</span></p>
      <p class="cart-total-line"><span>الشحن</span><span>${money.format(summary.shipping)}</span></p>
      <p class="cart-total-line"><span>الضريبة</span><span>${money.format(summary.tax)}</span></p>
      <p class="cart-total-line total"><span>الإجمالي</span><span>${money.format(summary.total)}</span></p>
    `;
  } catch {
    summaryElement.innerHTML = "<p>تعذر تحميل ملخص الطلب.</p>";
  }
}

function bindCheckoutPage() {
  const submitOrder = document.getElementById("submit-order");
  const form = document.getElementById("checkout-form");
  const message = document.getElementById("checkout-message");
  if (!submitOrder || !form || !message) return;

  submitOrder.addEventListener("click", async () => {
    const cart = loadCart();
    if (!cart.length) {
      message.textContent = "السلة فارغة.";
      return;
    }

    const formData = new FormData(form);
    const customer = {
      fullName: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      city: String(formData.get("city") || "").trim(),
      address: String(formData.get("address") || "").trim(),
      paymentMethod: String(formData.get("paymentMethod") || "").trim(),
    };

    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer, items: cart }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "فشل إنشاء الطلب." }));
      message.textContent = error.message || "فشل إنشاء الطلب.";
      return;
    }

    const result = await response.json();
    message.textContent = `تم إنشاء الطلب بنجاح. رقم الطلب: ${result.orderId}`;
    saveCart([]);
    updateCartCountBadges();
    form.reset();
    await renderCheckoutSummary();
  });
}

function bindContactPage() {
  const form = document.getElementById("contact-form");
  const message = document.getElementById("contact-message");
  if (!form || !message) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const payload = {
      fullName: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      subject: "",
      message: String(formData.get("message") || "").trim(),
    };

    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      message.textContent = "تعذر إرسال الرسالة الآن.";
      return;
    }

    message.textContent = "تم إرسال رسالتك بنجاح.";
    form.reset();
  });
}

async function boot() {
  const path = window.location.pathname;
  updateCartCountBadges();

  if (path === "/") {
    await initHomePage();
    return;
  }

  if (path.startsWith("/product/")) {
    await initProductPage();
    return;
  }

  if (path === "/cart") {
    bindCartPage();
    await renderCartPage();
    return;
  }

  if (path === "/checkout") {
    bindCheckoutPage();
    await renderCheckoutSummary();
    return;
  }

  if (path === "/contact") {
    bindContactPage();
  }
}

boot().catch(() => {
  const root = document.getElementById("app");
  if (root) {
    root.innerHTML = "<p>حدث خطأ أثناء تحميل الصفحة.</p>";
  }
});
