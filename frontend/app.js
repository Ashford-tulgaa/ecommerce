// Keep the information currently shown in the page. The server saves accounts and basket data.
const state = {
  products: [],
  cart: { items: [], subtotalCents: 0, itemCount: 0 },
  user: null,
  authMode: "login",
  toastTimer: null
};

const $ = (selector) => document.querySelector(selector);
const gridByBrand = {
  Apple: $("#apple-grid"),
  Samsung: $("#samsung-grid"),
  Microsoft: $("#microsoft-grid")
};
const authDialog = $("#auth-dialog");
const authForm = $("#auth-form");
const productDialog = $("#product-dialog");
const productDialogContent = $("#product-dialog-content");
const bagPanel = $("#bag-panel");
const accountPanel = $("#account-panel");
const overlay = $("#overlay");
const toast = $("#toast");

const formatMoney = (cents) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
}).format(cents / 100);

function createSalePrices(salePriceCents, originalPriceCents, className) {
  const prices = document.createElement("span");
  prices.className = className;

  const salePrice = document.createElement("strong");
  salePrice.className = "sale-price";
  salePrice.textContent = formatMoney(salePriceCents);

  prices.append(salePrice);
  if (Number.isSafeInteger(originalPriceCents) && originalPriceCents > salePriceCents) {
    const originalPrice = document.createElement("s");
    originalPrice.className = "original-price";
    originalPrice.textContent = formatMoney(originalPriceCents);
    prices.append(originalPrice);
  }
  return prices;
}

function getDiscountPercent(product) {
  return Number.isFinite(product.discountPercent) &&
    product.discountPercent > 0 &&
    Number.isSafeInteger(product.originalPriceCents) &&
    product.originalPriceCents > product.priceCents
    ? product.discountPercent
    : 0;
}

// Send a request to Express and turn server errors into readable messages.
async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function updateAccountButton() {
  const button = $("#account-button");
  button.textContent = state.user ? `Hi, ${state.user.name.split(" ")[0]}` : "Sign in";
  button.setAttribute("aria-label", state.user ? `Open account menu for ${state.user.name}` : "Sign in or create an account");
  $("#account-name").textContent = state.user ? state.user.name : "";
}

// Show the selected product's image, information, and purchase buttons.
function showProductDetails(product) {
  const layout = document.createElement("div");
  layout.className = "product-detail-layout";

  const visual = document.createElement("div");
  visual.className = "product-detail-visual";
  const image = document.createElement("img");
  image.className = "product-detail-image";
  image.src = product.imageUrl;
  image.alt = product.name;
  visual.append(image);

  const details = document.createElement("div");
  details.className = "product-detail-copy";
  const category = document.createElement("p");
  category.className = "eyebrow";
  category.textContent = `${product.badge} · ${product.category}`;
  const name = document.createElement("h2");
  name.id = "product-dialog-title";
  name.textContent = product.name;
  const description = document.createElement("p");
  description.className = "product-detail-description";
  description.textContent = product.description;
  const prices = createSalePrices(
    product.priceCents,
    product.originalPriceCents,
    "product-detail-prices"
  );
  const discountPercent = getDiscountPercent(product);
  if (discountPercent) {
    const saleLabel = document.createElement("p");
    saleLabel.className = "product-detail-sale-label";
    saleLabel.textContent = `${discountPercent}% off in our Christmas + Black Friday sale`;
    details.append(category, name, description, prices, saleLabel);
  } else {
    details.append(category, name, description, prices);
  }

  const specifications = document.createElement("ul");
  specifications.className = "product-specifications";
  product.specifications.forEach((specification) => {
    const item = document.createElement("li");
    const label = document.createElement("strong");
    label.textContent = specification.label;
    const value = document.createElement("span");
    value.textContent = specification.value;
    item.append(label, value);
    specifications.append(item);
  });

  const source = product.specificationSourceUrl ? document.createElement("a") : null;
  if (source) {
    source.className = "specification-source";
    source.href = product.specificationSourceUrl;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "View manufacturer specifications";
  }

  const error = document.createElement("p");
  error.className = "form-error product-action-error";
  error.setAttribute("role", "alert");
  const actions = document.createElement("div");
  actions.className = "product-detail-actions";
  const buyNow = document.createElement("button");
  buyNow.className = "button button-dark full-button";
  buyNow.type = "button";
  buyNow.textContent = "Buy now";
  const addToBag = document.createElement("button");
  addToBag.className = "button button-secondary full-button";
  addToBag.type = "button";
  addToBag.textContent = "Add to basket";
  const purchaseButtons = [buyNow, addToBag];
  buyNow.addEventListener("click", () => addProductToBag(product, true, error, purchaseButtons));
  addToBag.addEventListener("click", () => addProductToBag(product, false, error, purchaseButtons));
  actions.append(buyNow, addToBag);
  details.append(specifications);
  if (source) details.append(source);
  details.append(error, actions);
  layout.append(visual, details);

  productDialogContent.replaceChildren(layout);
  productDialog.showModal();
}

