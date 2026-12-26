/**
 * Amma Pastries E-City — Main Storefront Application Controller
 * Renders categories, bestsellers, cakes collection, 95-product searchable catalogue,
 * slide-over cart drawer, cake customization modal, and WhatsApp checkout flow.
 */

import { BUSINESS_CONFIG } from "./config.js?v=20261226h";
import { CATEGORIES } from "./products.js?v=20261226h";
import { loadCatalog } from "./catalog-store.js?v=20261226h";
import { cart } from "./cart.js?v=20261226h";
import {
  buildCartWhatsAppOrder,
  buildDirectCakeWhatsAppUrl,
  buildGeneralWhatsAppUrl,
} from "./whatsapp.js?v=20261226h";

// ============================================================================
// Application State
// ============================================================================
const state = {
  products: [],
  productMap: {},
  cakes: [],
  activeCategory: "all", // "all" | "bakery-snacks" | category id
  searchQuery: "",
  sortBy: "default",
  orderType: "delivery", // "delivery" | "pickup"
  cardQuantities: {}, // productId -> selected qty before adding
  lastWaOrder: null,
};

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

function setCatalogData(products) {
  state.products = products;
  state.productMap = Object.fromEntries(products.map((p) => [p.id, p]));
  state.cakes = products.filter((p) => p.isCake);
}

function updateDynamicCounts() {
  const total = String(state.products.length);
  const cakesCount = String(state.cakes.length);
  document.querySelectorAll(".js-total-count").forEach((el) => {
    el.textContent = total;
  });
  document.querySelectorAll(".js-cakes-count").forEach((el) => {
    el.textContent = cakesCount;
  });
}

function showDraftPreviewBanner(draftCount) {
  if (!draftCount || document.getElementById("draftPreviewBanner")) return;
  const banner = document.createElement("div");
  banner.id = "draftPreviewBanner";
  banner.className = "draft-preview-banner";
  banner.innerHTML = `
    <div class="container draft-preview-inner">
      <span>
        <strong>Owner Preview:</strong> Showing ${draftCount} unpublished menu change${draftCount === 1 ? "" : "s"}.
      </span>
      <div class="draft-preview-actions">
        <a href="admin.html" class="draft-preview-link">Open Admin Dashboard to Publish Live →</a>
        <button type="button" class="draft-preview-dismiss" aria-label="Dismiss preview notice">✕</button>
      </div>
    </div>
  `;
  banner.querySelector(".draft-preview-dismiss")?.addEventListener("click", () => {
    banner.remove();
  });
  document.body.insertBefore(banner, document.body.firstChild);
}

