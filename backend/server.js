const path = require("node:path");
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const db = require("ashford-tech-store-database");

// Express serves both the API and the static files in frontend/.
const app = express();
const port = Number(process.env.PORT) || 3000;
const sessionSecret = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === "production" && !sessionSecret) {
  throw new Error("SESSION_SECRET must be set in production.");
}

app.disable("x-powered-by");
// Allow common local development addresses if the frontend is served separately.
const configuredOrigins = process.env.FRONTEND_ORIGIN
  ? process.env.FRONTEND_ORIGIN.split(",").map((origin) => origin.trim())
  : [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:5501",
    "http://127.0.0.1:5501",
    "http://localhost:5173",
    "http://127.0.0.1:5173"
  ];
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || configuredOrigins.includes(origin)),
  credentials: true
}));
app.use(express.json({ limit: "20kb" }));
// The browser gets a session cookie so the server can remember its user and basket.
app.use(session({
  name: "ashford-tech-store.sid",
  secret: sessionSecret || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24
  }
}));

// Pass errors from async route handlers to Express's error handler.
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

// Give the browser friendly names instead of SQLite's underscore_style column names.
const publicProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  description: row.description,
  priceCents: row.sale_price_cents,
  originalPriceCents: row.price_cents,
  discountPercent: row.price_cents > 0
    ? Math.round((row.price_cents - row.sale_price_cents) * 100 / row.price_cents)
    : 0,
  imageUrl: row.image_url,
  badge: row.badge,
  imageAuthor: row.image_author,
  imageLicense: row.image_license,
  imageLicenseUrl: row.image_license_url,
  imageSourceUrl: row.image_source_url,
  specifications: JSON.parse(row.specifications_json),
  specificationSourceUrl: row.specification_source_url
});

// Block checkout unless this browser has signed in.
const requireUser = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please log in to continue." });
  }
  next();
};

// Give a newly signed-in user a fresh session, while keeping their current basket.
const setUserSession = (req, userId) => new Promise((resolve, reject) => {
  const cart = req.session.cart;
  req.session.regenerate((error) => {
    if (error) return reject(error);
    req.session.userId = userId;
    if (cart) req.session.cart = cart;
    req.session.save((saveError) => saveError ? reject(saveError) : resolve());
  });
});

// Send the product catalogue from SQLite to the browser.
app.get("/api/products", (req, res) => {
  const rows = db.prepare("SELECT * FROM products ORDER BY id").all();
  res.json(rows.map(publicProduct));
});

app.get("/api/me", (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(req.session.userId);
  if (!user) {
    req.session.userId = null;
    return res.json({ user: null });
  }
  res.json({ user });
});

// Check the registration form, hash the password, then create the account.
app.post("/api/auth/register", asyncHandler(async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ error: "Please enter a name between 2 and 80 characters." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: "Your password must be between 8 and 72 characters." });
  }
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    return res.status(409).json({ error: "An account with that email already exists." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let result;
  try {
    result = db.prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
      .run(name, email, passwordHash);
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "An account with that email already exists." });
    }
    throw error;
  }

  await setUserSession(req, Number(result.lastInsertRowid));
  res.status(201).json({ user: { id: Number(result.lastInsertRowid), name, email } });
}));

// Compare the submitted password with the saved hash; never save plain passwords.
app.post("/api/auth/login", asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const user = db.prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?").get(email);

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }

  await setUserSession(req, user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
}));

app.post("/api/auth/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("ashford-tech-store.sid", { httpOnly: true, sameSite: "lax" });
    res.json({ ok: true });
  });
});