// Add one item, then either open checkout or leave the shopper in the catalogue.
async function addProductToBag(product, buyNow, error, buttons) {
  buttons.forEach((button) => {
    button.disabled = true;
  });
  error.textContent = "";
  try {
    await request("/api/cart", {
      method: "POST",
      body: JSON.stringify({ productId: product.id })
    });
    await refreshCart();
    productDialog.close();
    if (buyNow) {
      setBagOpen(true);
      showCheckout();
    } else {
      showToast(`${product.name} added to your bag.`);
    }
  } catch (requestError) {
    error.textContent = requestError.message;
  } finally {
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
}

// Turn one product from SQLite into a card the shopper can see and use.
function renderProduct(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const imageWrap = document.createElement("div");
  imageWrap.className = "product-image-wrap";
  const imageButton = document.createElement("button");
  imageButton.className = "product-image-button";
  imageButton.type = "button";
  imageButton.setAttribute("aria-label", `View details for ${product.name}`);
  imageButton.addEventListener("click", () => showProductDetails(product));
  const image = document.createElement("img");
  image.className = "product-image";
  image.src = product.imageUrl;
  image.alt = product.name;
  image.loading = "lazy";
  imageButton.append(image);
  imageWrap.append(imageButton);

  const badge = document.createElement("span");
  badge.className = "product-badge";
  badge.textContent = `${product.badge} · ${product.category}`;
  const saleBadge = document.createElement("span");
  saleBadge.className = "sale-badge";
  const discountPercent = getDiscountPercent(product);
  if (discountPercent) {
    saleBadge.textContent = `${discountPercent}% OFF`;
    imageWrap.append(badge, saleBadge);
  } else {
    imageWrap.append(badge);
  }

  const info = document.createElement("div");
  info.className = "product-info";
  const name = document.createElement("h3");
  const nameButton = document.createElement("button");
  nameButton.className = "product-name-button";
  nameButton.type = "button";
  nameButton.textContent = product.name;
  nameButton.addEventListener("click", () => showProductDetails(product));
  name.append(nameButton);
  const description = document.createElement("p");
  description.className = "product-description";
  description.textContent = product.description;
  const prices = createSalePrices(product.priceCents, product.originalPriceCents, "product-prices");
  info.append(name, description, prices);

  const addButton = document.createElement("button");
  addButton.className = "add-button";
  addButton.type = "button";
  addButton.textContent = "Add to bag  +";
  addButton.addEventListener("click", async () => {
    addButton.disabled = true;
    try {
      await request("/api/cart", {
        method: "POST",
        body: JSON.stringify({ productId: product.id })
      });
      await refreshCart();
      showToast(`${product.name} added to your bag.`);
    } catch (error) {
      showToast(error.message);
    } finally {
      addButton.disabled = false;
    }
  });

  card.append(imageWrap, info, addButton);
  return card;
}

// Put each product in the section matching its brand.
function renderProducts() {
  const counts = { Apple: 0, Samsung: 0, Microsoft: 0 };
  Object.values(gridByBrand).forEach((grid) => grid.replaceChildren());
  state.products.forEach((product) => {
    const grid = gridByBrand[product.badge];
    if (!grid) return;
    grid.append(renderProduct(product));
    counts[product.badge] += 1;
  });
  $("#apple-count").textContent = `${String(counts.Apple).padStart(2, "0")} products`;
  $("#samsung-count").textContent = `${String(counts.Samsung).padStart(2, "0")} products`;
  $("#microsoft-count").textContent = `${String(counts.Microsoft).padStart(2, "0")} products`;
}

// Ask the server for the latest basket, then redraw its count and contents.
async function refreshCart() {
  state.cart = await request("/api/cart");
  $("#bag-count").textContent = String(state.cart.itemCount);
  $("#bag-title-count").textContent = `(${state.cart.itemCount})`;
  renderBag();
}

// Build the basket from server data so its prices and totals stay accurate.
function renderBag() {
  const content = $("#bag-content");
  const footer = $("#bag-footer");
  bagPanel.classList.remove("checkout-open");
  content.replaceChildren();
  footer.replaceChildren();

  if (state.cart.items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-bag";
    empty.textContent = "Your bag is empty. Explore the collection to find your next device.";
    content.append(empty);
    return;
  }

  state.cart.items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "bag-item";
    const image = document.createElement("img");
    image.src = item.imageUrl;
    image.alt = item.name;
    const details = document.createElement("div");
    details.className = "bag-item-info";
    const name = document.createElement("h3");
    name.textContent = item.name;
    const category = document.createElement("p");
    category.textContent = `${item.badge} · ${item.category}`;

    const quantity = document.createElement("div");
    quantity.className = "quantity-control";
    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.textContent = "−";
    decrease.setAttribute("aria-label", `Decrease ${item.name} quantity`);
    decrease.addEventListener("click", () => changeQuantity(item.id, item.quantity - 1));
    const quantityValue = document.createElement("span");
    quantityValue.textContent = String(item.quantity);
    const increase = document.createElement("button");
    increase.type = "button";
    increase.textContent = "+";
    increase.disabled = item.quantity >= 10;
    increase.setAttribute("aria-label", `Increase ${item.name} quantity`);
    increase.addEventListener("click", () => changeQuantity(item.id, item.quantity + 1));
    quantity.append(decrease, quantityValue, increase);
    details.append(name, category, quantity);

    const side = document.createElement("div");
    side.className = "bag-item-side";
    const total = document.createElement("strong");
    total.className = "bag-item-sale-total";
    total.textContent = formatMoney(item.lineTotalCents);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-item";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => changeQuantity(item.id, 0));
    side.append(total);
    if (Number.isSafeInteger(item.originalPriceCents) && item.originalPriceCents > item.priceCents) {
      const originalTotal = document.createElement("s");
      originalTotal.className = "bag-item-original-total";
      originalTotal.textContent = formatMoney(item.originalPriceCents * item.quantity);
      side.append(originalTotal);
    }
    side.append(remove);
    row.append(image, details, side);
    content.append(row);
  });

  const subtotal = document.createElement("div");
  subtotal.className = "subtotal-row";
  const label = document.createElement("span");
  label.textContent = "Subtotal";
  const amount = document.createElement("strong");
  amount.textContent = formatMoney(state.cart.subtotalCents);
  subtotal.append(label, amount);

  let savings = null;
  if (Number.isFinite(state.cart.savingsCents) && state.cart.savingsCents > 0) {
    savings = document.createElement("div");
    savings.className = "savings-row";
    const savingsLabel = document.createElement("span");
    savingsLabel.textContent = "Christmas + Black Friday savings";
    const savingsAmount = document.createElement("strong");
    savingsAmount.textContent = `−${formatMoney(state.cart.savingsCents)}`;
    savings.append(savingsLabel, savingsAmount);
  }

  const shipping = document.createElement("p");
  shipping.className = "shipping-note";
  shipping.textContent = state.cart.subtotalCents >= 7500
    ? "Free shipping applies to this order."
    : `Add ${formatMoney(7500 - state.cart.subtotalCents)} for free shipping.`;
  const checkout = document.createElement("button");
  checkout.className = "button button-dark full-button";
  checkout.type = "button";
  checkout.textContent = "Continue to checkout";
  checkout.addEventListener("click", showCheckout);
  footer.append(subtotal);
  if (savings) footer.append(savings);
  footer.append(shipping, checkout);
}

