/**
 * Amma Pastries E-City — Owner Admin Dashboard Controller
 * Supports passcode unlock, search/filter, Add/Edit/Delete items,
 * direct photo upload & compression, draft preview, JSON backup,
 * and one-click live publishing to GitHub (triggering Vercel auto-deploy).
 */

import { BUSINESS_CONFIG } from "./config.js?v=20261226h";
import { CATEGORIES } from "./products.js?v=20261226h";
import {
  clearGitHubToken,
  compressImageFile,
  deleteProductDraft,
  discardDraft,
  downloadCatalogJson,
  getDraftCount,
  getStoredGitHubToken,
  loadCatalog,
  publishCatalogToGitHub,
  saveGitHubToken,
  saveProductDraft,
} from "./catalog-store.js?v=20261226h";

const AUTH_SESSION_KEY = "amma_pastries_ecity_admin_unlocked_v1";
const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

const adminState = {
  catalog: {
    products: [],
    baseProducts: [],
    draft: { added: [], updated: {}, deleted: [] },
    hasDraft: false,
    draftCount: 0,
    updatedAt: null,
  },
  searchQuery: "",
  selectedCategory: "all",
  editingId: null,
  deletingId: null,
  quickPhotoTargetId: null,
  isPublishing: false,
};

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
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