// ============================================================================
// Helpers
// ============================================================================
function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(amount) {
  return `${BUSINESS_CONFIG.currencySymbol}${amount}`;
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// ============================================================================
// Product Card Renderer
// ============================================================================
function renderProductCard(product, sectionPrefix = "cat") {
  const cat = CATEGORY_MAP[product.category];
  const cardQty = state.cardQuantities[product.id] || 1;
  const inCartQty = cart.getProductQuantity(product.id);
  const weightDisplay = product.weight || "";

  const priceSuffix =
    product.isCake && product.weight === "½ kg"
      ? `<span class="product-weight-inline">/ ½ kg</span>`
      : weightDisplay
      ? `<span class="product-weight-inline">${escapeHtml(weightDisplay)}</span>`
      : "";

  const badgeWeight = weightDisplay
    ? `<span class="badge badge-weight">${escapeHtml(weightDisplay)}</span>`
    : "";

  const badgeBest = product.bestseller
    ? `<span class="badge badge-bestseller">★ Bestseller</span>`
    : "";

  const addBtnLabel =
    inCartQty > 0 ? `Add More (${inCartQty} in cart)` : "Add to Cart";

  return `
    <article class="product-card" data-product-id="${escapeHtml(product.id)}" data-section="${sectionPrefix}">
      <div class="product-media">
        <img
          src="${escapeHtml(product.image)}"
          alt="${escapeHtml(product.name)}"
          loading="lazy"
          referrerpolicy="no-referrer"
        />
        <div class="product-badges">
          ${badgeBest}
          ${badgeWeight}
        </div>
      </div>

      <div class="product-body">
        <div class="product-cat-label">${escapeHtml(cat ? cat.name : "")}</div>
        <h3 class="product-title">${escapeHtml(product.name)}</h3>
        <p class="product-desc">${escapeHtml(product.description || "")}</p>

        <div class="product-price-row">
          <span class="product-price">${formatPrice(product.price)}</span>
          ${priceSuffix}
        </div>

        <div class="product-actions">
          <div class="qty-stepper" aria-label="Quantity selector for ${escapeHtml(product.name)}">
            <button type="button" class="js-card-qty-dec" data-id="${escapeHtml(product.id)}" aria-label="Decrease quantity">−</button>
            <span class="js-card-qty-val" data-id="${escapeHtml(product.id)}">${cardQty}</span>
            <button type="button" class="js-card-qty-inc" data-id="${escapeHtml(product.id)}" aria-label="Increase quantity">+</button>
          </div>

          <button
            type="button"
            class="add-to-cart-btn js-add-to-cart ${inCartQty > 0 ? "in-cart" : ""}"
            data-id="${escapeHtml(product.id)}"
          >
            ${addBtnLabel}
          </button>
        </div>

        ${
          product.isCake
            ? `<button type="button" class="customize-cake-btn js-customize-cake" data-id="${escapeHtml(product.id)}">
                ✦ Customize Message &amp; Date
              </button>`
            : ""
        }
      </div>
    </article>
  `;
}

// ============================================================================
// Section Renderers
// ============================================================================
function renderCategories() {
  const grid = document.getElementById("categoriesGrid");
  const footerList = document.getElementById("footerCategoryLinks");
  if (!grid) return;

  grid.innerHTML = CATEGORIES.map((cat) => {
    const count = state.products.filter((p) => p.category === cat.id).length;
    return `
      <button type="button" class="category-card js-category-jump" data-category="${escapeHtml(cat.id)}">
        <img src="${escapeHtml(cat.image)}" alt="${escapeHtml(cat.name)}" loading="lazy" referrerpolicy="no-referrer" />
        <div class="category-overlay">
          <span class="category-count">${count} Items</span>
          <h3>${escapeHtml(cat.name)}</h3>
          <p>${escapeHtml(cat.description)}</p>
        </div>
      </button>
    `;
  }).join("");

  if (footerList) {
    footerList.innerHTML = CATEGORIES.map(
      (cat) => `
        <li>
          <a href="#catalogue" class="js-footer-cat-link" data-category="${escapeHtml(cat.id)}">
            ${escapeHtml(cat.name)}
          </a>
        </li>
      `
    ).join("");
  }
}

function renderBestsellers() {
  const grid = document.getElementById("bestsellersGrid");
  if (!grid) return;
  const featured = state.products.filter((p) => p.featured).slice(0, 8);
  grid.innerHTML = featured.map((p) => renderProductCard(p, "best")).join("");
}

function renderCakesCollection() {
  const grid = document.getElementById("cakesGrid");
  if (!grid) return;
  grid.innerHTML = state.cakes.map((cake) => renderProductCard(cake, "cakes")).join("");
}

function renderFilterPills() {
  const wrap = document.getElementById("filterPills");
  if (!wrap) return;

  const bakerySnacksCount = state.products.filter((p) => !p.isCake).length;

  const pills = [
    { id: "all", label: `All Products (${state.products.length})` },
    { id: "bakery-snacks", label: `Bakery & Snacks (${bakerySnacksCount})` },
    ...CATEGORIES.map((c) => ({
      id: c.id,
      label: `${c.name} (${state.products.filter((p) => p.category === c.id).length})`,
    })),
  ];

  wrap.innerHTML = pills
    .map(
      (pill) => `
      <button
        type="button"
        role="tab"
        aria-selected="${state.activeCategory === pill.id ? "true" : "false"}"
        class="filter-pill ${state.activeCategory === pill.id ? "active" : ""}"
        data-filter="${escapeHtml(pill.id)}"
      >
        ${escapeHtml(pill.label)}
      </button>
    `
    )
    .join("");
}

function getFilteredProducts() {
  let list = [...state.products];

  if (state.activeCategory === "bakery-snacks") {
    list = list.filter((p) => !p.isCake);
  } else if (state.activeCategory !== "all") {
    list = list.filter((p) => p.category === state.activeCategory);
  }

  const q = state.searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (CATEGORY_MAP[p.category] &&
          CATEGORY_MAP[p.category].name.toLowerCase().includes(q))
    );
  }

  switch (state.sortBy) {
    case "price-asc":
      list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
      break;
    case "price-desc":
      list.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
      break;
    case "name-asc":
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      break;
  }

  return list;
}