// A quantity of zero means the shopper wants to remove that product.
async function changeQuantity(productId, quantity) {
  try {
    await request(`/api/cart/${productId}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity })
    });
    await refreshCart();
  } catch (error) {
    showToast(error.message);
  }
}

// Show or hide the basket panel without changing what's in the basket.
function setBagOpen(open) {
  if (open) {
    accountPanel.classList.remove("open");
    accountPanel.setAttribute("aria-hidden", "true");
    $("#account-button").setAttribute("aria-expanded", "false");
  }
  bagPanel.classList.toggle("open", open);
  bagPanel.setAttribute("aria-hidden", String(!open));
  overlay.hidden = !open;
  requestAnimationFrame(() => overlay.classList.toggle("visible", open));
  document.body.classList.toggle("no-scroll", open);
}

// Show or hide the signed-in user's account sidebar.
function setAccountOpen(open) {
  if (open) {
    bagPanel.classList.remove("open");
    bagPanel.setAttribute("aria-hidden", "true");
  }
  accountPanel.classList.toggle("open", open);
  accountPanel.setAttribute("aria-hidden", String(!open));
  $("#account-button").setAttribute("aria-expanded", String(open));
  overlay.hidden = !open;
  requestAnimationFrame(() => overlay.classList.toggle("visible", open));
  document.body.classList.toggle("no-scroll", open);
}

// Only signed-in shoppers can place an order, so ask them to sign in first.
function showCheckout() {
  if (!state.user) {
    openAuth("login");
    showToast("Sign in to complete your order.");
    return;
  }
  const content = $("#bag-content");
  const footer = $("#bag-footer");
  content.replaceChildren();
  footer.replaceChildren();
  bagPanel.classList.add("checkout-open");
  const form = document.createElement("form");
  form.className = "checkout-form";
  form.innerHTML = `
    <h3>Delivery details</h3>
    <div class="checkout-fields">
      <label>Full name<input name="customerName" autocomplete="name" required maxlength="120"></label>
      <label>Street address<input name="address" autocomplete="street-address" required maxlength="120"></label>
      <label>City<input name="city" autocomplete="address-level2" required maxlength="120"></label>
      <label>Postal code<input name="postalCode" autocomplete="postal-code" required maxlength="120"></label>
    </div>
    <p class="form-error" role="alert"></p>
    ${Number.isFinite(state.cart.savingsCents) && state.cart.savingsCents > 0
      ? `<p class="checkout-sale-note">15% Christmas + Black Friday discount applied: ${formatMoney(state.cart.savingsCents)} saved.</p>`
      : ""}
    <button class="button button-dark full-button" type="submit">Place order · ${formatMoney(state.cart.subtotalCents)}</button>
    <button class="text-button back-to-bag" type="button">← Back to bag</button>
  `;
  form.addEventListener("submit", placeOrder);
  form.querySelector(".back-to-bag").addEventListener("click", () => renderBag());
  content.append(form);
  form.querySelector("input").focus();
}

// Send the delivery form to the server; the server checks the basket and saves the order.
async function placeOrder(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const error = form.querySelector(".form-error");
  submit.disabled = true;
  error.textContent = "";
  try {
    const details = Object.fromEntries(new FormData(form).entries());
    const result = await request("/api/checkout", {
      method: "POST",
      body: JSON.stringify(details)
    });
    await refreshCart();
    const confirmation = document.createElement("p");
    confirmation.className = "order-confirmation";
    confirmation.textContent = `Order #${result.orderId} confirmed. Thank you for shopping at Ashford Tech Store.`;
    $("#bag-content").replaceChildren(confirmation);
    $("#bag-footer").replaceChildren();
    bagPanel.classList.remove("checkout-open");
  } catch (requestError) {
    error.textContent = requestError.message;
    submit.disabled = false;
  }
}

// Use one form for both creating an account and signing in.
function openAuth(mode) {
  state.authMode = mode;
  const registering = mode === "register";
  $("#auth-title").textContent = registering ? "Create your account." : "Welcome back.";
  $("#auth-description").textContent = registering
    ? "Create an account to continue to checkout."
    : "Sign in to continue to checkout.";
  $("#name-field").hidden = !registering;
  $("#name-field").querySelector("input").required = registering;
  authForm.elements.password.autocomplete = registering ? "new-password" : "current-password";
  $("#auth-submit").textContent = registering ? "Create account" : "Sign in";
  $("#auth-switch-copy").textContent = registering ? "Already registered?" : "New here?";
  $("#auth-switch").textContent = registering ? "Sign in" : "Create an account";
  $("#auth-error").textContent = "";
  authForm.reset();
  authDialog.showModal();
  authForm.elements[registering ? "name" : "email"].focus();
}

// Send the form to the matching register or login API route.
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = $("#auth-submit");
  const error = $("#auth-error");
  const body = Object.fromEntries(new FormData(authForm).entries());
  submit.disabled = true;
  error.textContent = "";
  try {
    const result = await request(`/api/auth/${state.authMode}`, {
      method: "POST",
      body: JSON.stringify(body)
    });
    state.user = result.user;
    updateAccountButton();
    authDialog.close();
    showToast(state.authMode === "register" ? "Welcome to Ashford Tech Store." : "You’re signed in.");
    if (state.cart.items.length > 0) {
      setBagOpen(true);
      showCheckout();
    }
  } catch (requestError) {
    error.textContent = requestError.message;
  } finally {
    submit.disabled = false;
  }
});