function formatTimestamp(iso) {
  if (!iso) return "Base catalog";
  try {
    return (
      "Updated " +
      new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
  } catch {
    return "Menu synced";
  }
}

// ============================================================================
// Authentication (Client-side Owner Passcode Gate)
// ============================================================================
function isUnlocked() {
  try {
    return sessionStorage.getItem(AUTH_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function showDashboard() {
  const lockScreen = document.getElementById("adminLockScreen");
  const dashboard = document.getElementById("adminDashboard");
  if (lockScreen) lockScreen.style.display = "none";
  if (dashboard) dashboard.style.display = "flex";
}

function showLockScreen() {
  const lockScreen = document.getElementById("adminLockScreen");
  const dashboard = document.getElementById("adminDashboard");
  if (dashboard) dashboard.style.display = "none";
  if (lockScreen) lockScreen.style.display = "flex";
  const input = document.getElementById("adminPasscodeInput");
  if (input) {
    input.value = "";
    input.focus();
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();
  const input = document.getElementById("adminPasscodeInput");
  const errEl = document.getElementById("adminLoginError");
  const expected = String(BUSINESS_CONFIG.admin?.passcode || "amma2026");
  const entered = String(input?.value || "");

  if (entered === expected) {
    errEl?.classList.remove("visible");
    input?.classList.remove("error");
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, "1");
    } catch {
      // Continue unlocked for current page session
    }
    showDashboard();
    refreshCatalog();
  } else {
    errEl?.classList.add("visible");
    input?.classList.add("error");
    input?.select();
  }
}

function handleLock() {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore
  }
  showLockScreen();
  showToast("Dashboard locked.");
}

// ============================================================================
// Catalog Loading & Rendering
// ============================================================================
function populateCategorySelects() {
  const filterSel = document.getElementById("adminCategorySelect");
  const formSel = document.getElementById("prodCategoryInput");

  if (filterSel) {
    filterSel.innerHTML =
      `<option value="all">All Categories</option>` +
      CATEGORIES.map(
        (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`
      ).join("");
  }

  if (formSel) {
    formSel.innerHTML = CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`
    ).join("");
  }
}

async function refreshCatalog() {
  adminState.catalog = await loadCatalog();
  renderHeaderStatus();
  renderKpis();
  renderProductList();
}

function renderHeaderStatus() {
  const pill = document.getElementById("adminStatusPill");
  const notice = document.getElementById("adminDraftNotice");
  const noticeCount = document.getElementById("adminDraftNoticeCount");
  const publishBtn = document.getElementById("openPublishBtn");
  const { hasDraft, draftCount } = adminState.catalog;

  if (pill) {
    if (hasDraft) {
      pill.className = "admin-status-pill dirty";
      pill.textContent = `${draftCount} Unpublished Change${draftCount === 1 ? "" : "s"}`;
    } else {
      pill.className = "admin-status-pill synced";
      pill.textContent = "Synced";
    }
  }

  if (notice && noticeCount) {
    if (hasDraft) {
      noticeCount.textContent = String(draftCount);
      notice.style.display = "flex";
    } else {
      notice.style.display = "none";
    }
  }

  if (publishBtn) {
    if (hasDraft) {
      publishBtn.className = "btn btn-whatsapp btn-sm";
      publishBtn.querySelector("span").textContent = `Publish Live (${draftCount})`;
    } else {
      publishBtn.className = "btn btn-gold btn-sm";
      publishBtn.querySelector("span").textContent = "Publish Live";
    }
  }
}

function renderKpis() {
  const { products, draftCount, updatedAt } = adminState.catalog;
  const totalEl = document.getElementById("kpiTotalProducts");
  const cakesEl = document.getElementById("kpiTotalCakes");
  const bestEl = document.getElementById("kpiTotalBestsellers");
  const draftEl = document.getElementById("kpiPendingDrafts");
  const updatedEl = document.getElementById("kpiLastUpdated");

  if (totalEl) totalEl.textContent = String(products.length);
  if (cakesEl) cakesEl.textContent = String(products.filter((p) => p.isCake).length);
  if (bestEl) bestEl.textContent = String(products.filter((p) => p.bestseller).length);
  if (draftEl) draftEl.textContent = String(draftCount);
  if (updatedEl) {
    updatedEl.textContent =
      draftCount > 0 ? "Ready to publish live" : formatTimestamp(updatedAt);
  }
}

function getFilteredProducts() {
  let list = [...adminState.catalog.products];

  if (adminState.selectedCategory !== "all") {
    list = list.filter((p) => p.category === adminState.selectedCategory);
  }

  const q = adminState.searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter((p) => {
      const catName = CATEGORY_MAP[p.category]?.name || "";
      return (
        p.name.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        (p.weight && p.weight.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q))
      );
    });
  }

  return list;
}

function getDraftBadgeForProduct(id) {
  const draft = adminState.catalog.draft;
  if (draft.added.some((p) => p.id === id)) {
    return `<span class="admin-tag draft">New Draft</span>`;
  }
  if (draft.updated[id]) {
    return `<span class="admin-tag draft">Edited</span>`;
  }
  return "";
}

function renderProductList() {
  const container = document.getElementById("adminProductList");
  const metaEl = document.getElementById("adminResultsCount");
  if (!container) return;

  const filtered = getFilteredProducts();
  const total = adminState.catalog.products.length;

  if (metaEl) {
    metaEl.textContent = `Showing ${filtered.length} of ${total} items`;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-search-state">
        <h3 style="margin-bottom: 6px;">No matching items found</h3>
        <p style="color: var(--text-muted); margin: 0 0 16px;">
          Try clearing your search or click below to add a new bakery item.
        </p>
        <button type="button" class="btn btn-primary btn-sm js-empty-add">
          + Add New Item
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((item) => {
      const catName = CATEGORY_MAP[item.category]?.name || item.category;
      const tags = [
        item.bestseller ? `<span class="admin-tag bestseller">Bestseller</span>` : "",
        item.featured ? `<span class="admin-tag featured">Featured</span>` : "",
        item.isCake ? `<span class="admin-tag cake">Cake</span>` : "",
        getDraftBadgeForProduct(item.id),
      ]
        .filter(Boolean)
        .join("");

      return `
        <article class="admin-item-row" data-id="${escapeHtml(item.id)}">
          <img
            src="${escapeHtml(item.image)}"
            alt="${escapeHtml(item.name)}"
            class="admin-item-thumb"
            loading="lazy"
          />
          <div class="admin-item-info">
            <div class="admin-item-title-line">
              <h3>${escapeHtml(item.name)}</h3>
              ${tags}
            </div>
            <div class="admin-item-meta">
              <span class="admin-item-price">${formatPrice(item.price)}</span>
              <span>• ${escapeHtml(catName)}</span>
              ${item.weight ? `<span>• ${escapeHtml(item.weight)}</span>` : ""}
            </div>
          </div>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-outline btn-sm js-admin-quick-photo" data-id="${escapeHtml(item.id)}">
              Photo
            </button>
            <button type="button" class="btn btn-outline btn-sm js-admin-edit" data-id="${escapeHtml(item.id)}">
              Edit
            </button>
            <button type="button" class="btn btn-danger-outline btn-sm js-admin-delete" data-id="${escapeHtml(item.id)}">
              Delete
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

// ============================================================================
// Add / Edit Product Modal
// ============================================================================
function clearFormErrors() {
  ["prodNameInput", "prodPriceInput"].forEach((id) => {
    document.getElementById(id)?.classList.remove("error");
  });
  ["errProdName", "errProdPrice"].forEach((id) => {
    document.getElementById(id)?.classList.remove("visible");
  });
}

function openProductModal(productId = null) {
  clearFormErrors();
  adminState.editingId = productId;

  const isEdit = Boolean(productId);
  const existing = isEdit
    ? adminState.catalog.products.find((p) => p.id === productId)
    : null;

  const titleEl = document.getElementById("productFormTitle");
  const saveBtn = document.getElementById("saveProductBtn");
  const compressStatus = document.getElementById("photoCompressStatus");
  const fileInput = document.getElementById("prodPhotoFileInput");

  if (titleEl) titleEl.textContent = isEdit ? "Edit Menu Item" : "Add New Menu Item";
  if (saveBtn) saveBtn.textContent = isEdit ? "Save Changes to Draft" : "Save Item to Draft";
  if (compressStatus) compressStatus.textContent = "";
  if (fileInput) fileInput.value = "";

  const defaultCat = CATEGORIES[0].id;
  const cat = existing?.category || defaultCat;
  const defaultImg = CATEGORY_MAP[cat]?.image || "images/cat-bakery-specials.jpg";

  document.getElementById("prodIdInput").value = existing?.id || "";
  document.getElementById("prodMenuGroupInput").value =
    existing?.menuGroup || CATEGORY_MAP[cat]?.group || "A";
  document.getElementById("prodWeightNoteInput").value = existing?.weightNote || "";
  document.getElementById("prodNameInput").value = existing?.name || "";
  document.getElementById("prodCategoryInput").value = cat;
  document.getElementById("prodPriceInput").value = existing ? String(existing.price) : "";
  document.getElementById("prodWeightInput").value = existing?.weight || "";
  document.getElementById("prodDescInput").value = existing?.description || "";
  document.getElementById("prodBestsellerInput").checked = Boolean(existing?.bestseller);
  document.getElementById("prodFeaturedInput").checked = Boolean(existing?.featured);
  document.getElementById("prodIsCakeInput").checked = Boolean(existing?.isCake);

  const imgSrc = existing?.image || defaultImg;
  document.getElementById("prodPhotoPreview").src = imgSrc;
  document.getElementById("prodImageUrlInput").value = imgSrc.startsWith("data:image/")
    ? ""
    : imgSrc;
  document.getElementById("prodImageUrlInput").dataset.dataUrl = imgSrc.startsWith(
    "data:image/"
  )
    ? imgSrc
    : "";

  document.getElementById("productFormModal")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeProductModal() {
  document.getElementById("productFormModal")?.classList.remove("open");
  document.body.style.overflow = "";
  adminState.editingId = null;
}

async function handleModalPhotoFile(file) {
  const statusEl = document.getElementById("photoCompressStatus");
  const previewEl = document.getElementById("prodPhotoPreview");
  const urlInput = document.getElementById("prodImageUrlInput");

  try {
    if (statusEl) statusEl.textContent = "Compressing photo...";
    const result = await compressImageFile(file, { maxWidth: 900, quality: 0.82 });
    if (previewEl) previewEl.src = result.dataUrl;
    if (urlInput) {
      urlInput.dataset.dataUrl = result.dataUrl;
      urlInput.value = "";
    }
    if (statusEl) {
      statusEl.textContent = `Ready! Compressed to ${result.sizeKb} KB (${result.width}×${result.height}px)`;
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = "";
    showToast(err.message || "Could not process image.");
  }
}

async function handleProductFormSubmit(event) {
  event.preventDefault();
  clearFormErrors();

  const nameEl = document.getElementById("prodNameInput");
  const priceEl = document.getElementById("prodPriceInput");
  const catEl = document.getElementById("prodCategoryInput");
  const urlInput = document.getElementById("prodImageUrlInput");

  const name = (nameEl?.value || "").trim();
  const price = Number(priceEl?.value);
  let valid = true;

  if (!name) {
    nameEl?.classList.add("error");
    document.getElementById("errProdName")?.classList.add("visible");
    valid = false;
  }
  if (!Number.isFinite(price) || price <= 0) {
    priceEl?.classList.add("error");
    document.getElementById("errProdPrice")?.classList.add("visible");
    valid = false;
  }
  if (!valid) return;

  const chosenImage =
    (urlInput?.value || "").trim() ||
    urlInput?.dataset.dataUrl ||
    CATEGORY_MAP[catEl.value]?.image ||
    "images/cat-bakery-specials.jpg";

  const payload = {
    id: document.getElementById("prodIdInput").value || undefined,
    name,
    category: catEl.value,
    menuGroup: document.getElementById("prodMenuGroupInput").value || CATEGORY_MAP[catEl.value]?.group || "A",
    price,
    weight: document.getElementById("prodWeightInput").value.trim(),
    weightNote: document.getElementById("prodWeightNoteInput").value.trim(),
    description: document.getElementById("prodDescInput").value.trim(),
    image: chosenImage,
    bestseller: document.getElementById("prodBestsellerInput").checked,
    featured: document.getElementById("prodFeaturedInput").checked,
    isCake: document.getElementById("prodIsCakeInput").checked,
  };

  try {
    const isNew = !adminState.editingId;
    await saveProductDraft(payload, isNew);
    closeProductModal();
    await refreshCatalog();
    showToast(isNew ? `Added "${name}" to draft!` : `Updated "${name}" in draft!`);
  } catch (err) {
    showToast(err.message || "Could not save item.");
  }
}

// ============================================================================
// Quick Per-Item Photo Replacement
// ============================================================================
function triggerQuickPhotoUpload(productId) {
  adminState.quickPhotoTargetId = productId;
  const input = document.getElementById("quickPhotoInput");
  if (input) {
    input.value = "";
    input.click();
  }
}

async function handleQuickPhotoSelected(event) {
  const file = event.target.files?.[0];
  const productId = adminState.quickPhotoTargetId;
  adminState.quickPhotoTargetId = null;
  if (!file || !productId) return;

  const existing = adminState.catalog.products.find((p) => p.id === productId);
  if (!existing) return;

  try {
    showToast(`Compressing photo for ${existing.name}...`);
    const result = await compressImageFile(file, { maxWidth: 900, quality: 0.82 });
    await saveProductDraft({ ...existing, image: result.dataUrl }, false);
    await refreshCatalog();
    showToast(`Updated photo for ${existing.name} (${result.sizeKb} KB).`);
  } catch (err) {
    showToast(err.message || "Failed to update photo.");
  }
}

// ============================================================================
// Delete Confirmation Modal
// ============================================================================
function openDeleteModal(productId) {
  const product = adminState.catalog.products.find((p) => p.id === productId);
  if (!product) return;
  adminState.deletingId = productId;

  document.getElementById("deleteProdImg").src = product.image;
  document.getElementById("deleteProdImg").alt = product.name;
  document.getElementById("deleteProdName").textContent = product.name;
  document.getElementById("deleteProdMeta").textContent = `${formatPrice(product.price)}${
    product.weight ? ` • ${product.weight}` : ""
  }`;

  document.getElementById("deleteConfirmModal")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeDeleteModal() {
  document.getElementById("deleteConfirmModal")?.classList.remove("open");
  document.body.style.overflow = "";
  adminState.deletingId = null;
}

async function confirmDeleteProduct() {
  const id = adminState.deletingId;
  if (!id) return;
  const product = adminState.catalog.products.find((p) => p.id === id);
  deleteProductDraft(id);
  closeDeleteModal();
  await refreshCatalog();
  showToast(product ? `Removed "${product.name}" from draft.` : "Item removed from draft.");
}

// ============================================================================
// Publish Live Modal
// ============================================================================
function openPublishModal() {
  const adminCfg = BUSINESS_CONFIG.admin || {};
  const repoDisplay = document.getElementById("publishRepoDisplay");
  const summaryPill = document.getElementById("publishDraftSummaryPill");
  const summaryList = document.getElementById("publishChangesSummary");
  const tokenInput = document.getElementById("ghTokenInput");
  const progressBox = document.getElementById("publishProgressBox");
  const resultBox = document.getElementById("publishResultBox");

  if (repoDisplay) {
    repoDisplay.textContent = `${adminCfg.githubOwner}/${adminCfg.githubRepo} (${adminCfg.githubBranch || "main"})`;
  }

  const { draft, draftCount, baseProducts } = adminState.catalog;
  if (summaryPill) {
    summaryPill.className = draftCount > 0 ? "admin-status-pill dirty" : "admin-status-pill synced";
    summaryPill.textContent = `${draftCount} change${draftCount === 1 ? "" : "s"}`;
  }

  if (summaryList) {
    const lines = [];
    if (draft.added.length > 0) {
      lines.push(`<li><strong>${draft.added.length} added:</strong> ${escapeHtml(draft.added.map((p) => p.name).join(", "))}</li>`);
    }
    const updatedKeys = Object.keys(draft.updated);
    if (updatedKeys.length > 0) {
      const names = updatedKeys.map((id) => draft.updated[id]?.name || id);
      lines.push(`<li><strong>${updatedKeys.length} edited:</strong> ${escapeHtml(names.join(", "))}</li>`);
    }
    if (draft.deleted.length > 0) {
      const baseMap = Object.fromEntries(baseProducts.map((p) => [p.id, p.name]));
      const names = draft.deleted.map((id) => baseMap[id] || id);
      lines.push(`<li><strong>${draft.deleted.length} deleted:</strong> ${escapeHtml(names.join(", "))}</li>`);
    }
    if (lines.length === 0) {
      lines.push(`<li>No pending draft edits. You can still push a fresh sync of all ${adminState.catalog.products.length} items.</li>`);
    }
    summaryList.innerHTML = lines.join("");
  }

  if (tokenInput) {
    tokenInput.value = getStoredGitHubToken();
  }
  if (progressBox) progressBox.style.display = "none";
  if (resultBox) {
    resultBox.style.display = "none";
    resultBox.innerHTML = "";
    resultBox.className = "admin-publish-result";
  }

  document.getElementById("publishModal")?.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closePublishModal() {
  if (adminState.isPublishing) return;
  document.getElementById("publishModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

async function handlePublishLive() {
  if (adminState.isPublishing) return;
  const tokenInput = document.getElementById("ghTokenInput");
  const token = (tokenInput?.value || "").trim();
  const progressBox = document.getElementById("publishProgressBox");
  const progressText = document.getElementById("publishProgressText");
  const resultBox = document.getElementById("publishResultBox");
  const confirmBtn = document.getElementById("confirmPublishBtn");

  if (!token) {
    showToast("Please paste your GitHub Personal Access Token first.");
    tokenInput?.focus();
    return;
  }

  saveGitHubToken(token);
  adminState.isPublishing = true;
  if (confirmBtn) confirmBtn.disabled = true;
  if (progressBox) progressBox.style.display = "flex";
  if (resultBox) resultBox.style.display = "none";

  try {
    const res = await publishCatalogToGitHub({
      token,
      products: adminState.catalog.products,
      onProgress: (msg) => {
        if (progressText) progressText.textContent = msg;
      },
    });

    if (progressBox) progressBox.style.display = "none";
    if (resultBox) {
      resultBox.className = "admin-publish-result success";
      resultBox.style.display = "block";
      resultBox.innerHTML = `
        <strong>Published live!</strong> Committed ${res.totalProducts} items${
        res.uploadedPhotos > 0
          ? ` and uploaded ${res.uploadedPhotos} new photo${res.uploadedPhotos === 1 ? "" : "s"}`
          : ""
      } to GitHub. Vercel will update your live site automatically in ~15–30 seconds.
        <br/><a href="${escapeHtml(res.commitUrl)}" target="_blank" rel="noopener noreferrer">View commit on GitHub →</a>
      `;
    }
    await refreshCatalog();
    showToast("Menu published live!");
  } catch (err) {
    if (progressBox) progressBox.style.display = "none";
    if (resultBox) {
      resultBox.className = "admin-publish-result error";
      resultBox.style.display = "block";
      resultBox.textContent = err.message || "Publishing failed. Please verify your token and try again.";
    }
  } finally {
    adminState.isPublishing = false;
    if (confirmBtn) confirmBtn.disabled = false;
  }
}

// ============================================================================
// Discard Draft
// ============================================================================
async function handleDiscardDraft() {
  if (getDraftCount() === 0) {
    showToast("No unpublished draft changes to discard.");
    return;
  }
  const ok = window.confirm(
    "Discard all unpublished draft changes and reload the saved menu?"
  );
  if (!ok) return;
  discardDraft();
  await refreshCatalog();
  showToast("Draft discarded. Menu reset to saved catalog.");
}

// ============================================================================
// Event Binding & Init
// ============================================================================
function bindEvents() {
  // Login / Lock
  document.getElementById("adminLoginForm")?.addEventListener("submit", handleLoginSubmit);
  document.getElementById("lockAdminBtn")?.addEventListener("click", handleLock);

  // Header & Notice Actions
  document.getElementById("openPublishBtn")?.addEventListener("click", openPublishModal);
  document.getElementById("noticePublishBtn")?.addEventListener("click", openPublishModal);
  document.getElementById("noticeDiscardBtn")?.addEventListener("click", handleDiscardDraft);
  document.getElementById("addNewItemBtn")?.addEventListener("click", () => openProductModal(null));

  // More Actions Dropdown
  const moreBtn = document.getElementById("moreActionsBtn");
  const moreMenu = document.getElementById("moreActionsMenu");
  moreBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = moreMenu?.classList.toggle("open");
    moreBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });
  document.addEventListener("click", () => {
    moreMenu?.classList.remove("open");
    moreBtn?.setAttribute("aria-expanded", "false");
  });

  document.getElementById("downloadJsonBtn")?.addEventListener("click", () => {
    downloadCatalogJson(adminState.catalog.products);
    showToast("Downloaded catalog.json backup.");
  });
  document.getElementById("discardDraftBtn")?.addEventListener("click", handleDiscardDraft);

  // Search & Category Filter
  document.getElementById("adminSearchInput")?.addEventListener("input", (e) => {
    adminState.searchQuery = e.target.value;
    renderProductList();
  });
  document.getElementById("adminCategorySelect")?.addEventListener("change", (e) => {
    adminState.selectedCategory = e.target.value;
    renderProductList();
  });

  // Product Form Modal
  document.getElementById("closeProductFormBtn")?.addEventListener("click", closeProductModal);
  document.getElementById("cancelProductFormBtn")?.addEventListener("click", closeProductModal);
  document.getElementById("productFormModal")?.addEventListener("click", (e) => {
    if (e.target.id === "productFormModal") closeProductModal();
  });
  document.getElementById("productForm")?.addEventListener("submit", handleProductFormSubmit);

  // Auto-check "Fresh Cream Cake" when selecting Fresh Cream Cakes category
  document.getElementById("prodCategoryInput")?.addEventListener("change", (e) => {
    const isCakeBox = document.getElementById("prodIsCakeInput");
    if (e.target.value === "fresh-cream-cakes" && isCakeBox) {
      isCakeBox.checked = true;
    }
  });

  // Photo Dropzone & Manual URL Preview
  const dropZone = document.getElementById("photoDropZone");
  const fileInput = document.getElementById("prodPhotoFileInput");
  dropZone?.addEventListener("click", () => fileInput?.click());
  dropZone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    const file = e.dataTransfer?.files?.[0];
    if (file) handleModalPhotoFile(file);
  });
  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleModalPhotoFile(file);
  });

  document.getElementById("prodImageUrlInput")?.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    const preview = document.getElementById("prodPhotoPreview");
    if (val) {
      e.target.dataset.dataUrl = "";
      if (preview) preview.src = val;
    }
  });

  // Quick photo picker
  document.getElementById("quickPhotoInput")?.addEventListener("change", handleQuickPhotoSelected);

  // Delete Modal
  document.getElementById("closeDeleteModalBtn")?.addEventListener("click", closeDeleteModal);
  document.getElementById("cancelDeleteBtn")?.addEventListener("click", closeDeleteModal);
  document.getElementById("deleteConfirmModal")?.addEventListener("click", (e) => {
    if (e.target.id === "deleteConfirmModal") closeDeleteModal();
  });
  document.getElementById("confirmDeleteBtn")?.addEventListener("click", confirmDeleteProduct);

  // Publish Modal
  document.getElementById("closePublishModalBtn")?.addEventListener("click", closePublishModal);
  document.getElementById("publishModal")?.addEventListener("click", (e) => {
    if (e.target.id === "publishModal") closePublishModal();
  });
  document.getElementById("confirmPublishBtn")?.addEventListener("click", handlePublishLive);
  document.getElementById("publishDownloadJsonBtn")?.addEventListener("click", () => {
    downloadCatalogJson(adminState.catalog.products);
    showToast("Downloaded catalog.json backup.");
  });
  document.getElementById("saveGhTokenBtn")?.addEventListener("click", () => {
    const val = (document.getElementById("ghTokenInput")?.value || "").trim();
    if (!val) {
      showToast("Enter a token first.");
      return;
    }
    saveGitHubToken(val);
    showToast("GitHub token saved in this browser.");
  });
  document.getElementById("clearGhTokenBtn")?.addEventListener("click", () => {
    clearGitHubToken();
    const input = document.getElementById("ghTokenInput");
    if (input) input.value = "";
    showToast("GitHub token cleared from this browser.");
  });

  // Delegated Product Row Actions
  document.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".js-admin-edit");
    if (editBtn) {
      openProductModal(editBtn.dataset.id);
      return;
    }
    const photoBtn = e.target.closest(".js-admin-quick-photo");
    if (photoBtn) {
      triggerQuickPhotoUpload(photoBtn.dataset.id);
      return;
    }
    const deleteBtn = e.target.closest(".js-admin-delete");
    if (deleteBtn) {
      openDeleteModal(deleteBtn.dataset.id);
      return;
    }
    if (e.target.closest(".js-empty-add")) {
      openProductModal(null);
    }
  });

  // Escape closes modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProductModal();
      closeDeleteModal();
      closePublishModal();
      moreMenu?.classList.remove("open");
    }
  });
}

function init() {
  populateCategorySelects();
  bindEvents();

  if (isUnlocked()) {
    showDashboard();
    refreshCatalog();
  } else {
    showLockScreen();
  }
}

document.addEventListener("DOMContentLoaded", init);
