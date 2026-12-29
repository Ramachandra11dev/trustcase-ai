// ShopNova Demo E-Commerce App
// Controlled intentional defects are read from /api/config (backed by bug_config.json).

const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem("shopnova_cart") || "[]"),
  user: JSON.parse(localStorage.getItem("shopnova_user") || "null"),
  bugs: {
    broken_offers_link: true,
    incorrect_cart_total: true,
    broken_search_results: true,
    weak_register_validation: true,
  },
  searchQuery: "",
};

function saveCart() {
  localStorage.setItem("shopnova_cart", JSON.stringify(state.cart));
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const el = document.getElementById("cart-count");
  if (el) el.textContent = String(count);
}

function updateNavAuth() {
  const link = document.getElementById("nav-auth-link");
  const reg = document.getElementById("nav-register-link");
  if (!link) return;
  if (state.user) {
    link.textContent = `Account (${state.user.name})`;
    link.setAttribute("href", "/products");
    if (reg) reg.style.display = "none";
  } else {
    link.textContent = "Login";
    link.setAttribute("href", "/login");
    if (reg) reg.style.display = "inline-block";
  }
}

function navigate(path) {
  if (window.location.pathname !== path) {
    window.history.pushState({}, "", path);
  }
  render();
}

function addToCart(productId, qty = 1) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;
  const existing = state.cart.find((item) => item.id === productId);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ id: product.id, name: product.name, price: product.price, qty });
  }
  saveCart();
}

function renderHome(app) {
  const featured = state.products.slice(0, 3);
  app.innerHTML = `
    <section class="hero">
      <h1>Modern Gear for Everyday Life</h1>
      <p>ShopNova is a clean demo online store with accounts, search, product details, cart, and synthetic checkout built for autonomous QA testing with TRUSTCASE AI.</p>
      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <a href="/products" data-nav="/products" class="btn btn-primary">Browse Products</a>
        <a href="/login" data-nav="/login" class="btn btn-secondary">Customer Login</a>
      </div>
    </section>
    <h2 style="margin-bottom:16px;">Featured Products</h2>
    <div class="grid">
      ${featured
        .map(
          (p) => `
        <article class="card">
          <div class="product-thumb" style="background:${p.color}">${p.icon}</div>
          <span class="badge">${p.badge}</span>
          <h3 style="margin:4px 0 6px;">${p.name}</h3>
          <p class="muted" style="margin:0;">${p.description}</p>
          <div class="price">$${p.price.toFixed(2)}</div>
          <div style="display:flex; gap:8px;">
            <a href="/products/${p.id}" data-nav="/products/${p.id}" class="btn btn-secondary">View Details</a>
            <button type="button" class="btn btn-primary" data-add="${p.id}">Add to Cart</button>
          </div>
        </article>`
        )
        .join("")}
    </div>
  `;
}

function getFilteredProducts(query) {
  const q = query.trim().toLowerCase();
  if (!q) return state.products;

  // INTENTIONAL DEFECT 3: broken_search_results
  // When active, searching returns unrelated products (e.g., all items) instead of matching results.
  if (state.bugs.broken_search_results) {
    if (q.includes("nonexistent") || q.includes("laptop") || q.includes("xyz")) {
      return state.products.filter((p) => p.category === "Lifestyle");
    }
    return state.products;
  }

  return state.products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
  );
}