$("#auth-switch").addEventListener("click", () => {
  openAuth(state.authMode === "login" ? "register" : "login");
});
$("#close-auth").addEventListener("click", () => authDialog.close());
$("#close-product-dialog").addEventListener("click", () => productDialog.close());
productDialog.addEventListener("click", (event) => {
  if (event.target === productDialog) productDialog.close();
});
$("#account-button").addEventListener("click", () => {
  if (!state.user) {
    openAuth("login");
    return;
  }
  setAccountOpen(!accountPanel.classList.contains("open"));
});
$("#close-account").addEventListener("click", () => setAccountOpen(false));
$("#logout-button").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await request("/api/auth/logout", { method: "POST" });
    state.user = null;
    updateAccountButton();
    setAccountOpen(false);
    showToast("You’ve signed out.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});
$("#bag-button").addEventListener("click", async () => {
  try {
    await refreshCart();
    setBagOpen(true);
  } catch (error) {
    showToast(error.message);
  }
});
$("#close-bag").addEventListener("click", () => setBagOpen(false));
overlay.addEventListener("click", () => {
  setBagOpen(false);
  setAccountOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setBagOpen(false);
    setAccountOpen(false);
  }
});

// Load the catalogue and saved account/basket details when the page first opens.
async function init() {
  try {
    const [products, account] = await Promise.all([
      request("/api/products"),
      request("/api/me")
    ]);
    state.products = products;
    state.user = account.user;
    renderProducts();
    updateAccountButton();
    await refreshCart();
  } catch (error) {
    Object.values(gridByBrand).forEach((grid) => grid.replaceChildren());
    $("#catalogue-error").hidden = false;
    $("#catalogue-error").textContent = `Could not load the catalogue. Make sure the server is running, then refresh. ${error.message}`;
  }
}

init();