function renderCatalogue() {
  const grid = document.getElementById("catalogueGrid");
  const countEl = document.getElementById("resultsCount");
  const resetBtn = document.getElementById("resetFiltersBtn");
  if (!grid) return;

  const filtered = getFilteredProducts();
  const hasFilters =
    state.activeCategory !== "all" ||
    state.searchQuery.trim() !== "" ||
    state.sortBy !== "default";

  if (countEl) {
    countEl.textContent = `Showing ${filtered.length} of ${state.products.length} products`;
  }
  if (resetBtn) {
    resetBtn.style.display = hasFilters ? "inline-flex" : "none";
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-search-state" style="grid-column: 1 / -1;">
        <h3 style="margin-bottom: 8px;">No matching bakery items found</h3>
        <p style="color: var(--text-muted); margin: 0 0 18px;">
          Try searching with a different keyword or browse all ${state.products.length} items in our menu.
        </p>
        <button type="button" class="btn btn-primary btn-sm js-reset-filters-inline">
          Show All ${state.products.length} Products
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map((p) => renderProductCard(p, "catalogue")).join("");
}

function refreshAllCardButtons() {
  document.querySelectorAll(".js-add-to-cart").forEach((btn) => {
    const id = btn.dataset.id;
    const inCartQty = cart.getProductQuantity(id);
    if (inCartQty > 0) {
      btn.classList.add("in-cart");
      btn.textContent = `Add More (${inCartQty} in cart)`;
    } else {
      btn.classList.remove("in-cart");
      btn.textContent = "Add to Cart";
    }
  });
}

// ============================================================================
// Cart Drawer Rendering
// ============================================================================
function renderCartDrawer(cartState) {
  const navBadge = document.getElementById("navCartBadge");
  const mobileBadge = document.getElementById("mobileCartBadge");
  const body = document.getElementById("cartDrawerBody");
  const footer = document.getElementById("cartDrawerFooter");
  const summaryCount = document.getElementById("cartSummaryCount");
  const subtotalEl = document.getElementById("cartSubtotal");
  const totalEl = document.getElementById("cartTotal");

  if (navBadge) {
    navBadge.textContent = String(cartState.totalItems);
    navBadge.classList.add("bump");
    setTimeout(() => navBadge.classList.remove("bump"), 220);
  }
  if (mobileBadge) {
    mobileBadge.textContent = String(cartState.totalItems);
  }

  refreshAllCardButtons();

  if (!body || !footer) return;

  if (cartState.items.length === 0) {
    footer.style.display = "none";
    body.innerHTML = `
      <div class="empty-cart">
        <svg width="112" height="112" viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="#F5E9D8" />
          <path d="M34 56h52l-6 30H40l-6-30Z" fill="#FFF9F0" stroke="#452719" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M44 56c0-10 7-18 16-18s16 8 16 18" stroke="#C69A59" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="52" cy="70" r="2.5" fill="#452719"/>
          <circle cx="68" cy="70" r="2.5" fill="#452719"/>
          <path d="M54 78c3.5 2.5 8.5 2.5 12 0" stroke="#C69A59" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
        <h3>Your Cart is Empty</h3>
        <p>Add freshly baked cakes, puffs, biscuits, or traditional snacks to start your WhatsApp order.</p>
        <button type="button" class="btn btn-primary btn-sm js-close-cart-browse">
          Explore Our Menu
        </button>
      </div>
    `;
    return;
  }

  footer.style.display = "block";
  if (summaryCount) summaryCount.textContent = String(cartState.totalItems);
  if (subtotalEl) subtotalEl.textContent = formatPrice(cartState.subtotal);
  if (totalEl) totalEl.textContent = formatPrice(cartState.total);

  body.innerHTML = cartState.items
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      const customParts = [];
      if (item.customization) {
        if (item.customization.message) {
          customParts.push(`<strong>Message:</strong> "${escapeHtml(item.customization.message)}"`);
        }
        if (item.customization.date) {
          customParts.push(`<strong>Date:</strong> ${escapeHtml(item.customization.date)}`);
        }
        if (item.customization.instructions) {
          customParts.push(`<strong>Note:</strong> ${escapeHtml(item.customization.instructions)}`);
        }
      }

      return `
        <div class="cart-item" data-key="${escapeHtml(item.key)}">
          <img class="cart-item-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
          <div class="cart-item-info">
            <h4>${escapeHtml(item.name)}</h4>
            <div class="cart-item-meta">
              ${formatPrice(item.price)} each${item.weight ? ` • ${escapeHtml(item.weight)}` : ""}
            </div>
            ${
              customParts.length > 0
                ? `<div class="cart-item-custom">${customParts.join("<br/>")}</div>`
                : ""
            }
            <div class="cart-item-bottom">
              <div class="qty-stepper">
                <button type="button" class="js-cart-dec" data-key="${escapeHtml(item.key)}" aria-label="Decrease quantity">−</button>
                <span>${item.quantity}</span>
                <button type="button" class="js-cart-inc" data-key="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
              </div>
              <span class="cart-item-price">${formatPrice(lineTotal)}</span>
              <button type="button" class="remove-item-btn js-cart-remove" data-key="${escapeHtml(item.key)}">
                Remove
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

// ============================================================================
// Drawer & Modal Controls
// ============================================================================
function openCartDrawer() {
  document.getElementById("cartBackdrop")?.classList.add("open");
  document.getElementById("cartDrawer")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCartDrawer() {
  document.getElementById("cartBackdrop")?.classList.remove("open");
  document.getElementById("cartDrawer")?.classList.remove("open");
  document.body.style.overflow = "";
}

function openMobileNav() {
  document.getElementById("mobileNavDrawer")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeMobileNav() {
  document.getElementById("mobileNavDrawer")?.classList.remove("open");
  document.body.style.overflow = "";
}

// ============================================================================
// Cake Customization Modal
// ============================================================================
function populateCakeModalSelect() {
  const select = document.getElementById("cakeFlavourSelect");
  if (!select) return;
  select.innerHTML = state.cakes.map(
    (cake) =>
      `<option value="${escapeHtml(cake.id)}">${escapeHtml(cake.name)} — ${formatPrice(cake.price)}${
        cake.weight === "½ kg" ? " / ½ kg" : ""
      }</option>`
  ).join("");
}

function updateCakeModalPricing(cakeId) {
  const cake = state.productMap[cakeId] || state.cakes[0];
  if (!cake) return;
  const weightEl = document.getElementById("cakeWeightDisplay");
  const priceEl = document.getElementById("cakePriceDisplay");
  if (weightEl) weightEl.value = cake.weight || "Contact us to confirm";
  if (priceEl) priceEl.value = formatPrice(cake.price);
}

function openCakeModal(cakeId = null) {
  if (state.cakes.length === 0) {
    showToast("No cakes are currently listed in the menu.");
    return;
  }
  const modal = document.getElementById("cakeModal");
  const select = document.getElementById("cakeFlavourSelect");
  const dateInput = document.getElementById("cakeDateInput");
  const qtyInput = document.getElementById("cakeQtyInput");
  const msgInput = document.getElementById("cakeMessageInput");
  const noteInput = document.getElementById("cakeInstructionsInput");

  const targetId = cakeId && state.productMap[cakeId] ? cakeId : state.cakes[0].id;
  if (select) select.value = targetId;
  if (qtyInput) qtyInput.value = "1";
  if (msgInput) msgInput.value = "";
  if (noteInput) noteInput.value = "";
  if (dateInput) {
    dateInput.min = getTodayIso();
    dateInput.value = "";
  }
  updateCakeModalPricing(targetId);

  modal?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCakeModal() {
  document.getElementById("cakeModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

// ============================================================================
// WhatsApp Checkout Modal
// ============================================================================
function openCheckoutModal() {
  const cartState = cart.getState();
  if (cartState.items.length === 0) {
    showToast("Your cart is empty. Add items before checking out.");
    return;
  }

  closeCartDrawer();

  const miniList = document.getElementById("checkoutMiniList");
  const totalDisplay = document.getElementById("checkoutTotalDisplay");
  const form = document.getElementById("checkoutForm");
  const successScreen = document.getElementById("checkoutSuccessScreen");
  const prefDate = document.getElementById("prefDate");

  if (form) form.style.display = "block";
  if (successScreen) successScreen.style.display = "none";
  if (prefDate) prefDate.min = getTodayIso();

  if (miniList) {
    miniList.innerHTML = cartState.items
      .map(
        (item) => `
        <li>
          <span>${escapeHtml(item.name)}${item.weight ? ` (${escapeHtml(item.weight)})` : ""} × ${item.quantity}</span>
          <strong>${formatPrice(item.price * item.quantity)}</strong>
        </li>
      `
      )
      .join("");
  }

  if (totalDisplay) {
    totalDisplay.textContent = formatPrice(cartState.total);
  }

  setOrderType(state.orderType);

  document.getElementById("checkoutModal")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCheckoutModal() {
  document.getElementById("checkoutModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function setOrderType(type) {
  state.orderType = type === "pickup" ? "pickup" : "delivery";

  document.querySelectorAll(".order-type-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.orderType === state.orderType);
  });

  const deliveryGroup = document.getElementById("deliveryAddressGroup");
  const pickupBox = document.getElementById("pickupAddressBox");
  const dateLabel = document.getElementById("prefDateLabel");
  const timeLabel = document.getElementById("prefTimeLabel");

  if (state.orderType === "delivery") {
    if (deliveryGroup) deliveryGroup.style.display = "block";
    if (pickupBox) pickupBox.style.display = "none";
    if (dateLabel) dateLabel.textContent = "Preferred Delivery Date";
    if (timeLabel) timeLabel.textContent = "Preferred Delivery Time";
  } else {
    if (deliveryGroup) deliveryGroup.style.display = "none";
    if (pickupBox) pickupBox.style.display = "block";
    if (dateLabel) dateLabel.textContent = "Preferred Pickup Date";
    if (timeLabel) timeLabel.textContent = "Preferred Pickup Time";
  }
}

function clearValidationErrors() {
  ["custName", "custPhone", "custAddress"].forEach((id) => {
    document.getElementById(id)?.classList.remove("error");
  });
  ["errName", "errPhone", "errAddress"].forEach((id) => {
    document.getElementById(id)?.classList.remove("visible");
  });
}

function handleCheckoutSubmit(event) {
  event.preventDefault();
  clearValidationErrors();

  const nameEl = document.getElementById("custName");
  const phoneEl = document.getElementById("custPhone");
  const addressEl = document.getElementById("custAddress");
  const dateEl = document.getElementById("prefDate");
  const timeEl = document.getElementById("prefTime");
  const instructionsEl = document.getElementById("custInstructions");

  const name = (nameEl?.value || "").trim();
  const phone = (phoneEl?.value || "").trim();
  const address = (addressEl?.value || "").trim();
  const digitsOnly = phone.replace(/\D/g, "");

  let valid = true;

  if (!name) {
    nameEl?.classList.add("error");
    document.getElementById("errName")?.classList.add("visible");
    valid = false;
  }

  if (digitsOnly.length < 10) {
    phoneEl?.classList.add("error");
    document.getElementById("errPhone")?.classList.add("visible");
    valid = false;
  }

  if (state.orderType === "delivery" && !address) {
    addressEl?.classList.add("error");
    document.getElementById("errAddress")?.classList.add("visible");
    valid = false;
  }

  if (!valid) {
    showToast("Please fill in all required fields.");
    return;
  }

  const cartState = cart.getState();
  const order = buildCartWhatsAppOrder({
    cartState,
    customer: {
      name,
      phone,
      orderType: state.orderType,
      address,
      preferredDate: dateEl?.value || "",
      preferredTime: timeEl?.value || "",
      instructions: instructionsEl?.value || "",
    },
  });

  state.lastWaOrder = order;

  // Show clear post-submit instruction screen
  const form = document.getElementById("checkoutForm");
  const successScreen = document.getElementById("checkoutSuccessScreen");
  const preview = document.getElementById("waMessagePreview");
  const reopenBtn = document.getElementById("reopenWaBtn");

  if (form) form.style.display = "none";
  if (successScreen) successScreen.style.display = "block";
  if (preview) preview.textContent = order.message;
  if (reopenBtn) reopenBtn.href = order.url;

  // Open WhatsApp Click-to-Chat
  window.open(order.url, "_blank", "noopener,noreferrer");
}

// ============================================================================
// Event Delegation & Initialization
// ============================================================================
function wireOfficialLogo() {
  const logoCfg = BUSINESS_CONFIG.logo;
  if (!logoCfg || !logoCfg.src) return;

  document.querySelectorAll(".js-brand-logo").forEach((img) => {
    img.alt = logoCfg.alt || BUSINESS_CONFIG.brandName;
    img.src = logoCfg.src;

    const markLoaded = () => {
      img.classList.add("loaded");
      const heroWrap = img.closest(".js-hero-logo-wrap");
      if (heroWrap) heroWrap.classList.add("loaded");
    };

    const markMissing = () => {
      img.classList.remove("loaded");
      const heroWrap = img.closest(".js-hero-logo-wrap");
      if (heroWrap) heroWrap.classList.remove("loaded");
    };

    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener("load", markLoaded, { once: true });
      img.addEventListener("error", markMissing, { once: true });
    }
  });
}

function wireStaticWhatsAppLinks() {
  const generalUrl = buildGeneralWhatsAppUrl();
  [
    "navWhatsappBtn",
    "mobileWhatsappBtn",
    "heroWhatsappBtn",
    "contactWhatsappBtn",
    "footerWhatsappBtn",
    "floatingWaBtn",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = generalUrl;
  });
}

function bindEvents() {
  // Sticky header shadow
  window.addEventListener("scroll", () => {
    const header = document.getElementById("siteHeader");
    if (header) header.classList.toggle("scrolled", window.scrollY > 12);
  });

  // Mobile Menu
  document.getElementById("mobileMenuBtn")?.addEventListener("click", openMobileNav);
  document.getElementById("closeMobileMenuBtn")?.addEventListener("click", closeMobileNav);
  document.getElementById("mobileNavDrawer")?.addEventListener("click", (e) => {
    if (e.target.id === "mobileNavDrawer") closeMobileNav();
  });
  document.getElementById("mobileCartBtn")?.addEventListener("click", () => {
    closeMobileNav();
    openCartDrawer();
  });

  // Nav filter links ("Our Products" & "Bakery & Snacks")
  document.querySelectorAll("[data-nav-filter]").forEach((link) => {
    link.addEventListener("click", () => {
      const filter = link.dataset.navFilter;
      state.activeCategory = filter;
      state.searchQuery = "";
      const searchInput = document.getElementById("searchInput");
      if (searchInput) searchInput.value = "";
      document.getElementById("clearSearchBtn")?.classList.remove("visible");
      renderFilterPills();
      renderCatalogue();
      closeMobileNav();
    });
  });

  document.querySelectorAll(".mobile-nav-link").forEach((link) => {
    link.addEventListener("click", closeMobileNav);
  });

  // Cart Drawer buttons
  document.getElementById("openCartNavBtn")?.addEventListener("click", openCartDrawer);
  document.getElementById("closeCartBtn")?.addEventListener("click", closeCartDrawer);
  document.getElementById("cartBackdrop")?.addEventListener("click", closeCartDrawer);
  document.getElementById("continueShoppingBtn")?.addEventListener("click", closeCartDrawer);
  document.getElementById("proceedCheckoutBtn")?.addEventListener("click", openCheckoutModal);

  // Checkout Modal buttons
  document.getElementById("closeCheckoutBtn")?.addEventListener("click", closeCheckoutModal);
  document.getElementById("checkoutModal")?.addEventListener("click", (e) => {
    if (e.target.id === "checkoutModal") closeCheckoutModal();
  });
  document.getElementById("checkoutForm")?.addEventListener("submit", handleCheckoutSubmit);

  document.querySelectorAll(".order-type-btn").forEach((btn) => {
    btn.addEventListener("click", () => setOrderType(btn.dataset.orderType));
  });

  document.getElementById("copyWaMsgBtn")?.addEventListener("click", async () => {
    if (!state.lastWaOrder) return;
    try {
      await navigator.clipboard.writeText(state.lastWaOrder.message);
      showToast("Order message copied to clipboard!");
    } catch {
      showToast("Unable to copy automatically — please select and copy the text.");
    }
  });

  document.getElementById("finishOrderClearCartBtn")?.addEventListener("click", () => {
    cart.clear();
    closeCheckoutModal();
    showToast("Cart cleared. Thank you for ordering with Amma Pastries E-City!");
  });

  // Cake Customization Modal
  document
    .getElementById("openCustomCakeBannerBtn")
    ?.addEventListener("click", () => openCakeModal(state.cakes[0]?.id));
  document.getElementById("closeCakeModalBtn")?.addEventListener("click", closeCakeModal);
  document.getElementById("cakeModal")?.addEventListener("click", (e) => {
    if (e.target.id === "cakeModal") closeCakeModal();
  });
  document.getElementById("cakeFlavourSelect")?.addEventListener("change", (e) => {
    updateCakeModalPricing(e.target.value);
  });

  document.getElementById("cakeCustomForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const cakeId = document.getElementById("cakeFlavourSelect")?.value;
    const cake = state.productMap[cakeId];
    if (!cake) return;
    const qty = Math.max(1, parseInt(document.getElementById("cakeQtyInput")?.value, 10) || 1);
    const message = document.getElementById("cakeMessageInput")?.value || "";
    const date = document.getElementById("cakeDateInput")?.value || "";
    const instructions = document.getElementById("cakeInstructionsInput")?.value || "";

    cart.addItem(cake, qty, { message, date, instructions });
    closeCakeModal();
    showToast(`${cake.name} added to your cart!`);
    openCartDrawer();
  });

  document.getElementById("directCakeWaBtn")?.addEventListener("click", () => {
    const cakeId = document.getElementById("cakeFlavourSelect")?.value;
    const cake = state.productMap[cakeId];
    if (!cake) return;
    const quantity = Math.max(1, parseInt(document.getElementById("cakeQtyInput")?.value, 10) || 1);
    const message = document.getElementById("cakeMessageInput")?.value || "";
    const date = document.getElementById("cakeDateInput")?.value || "";
    const instructions = document.getElementById("cakeInstructionsInput")?.value || "";

    const { url } = buildDirectCakeWhatsAppUrl({
      cake,
      quantity,
      message,
      date,
      instructions,
    });
    window.open(url, "_blank", "noopener,noreferrer");
    showToast("Opening WhatsApp for your cake order...");
  });

  // Search, Sort, Filter Pills
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  searchInput?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    clearSearchBtn?.classList.toggle("visible", state.searchQuery.length > 0);
    renderCatalogue();
  });

  clearSearchBtn?.addEventListener("click", () => {
    state.searchQuery = "";
    if (searchInput) searchInput.value = "";
    clearSearchBtn.classList.remove("visible");
    renderCatalogue();
  });

  document.getElementById("sortSelect")?.addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderCatalogue();
  });

  document.getElementById("resetFiltersBtn")?.addEventListener("click", resetFilters);

  // Delegated clicks across the entire document
  document.addEventListener("click", (e) => {
    // Filter pill click
    const pill = e.target.closest(".filter-pill");
    if (pill) {
      state.activeCategory = pill.dataset.filter;
      renderFilterPills();
      renderCatalogue();
      return;
    }

    // Category card jump
    const catJump = e.target.closest(".js-category-jump, .js-footer-cat-link");
    if (catJump) {
      const catId = catJump.dataset.category;
      if (catId === "fresh-cream-cakes" && catJump.classList.contains("js-category-jump")) {
        document.getElementById("cakes")?.scrollIntoView({ behavior: "smooth" });
        return;
      }
      state.activeCategory = catId;
      renderFilterPills();
      renderCatalogue();
      document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    // Inline reset filters button
    if (e.target.closest(".js-reset-filters-inline")) {
      resetFilters();
      return;
    }

    // Card quantity increment / decrement
    const incBtn = e.target.closest(".js-card-qty-inc");
    if (incBtn) {
      const id = incBtn.dataset.id;
      const next = (state.cardQuantities[id] || 1) + 1;
      state.cardQuantities[id] = next;
      document
        .querySelectorAll(`.js-card-qty-val[data-id="${CSS.escape(id)}"]`)
        .forEach((el) => (el.textContent = String(next)));
      return;
    }

    const decBtn = e.target.closest(".js-card-qty-dec");
    if (decBtn) {
      const id = decBtn.dataset.id;
      const next = Math.max(1, (state.cardQuantities[id] || 1) - 1);
      state.cardQuantities[id] = next;
      document
        .querySelectorAll(`.js-card-qty-val[data-id="${CSS.escape(id)}"]`)
        .forEach((el) => (el.textContent = String(next)));
      return;
    }

    // Add to Cart button
    const addBtn = e.target.closest(".js-add-to-cart");
    if (addBtn) {
      const id = addBtn.dataset.id;
      const product = state.productMap[id];
      if (!product) return;
      const qty = state.cardQuantities[id] || 1;
      cart.addItem(product, qty);
      // Reset card stepper back to 1 after adding
      state.cardQuantities[id] = 1;
      document
        .querySelectorAll(`.js-card-qty-val[data-id="${CSS.escape(id)}"]`)
        .forEach((el) => (el.textContent = "1"));
      showToast(`Added ${qty} × ${product.name} to cart`);
      return;
    }

    // Customize Cake button
    const customBtn = e.target.closest(".js-customize-cake");
    if (customBtn) {
      openCakeModal(customBtn.dataset.id);
      return;
    }

    // Cart Drawer item controls
    const cartInc = e.target.closest(".js-cart-inc");
    if (cartInc) {
      cart.updateQuantity(cartInc.dataset.key, 1);
      return;
    }

    const cartDec = e.target.closest(".js-cart-dec");
    if (cartDec) {
      cart.updateQuantity(cartDec.dataset.key, -1);
      return;
    }

    const cartRem = e.target.closest(".js-cart-remove");
    if (cartRem) {
      cart.removeItem(cartRem.dataset.key);
      showToast("Item removed from cart");
      return;
    }

    if (e.target.closest(".js-close-cart-browse")) {
      closeCartDrawer();
      document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
  });

  // Escape key closes overlays
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCartDrawer();
      closeCheckoutModal();
      closeCakeModal();
      closeMobileNav();
    }
  });
}

function resetFilters() {
  state.activeCategory = "all";
  state.searchQuery = "";
  state.sortBy = "default";
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  if (searchInput) searchInput.value = "";
  if (sortSelect) sortSelect.value = "default";
  document.getElementById("clearSearchBtn")?.classList.remove("visible");
  renderFilterPills();
  renderCatalogue();
}

// ============================================================================
// Bootstrap
// ============================================================================
async function init() {
  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  wireOfficialLogo();
  wireStaticWhatsAppLinks();

  const catalog = await loadCatalog();
  setCatalogData(catalog.products);
  updateDynamicCounts();

  if (catalog.hasDraft) {
    showDraftPreviewBanner(catalog.draftCount);
  }

  renderCategories();
  renderBestsellers();
  renderCakesCollection();
  renderFilterPills();
  renderCatalogue();
  populateCakeModalSelect();
  bindEvents();

  // Subscribe to cart updates (immediately renders persisted cart)
  cart.subscribe(renderCartDrawer);

  // Hide initial page loader smoothly
  requestAnimationFrame(() => {
    setTimeout(() => {
      document.getElementById("pageLoader")?.classList.add("hidden");
    }, 220);
  });
}

document.addEventListener("DOMContentLoaded", init);