function renderProducts(app) {
  const filtered = getFilteredProducts(state.searchQuery);
  app.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
      <div>
        <h1 style="margin:0;">All Products</h1>
        <p class="muted" style="margin:4px 0 0;">Showing ${filtered.length} product(s)</p>
      </div>
    </div>
    <form id="search-form" class="search-bar" role="search">
      <label for="product-search" style="position:absolute; left:-9999px;">Search products</label>
      <input id="product-search" name="q" type="search" placeholder="Search products (e.g., laptop, headphones, watch)..." value="${state.searchQuery.replace(/"/g, "&quot;")}" />
      <button type="submit" class="btn btn-primary">Search</button>
      <button type="button" id="clear-search" class="btn btn-secondary">Clear</button>
    </form>
    <div id="search-results">
      ${
        filtered.length === 0
          ? `<div class="card"><p><strong>No products found</strong> matching "${state.searchQuery}".</p></div>`
          : `<div class="grid">
              ${filtered
                .map(
                  (p) => `
                <article class="card">
                  <div class="product-thumb" style="background:${p.color}">${p.icon}</div>
                  <span class="badge">${p.category}</span>
                  <h3 style="margin:4px 0 6px;">${p.name}</h3>
                  <p class="muted" style="margin:0;">${p.description}</p>
                  <div class="price">$${p.price.toFixed(2)}</div>
                  <div style="display:flex; gap:8px;">
                    <a href="/products/${p.id}" data-nav="/products/${p.id}" class="btn btn-secondary">Details</a>
                    <button type="button" class="btn btn-primary" data-add="${p.id}">Add to Cart</button>
                  </div>
                </article>`
                )
                .join("")}
            </div>`
      }
    </div>
  `;

  document.getElementById("search-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    state.searchQuery = document.getElementById("product-search").value || "";
    renderProducts(app);
  });
  document.getElementById("clear-search")?.addEventListener("click", () => {
    state.searchQuery = "";
    renderProducts(app);
  });
}

function renderProductDetail(app, productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) {
    app.innerHTML = `<div class="card"><h1>Product Not Found</h1><a href="/products" data-nav="/products" class="btn btn-primary">Back to Products</a></div>`;
    return;
  }
  app.innerHTML = `
    <a href="/products" data-nav="/products" class="muted" style="display:inline-block; margin-bottom:16px;">← Back to Products</a>
    <div class="card detail-layout">
      <div class="product-thumb" style="height:260px; font-size:3rem; background:${product.color}">${product.icon}</div>
      <div>
        <span class="badge">${product.category} · ${product.badge}</span>
        <h1 style="margin:6px 0;">${product.name}</h1>
        <p class="muted">Rating: ${product.rating}/5 · ${product.stock} in stock</p>
        <div class="price" style="font-size:1.8rem;">$${product.price.toFixed(2)}</div>
        <p style="line-height:1.6;">${product.description}</p>
        <div class="field" style="max-width:140px;">
          <label for="detail-qty">Quantity</label>
          <input id="detail-qty" type="number" min="1" max="10" value="1" />
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="detail-add-btn">Add to Cart</button>
          <a href="/cart" data-nav="/cart" class="btn btn-secondary">Go to Cart</a>
        </div>
        <div id="detail-feedback" style="margin-top:14px;"></div>
      </div>
    </div>
  `;
  document.getElementById("detail-add-btn")?.addEventListener("click", () => {
    const qty = Math.max(1, parseInt(document.getElementById("detail-qty").value || "1", 10));
    addToCart(product.id, qty);
    document.getElementById("detail-feedback").innerHTML = `<div class="alert alert-success">Added ${qty} × ${product.name} to your cart.</div>`;
  });
}

function renderCart(app) {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  // INTENTIONAL DEFECT 2: incorrect_cart_total
  // Shipping is advertised as Free Shipping ($0.00), yet total adds an erroneous $15.00 surcharge.
  const hiddenFee = state.bugs.incorrect_cart_total && subtotal > 0 ? 15.0 : 0.0;
  const total = subtotal + hiddenFee;

  app.innerHTML = `
    <h1>Shopping Cart</h1>
    ${
      state.cart.length === 0
        ? `<div class="card"><p class="muted">Your cart is currently empty.</p><a href="/products" data-nav="/products" class="btn btn-primary">Shop Products</a></div>`
        : `<div class="card">
            ${state.cart
              .map(
                (item) => `
              <div class="cart-row">
                <div>
                  <strong>${item.name}</strong>
                  <div class="muted">$${item.price.toFixed(2)} each × ${item.qty}</div>
                </div>
                <div style="display:flex; align-items:center; gap:14px;">
                  <strong>$${(item.price * item.qty).toFixed(2)}</strong>
                  <button type="button" class="btn btn-danger" data-remove="${item.id}">Remove</button>
                </div>
              </div>`
              )
              .join("")}
            <div class="summary-box">
              <div class="summary-line"><span>Subtotal</span><span id="cart-subtotal">$${subtotal.toFixed(2)}</span></div>
              <div class="summary-line"><span>Shipping</span><span>Free Shipping ($0.00)</span></div>
              <div class="summary-line"><span>Tax</span><span>$0.00</span></div>
              <div class="summary-line summary-total"><span>Total</span><span id="cart-total">$${total.toFixed(2)}</span></div>
              <div style="margin-top:16px; display:flex; gap:10px; justify-content:flex-end;">
                <a href="/checkout" data-nav="/checkout" class="btn btn-primary">Proceed to Checkout</a>
              </div>
            </div>
          </div>`
    }
  `;

  app.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.getAttribute("data-remove"));
      state.cart = state.cart.filter((i) => i.id !== id);
      saveCart();
      renderCart(app);
    });
  });
}

function renderCheckout(app) {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = subtotal + (state.bugs.incorrect_cart_total && subtotal > 0 ? 15.0 : 0.0);
  app.innerHTML = `
    <div class="card form-card" style="max-width:560px;">
      <h1>Synthetic Checkout</h1>
      <div class="alert alert-info">Demo mode: No real payments are collected and no orders are shipped.</div>
      <div id="checkout-feedback"></div>
      <form id="checkout-form">
        <div class="field">
          <label for="checkout-name">Full Name</label>
          <input id="checkout-name" name="fullName" type="text" placeholder="Alex Demo" required />
        </div>
        <div class="field">
          <label for="checkout-address">Shipping Address (Synthetic)</label>
          <input id="checkout-address" name="address" type="text" placeholder="123 Demo Street, Test City" required />
        </div>
        <p><strong>Order Total:</strong> <span id="checkout-total">$${total.toFixed(2)}</span></p>
        <button type="submit" class="btn btn-primary" style="width:100%;">Place Demo Order</button>
      </form>
    </div>
  `;
  document.getElementById("checkout-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    state.cart = [];
    saveCart();
    document.getElementById("checkout-feedback").innerHTML =
      `<div class="alert alert-success">Demo order confirmed! Thank you for testing ShopNova.</div>`;
  });
}

function renderLogin(app) {
  app.innerHTML = `
    <div class="card form-card">
      <h1>Customer Login</h1>
      <p class="muted">Demo account: <code>demo@shopnova.test</code> / <code>DemoPass123!</code></p>
      <div id="login-feedback"></div>
      <form id="login-form" novalidate>
        <div class="field">
          <label for="login-email">Email</label>
          <input id="login-email" name="email" type="email" placeholder="you@example.com" />
        </div>
        <div class="field">
          <label for="login-password">Password</label>
          <div class="pw-row">
            <input id="login-password" name="password" type="password" placeholder="Enter password" />
            <button type="button" id="toggle-pw" class="btn btn-secondary">Show</button>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Sign In</button>
      </form>
      <p class="muted" style="margin-top:16px;">New here? <a href="/register" data-nav="/register">Create an account</a></p>
    </div>
  `;
  document.getElementById("toggle-pw")?.addEventListener("click", (e) => {
    const pw = document.getElementById("login-password");
    const showing = pw.type === "text";
    pw.type = showing ? "password" : "text";
    e.target.textContent = showing ? "Show" : "Hide";
  });
  document.getElementById("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const feedback = document.getElementById("login-feedback");
    if (!email || !password) {
      feedback.innerHTML = `<div class="alert alert-error">Email and password are required.</div>`;
      return;
    }
    if (!email.includes("@") || !email.includes(".")) {
      feedback.innerHTML = `<div class="alert alert-error">Please enter a valid email address.</div>`;
      return;
    }
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${data.error || "Invalid credentials."}</div>`;
      return;
    }
    state.user = data.user;
    localStorage.setItem("shopnova_user", JSON.stringify(data.user));
    updateNavAuth();
    feedback.innerHTML = `<div class="alert alert-success">Login successful! Welcome, ${data.user.name}.</div>`;
  });
}

