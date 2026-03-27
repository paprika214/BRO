const express = require("express");
const fs = require("node:fs");
const path = require("node:path");

const app = express();
const port = process.env.PORT || 3000;

const publicDir = path.join(__dirname, "..", "public");
const dataDir = path.join(__dirname, "..", "data");
const productsPath = path.join(dataDir, "products.json");
const ordersPath = path.join(dataDir, "orders.json");
const messagesPath = path.join(dataDir, "messages.json");

app.use(express.json());
app.use(express.static(publicDir));

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(filePath, payload) {
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
}

function getProducts() {
  return readJson(productsPath, []);
}

function getCartFromRequest(req) {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  return items
    .map((item) => ({
      id: Number(item.id ?? item.productId),
      quantity: Math.max(1, Number(item.quantity || 1)),
    }))
    .filter((item) => Number.isFinite(item.id));
}

function calculateOrder(items, products) {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines = [];
  let subtotal = 0;

  for (const item of items) {
    const product = productMap.get(item.id);
    if (!product) {
      continue;
    }

    const lineTotal = product.price * item.quantity;
    subtotal += lineTotal;
    lines.push({
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.image,
      quantity: item.quantity,
      unitPrice: product.price,
      lineTotal,
    });
  }

  const shipping = subtotal >= 200 ? 0 : 20;
  const tax = Number((subtotal * 0.15).toFixed(2));
  const total = Number((subtotal + shipping + tax).toFixed(2));

  return {
    items: lines,
    subtotal: Number(subtotal.toFixed(2)),
    shipping,
    tax,
    total,
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/products", (_req, res) => {
  res.json(getProducts());
});

app.get("/api/products/:slug", (req, res) => {
  const product = getProducts().find((entry) => entry.slug === req.params.slug);
  if (!product) {
    return res.status(404).json({ message: "Product not found" });
  }
  return res.json(product);
});

app.post("/api/cart/preview", (req, res) => {
  const products = getProducts();
  const cartItems = getCartFromRequest(req);
  return res.json(calculateOrder(cartItems, products));
});

app.post("/api/orders", (req, res) => {
  const customer = req.body?.customer || {};
  const required = ["fullName", "email", "phone", "address", "city"];
  const missing = required.find((field) => !String(customer[field] || "").trim());

  if (missing) {
    return res.status(400).json({ message: `Missing customer field: ${missing}` });
  }

  const products = getProducts();
  const cartItems = getCartFromRequest(req);
  const summary = calculateOrder(cartItems, products);

  if (summary.items.length === 0) {
    return res.status(400).json({ message: "Cart is empty" });
  }

  const orders = readJson(ordersPath, []);
  const order = {
    id: Date.now(),
    createdAt: new Date().toISOString(),
    customer,
    ...summary,
    status: "new",
  };
  orders.push(order);
  writeJson(ordersPath, orders);

  return res.status(201).json({
    message: "Order submitted successfully",
    orderId: order.id,
  });
});

app.post("/api/contact", (req, res) => {
  const payload = req.body || {};
  const fullName = String(payload.fullName || "").trim();
  const email = String(payload.email || "").trim();
  const subject = String(payload.subject || "").trim();
  const message = String(payload.message || "").trim();

  if (!fullName || !email || !message) {
    return res.status(400).json({ message: "Name, email and message are required" });
  }

  const messages = readJson(messagesPath, []);
  messages.push({
    id: Date.now(),
    createdAt: new Date().toISOString(),
    fullName,
    email,
    subject,
    message,
  });
  writeJson(messagesPath, messages);

  return res.status(201).json({ message: "Message sent successfully" });
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.get("/product/:slug", (_req, res) => {
  res.sendFile(path.join(publicDir, "product.html"));
});

app.get("/cart", (_req, res) => {
  res.sendFile(path.join(publicDir, "cart.html"));
});

app.get("/checkout", (_req, res) => {
  res.sendFile(path.join(publicDir, "checkout.html"));
});

app.get("/contact", (_req, res) => {
  res.sendFile(path.join(publicDir, "contact.html"));
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Independent store running on http://localhost:${port}`);
});