// Basket contents live in this browser's session; product prices come from SQLite.
app.get("/api/cart", (req, res) => {
  const cart = req.session.cart || {};
  const ids = Object.keys(cart).map(Number).filter(Number.isInteger);
  if (ids.length === 0) {
    return res.json({
      items: [],
      subtotalCents: 0,
      originalSubtotalCents: 0,
      savingsCents: 0,
      itemCount: 0
    });
  }

  const placeholders = ids.map(() => "?").join(",");
  const rows = db.prepare(`SELECT * FROM products WHERE id IN (${placeholders})`).all(...ids);
  const items = rows.map((row) => ({
    ...publicProduct(row),
    quantity: cart[row.id],
    lineTotalCents: row.sale_price_cents * cart[row.id]
  }));
  const subtotalCents = items.reduce((total, item) => total + item.lineTotalCents, 0);
  const originalSubtotalCents = items.reduce(
    (total, item) => total + item.originalPriceCents * item.quantity,
    0
  );
  res.json({
    items,
    subtotalCents,
    originalSubtotalCents,
    savingsCents: originalSubtotalCents - subtotalCents,
    itemCount: items.reduce((total, item) => total + item.quantity, 0)
  });
});

app.post("/api/cart", (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Number(req.body.quantity || 1);
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
  if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    return res.status(400).json({ error: "Choose a valid product and quantity (1–10)." });
  }
  const cart = { ...(req.session.cart || {}) };
  cart[productId] = Math.min(10, (cart[productId] || 0) + quantity);
  req.session.cart = cart;
  res.json({ ok: true });
});

app.patch("/api/cart/:productId", (req, res) => {
  const productId = Number(req.params.productId);
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 0 || quantity > 10) {
    return res.status(400).json({ error: "Choose a valid quantity (0–10)." });
  }
  const cart = { ...(req.session.cart || {}) };
  if (quantity === 0) delete cart[productId];
  else cart[productId] = quantity;
  req.session.cart = cart;
  res.json({ ok: true });
});

app.delete("/api/cart/:productId", (req, res) => {
  const cart = { ...(req.session.cart || {}) };
  delete cart[Number(req.params.productId)];
  req.session.cart = cart;
  res.json({ ok: true });
});

// Save the order and all its products together, or save none of them if one step fails.
app.post("/api/checkout", requireUser, (req, res) => {
  const customerName = typeof req.body.customerName === "string" ? req.body.customerName.trim() : "";
  const address = typeof req.body.address === "string" ? req.body.address.trim() : "";
  const city = typeof req.body.city === "string" ? req.body.city.trim() : "";
  const postalCode = typeof req.body.postalCode === "string" ? req.body.postalCode.trim() : "";
  if ([customerName, address, city, postalCode].some((value) => !value || value.length > 120)) {
    return res.status(400).json({ error: "Please complete all delivery details." });
  }

  const cart = req.session.cart || {};
  const entries = Object.entries(cart)
    .map(([id, quantity]) => ({ id: Number(id), quantity: Number(quantity) }))
    .filter((item) => Number.isInteger(item.id) && Number.isInteger(item.quantity) && item.quantity > 0);
  if (entries.length === 0) return res.status(400).json({ error: "Your basket is empty." });

  const orderTransaction = db.transaction(() => {
    const products = entries.map(({ id, quantity }) => {
      const product = db.prepare(`
        SELECT id, name, sale_price_cents AS price_cents
        FROM products
        WHERE id = ?
      `).get(id);
      if (!product) throw new Error("A product in your basket is no longer available.");
      return { ...product, quantity };
    });
    const totalCents = products.reduce((sum, product) => sum + product.price_cents * product.quantity, 0);
    const order = db.prepare(`
      INSERT INTO orders (user_id, customer_name, address, city, postal_code, total_cents)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.session.userId, customerName, address, city, postalCode, totalCents);
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);
    products.forEach((product) => {
      insertItem.run(Number(order.lastInsertRowid), product.id, product.name, product.price_cents, product.quantity);
    });
    return { orderId: Number(order.lastInsertRowid), totalCents };
  });

  try {
    const order = orderTransaction();
    req.session.cart = {};
    res.status(201).json(order);
  } catch (error) {
    if (error.message === "A product in your basket is no longer available.") {
      return res.status(409).json({ error: error.message });
    }
    throw error;
  }
});

// Send index.html, CSS, and JavaScript from frontend/ for normal browser page requests.
app.use(express.static(path.join(__dirname, "..", "frontend")));
app.use((req, res) => res.status(404).json({ error: "API endpoint not found." }));

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

app.listen(port, () => {
  console.log(`Ashford Tech Store is running at http://localhost:${port}`);
});