function renderRegister(app) {
  app.innerHTML = `
    <div class="card form-card">
      <h1>Create Account</h1>
      <p class="muted">Use synthetic data only for testing.</p>
      <div id="register-feedback"></div>
      <form id="register-form" novalidate>
        <div class="field">
          <label for="reg-name">Full Name</label>
          <input id="reg-name" name="name" type="text" placeholder="Alex Shopper" />
        </div>
        <div class="field">
          <label for="reg-email">Email</label>
          <input id="reg-email" name="email" type="text" placeholder="alex@example.com" />
        </div>
        <div class="field">
          <label for="reg-password">Password</label>
          <input id="reg-password" name="password" type="password" placeholder="At least 6 characters" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Create Account</button>
      </form>
    </div>
  `;
  document.getElementById("register-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const feedback = document.getElementById("register-feedback");

    // INTENTIONAL DEFECT 1: weak_register_validation
    // Skips email format and password strength validation when active.
    if (!state.bugs.weak_register_validation) {
      if (!name) {
        feedback.innerHTML = `<div class="alert alert-error">Full name is required.</div>`;
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        feedback.innerHTML = `<div class="alert alert-error">Please enter a valid email address.</div>`;
        return;
      }
      if (password.length < 6) {
        feedback.innerHTML = `<div class="alert alert-error">Password must be at least 6 characters.</div>`;
        return;
      }
    }

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${data.error || "Registration failed."}</div>`;
      return;
    }
    feedback.innerHTML = `<div class="alert alert-success">Account created successfully for ${data.user.email || "new user"}!</div>`;
  });
}

function renderOffers(app) {
  app.innerHTML = `
    <section class="hero">
      <span class="badge" style="background:#fef3c7; color:#92400e;">LIMITED TIME</span>
      <h1>Special Offers</h1>
      <p>Enjoy Free Shipping ($0.00) on all demo orders and up to 20% off audio & accessories.</p>
      <a href="/products" data-nav="/products" class="btn btn-primary">Shop Deals</a>
    </section>
  `;
}

function render() {
  const app = document.getElementById("app");
  const path = window.location.pathname;
  document.querySelectorAll(".nav-links a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === path);
  });

  if (path === "/") renderHome(app);
  else if (path === "/products") renderProducts(app);
  else if (path.startsWith("/products/")) renderProductDetail(app, Number(path.split("/")[2]));
  else if (path === "/cart") renderCart(app);
  else if (path === "/checkout") renderCheckout(app);
  else if (path === "/login") renderLogin(app);
  else if (path === "/register") renderRegister(app);
  else if (path === "/offers") renderOffers(app);
  else renderHome(app);

  app.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      addToCart(Number(btn.getAttribute("data-add")), 1);
      const orig = btn.textContent;
      btn.textContent = "Added!";
      setTimeout(() => (btn.textContent = orig), 900);
    });
  });
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("[data-nav]");
  if (link) {
    e.preventDefault();
    navigate(link.getAttribute("data-nav"));
  }
});

window.addEventListener("popstate", render);

(async function init() {
  const [prodRes, cfgRes] = await Promise.all([fetch("/api/products"), fetch("/api/config")]);
  state.products = await prodRes.json();
  state.bugs = await cfgRes.json();
  saveCart();
  updateNavAuth();
  render();
})();
