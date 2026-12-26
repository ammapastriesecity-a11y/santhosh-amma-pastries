/**
 * Amma Pastries E-City — Shared Catalog & Photo Store
 * Used by both the customer storefront (js/app.js) and Owner Admin Dashboard (js/admin.js).
 *
 * Flow:
 *  - Base menu lives in ./data/catalog.json (falls back to ./js/products.js if unreachable).
 *  - Owner edits are saved immediately in browser localStorage as a draft overlay
 *    so changes can be previewed right away on both /admin and /.
 *  - "Publish Live" uploads any newly added photos to images/uploads/ and commits
 *    the updated data/catalog.json directly to GitHub, triggering Vercel auto-deploy.
 */

import { BUSINESS_CONFIG } from "./config.js?v=20261226h";
import { CATEGORIES, PRODUCTS } from "./products.js?v=20261226h";

export const DRAFT_KEY = "amma_pastries_ecity_catalog_draft_v1";
export const GH_TOKEN_KEY = "amma_pastries_ecity_gh_token_v1";

const VALID_CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));

// ============================================================================
// Draft Storage Helpers
// ============================================================================
function emptyDraft() {
  return { added: [], updated: {}, deleted: [] };
}

export function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return emptyDraft();
    const parsed = JSON.parse(raw);
    return {
      added: Array.isArray(parsed.added) ? parsed.added : [],
      updated:
        parsed.updated && typeof parsed.updated === "object" && !Array.isArray(parsed.updated)
          ? parsed.updated
          : {},
      deleted: Array.isArray(parsed.deleted) ? parsed.deleted : [],
    };
  } catch {
    return emptyDraft();
  }
}

function writeDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (err) {
    if (err && (err.name === "QuotaExceededError" || err.code === 22)) {
      throw new Error(
        "Browser draft storage is full. Please publish your current changes live or use smaller photos before adding more."
      );
    }
    throw new Error("Could not save draft in browser storage.");
  }
}

export function getDraftCount(draft = readDraft()) {
  return (
    draft.added.length +
    Object.keys(draft.updated).length +
    draft.deleted.length
  );
}

export function discardDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

// ============================================================================
// GitHub Token Helpers (stored ONLY in owner's browser localStorage)
// ============================================================================
export function getStoredGitHubToken() {
  try {
    return localStorage.getItem(GH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function saveGitHubToken(token) {
  try {
    const clean = (token || "").trim();
    if (clean) {
      localStorage.setItem(GH_TOKEN_KEY, clean);
    } else {
      localStorage.removeItem(GH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage issues gracefully
  }
}

export function clearGitHubToken() {
  try {
    localStorage.removeItem(GH_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

// ============================================================================
// Slug & Encoding Helpers
// ============================================================================
export function slugify(text) {
  const base = String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "bakery-item";
}

function generateUniqueId(name, existingIds) {
  const base = slugify(name);
  if (!existingIds.has(base)) return base;
  let candidate = "";
  do {
    const suffix = Math.random().toString(36).slice(2, 6);
    candidate = `${base}-${suffix}`;
  } while (existingIds.has(candidate));
  return candidate;
}

/**
 * Safely encode any UTF-8 string (including ₹, ½, –) to base64.
 * Standard btoa() throws InvalidCharacterError on non-Latin1 characters.
 */
export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// ============================================================================
// Catalog Loader
// ============================================================================
async function fetchBaseProducts() {
  try {
    const res = await fetch(`./data/catalog.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.products) && data.products.length > 0) {
      return {
        products: data.products,
        updatedAt: data.updatedAt || null,
        source: "catalog.json",
      };
    }
    throw new Error("Invalid catalog.json format");
  } catch {
    return {
      products: PRODUCTS.map((p) => ({ ...p })),
      updatedAt: null,
      source: "products.js",
    };
  }
}

export async function loadCatalog() {
  const base = await fetchBaseProducts();
  const baseProducts = base.products.map((p) => ({ ...p }));
  const draft = readDraft();
  const deletedSet = new Set(draft.deleted);

  const mergedBase = baseProducts
    .filter((p) => !deletedSet.has(p.id))
    .map((p) => {
      if (draft.updated[p.id]) {
        return { ...p, ...draft.updated[p.id], id: p.id };
      }
      return p;
    });

  // Prepend newly added draft items so owner sees them right at the top
  const addedItems = draft.added.map((p) => ({ ...p }));
  const products = [...addedItems, ...mergedBase];
  const draftCount = getDraftCount(draft);

  return {
    products,
    baseProducts,
    draft,
    hasDraft: draftCount > 0,
    draftCount,
    updatedAt: base.updatedAt,
    source: base.source,
  };
}

// ============================================================================
// Draft Mutations
// ============================================================================
export async function saveProductDraft(productInput, isNew = false) {
  const name = String(productInput.name || "").trim();
  const price = Number(productInput.price);
  const category = String(productInput.category || "").trim();

  if (!name) {
    throw new Error("Product name is required.");
  }
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("Price must be a valid amount greater than ₹0.");
  }
  if (!VALID_CATEGORY_IDS.has(category)) {
    throw new Error("Please select a valid category.");
  }

  const catObj = CATEGORIES.find((c) => c.id === category);
  const draft = readDraft();

  let id = productInput.id;
  if (isNew || !id) {
    const base = await fetchBaseProducts();
    const existingIds = new Set([
      ...base.products.map((p) => p.id),
      ...draft.added.map((p) => p.id),
    ]);
    id = generateUniqueId(name, existingIds);
  }

  const cleanProduct = {
    id,
    name,
    price: Math.round(price),
    weight: String(productInput.weight || "").trim(),
    category,
    menuGroup: productInput.menuGroup || (catObj ? catObj.group : "A"),
    image:
      String(productInput.image || "").trim() ||
      (catObj ? catObj.image : "images/cat-bakery-specials.jpg"),
    bestseller: Boolean(productInput.bestseller),
    featured: Boolean(productInput.featured),
    description: String(productInput.description || "").trim(),
  };

  if (productInput.isCake || category === "fresh-cream-cakes") {
    cleanProduct.isCake = Boolean(productInput.isCake);
  } else {
    delete cleanProduct.isCake;
  }

  if (productInput.weightNote) {
    cleanProduct.weightNote = String(productInput.weightNote).trim();
  }

  if (isNew) {
    // Prepend so newest additions show first
    draft.added = [cleanProduct, ...draft.added.filter((p) => p.id !== id)];
  } else {
    const addedIdx = draft.added.findIndex((p) => p.id === id);
    if (addedIdx !== -1) {
      draft.added[addedIdx] = cleanProduct;
    } else {
      draft.updated[id] = cleanProduct;
      draft.deleted = draft.deleted.filter((delId) => delId !== id);
    }
  }

  writeDraft(draft);
  return cleanProduct;
}

export function deleteProductDraft(productId) {
  if (!productId) return;
  const draft = readDraft();
  const addedIdx = draft.added.findIndex((p) => p.id === productId);

  if (addedIdx !== -1) {
    draft.added.splice(addedIdx, 1);
  } else {
    if (!draft.deleted.includes(productId)) {
      draft.deleted.push(productId);
    }
    delete draft.updated[productId];
  }

  writeDraft(draft);
}

// ============================================================================
// Client-Side Image Compression (keeps localStorage & repo lightweight)
// ============================================================================
export function compressImageFile(
  file,
  { maxWidth = 900, quality = 0.82 } = {}
) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file (JPG, PNG, or WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read the selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        // Fill warm ivory background for transparent PNGs converted to JPEG
        ctx.fillStyle = "#FFF9F0";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const commaIdx = dataUrl.indexOf(",");
        const base64 = dataUrl.slice(commaIdx + 1);
        const sizeKb = Math.round((base64.length * 3) / 4 / 1024);

        resolve({ dataUrl, base64, sizeKb, width, height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// GitHub Contents API Publishing (Triggers Vercel Auto-Deploy)
// ============================================================================
function encodeRepoPath(repoPath) {
  return repoPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

async function githubRequest(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  return res;
}

export async function publishCatalogToGitHub({
  token,
  products,
  onProgress = () => {},
}) {
  const cleanToken = String(token || "").trim();
  if (!cleanToken) {
    throw new Error("Please enter your GitHub Personal Access Token to publish live.");
  }

  const adminCfg = BUSINESS_CONFIG.admin || {};
  const owner = adminCfg.githubOwner;
  const repo = adminCfg.githubRepo;
  const branch = adminCfg.githubBranch || "main";
  const catalogPath = adminCfg.catalogPath || "data/catalog.json";
  const uploadsDir = adminCfg.uploadsDir || "images/uploads";

  if (!owner || !repo) {
    throw new Error("GitHub repository is not configured in js/config.js.");
  }

  const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;

  // 1. Upload any newly attached data:image/* photos to images/uploads/
  const cleanedProducts = products.map((p) => ({ ...p }));
  const photoQueue = cleanedProducts.filter(
    (p) => typeof p.image === "string" && p.image.startsWith("data:image/")
  );

  let uploadedPhotos = 0;
  for (let i = 0; i < photoQueue.length; i++) {
    const item = photoQueue[i];
    onProgress(`Uploading photo ${i + 1} of ${photoQueue.length}: ${item.name}...`);

    const commaIdx = item.image.indexOf(",");
    const mimeMatch = item.image.match(/^data:image\/([a-zA-Z0-9+]+);base64,/);
    const ext = mimeMatch && mimeMatch[1] === "png" ? "png" : mimeMatch && mimeMatch[1] === "webp" ? "webp" : "jpg";
    const base64Content = item.image.slice(commaIdx + 1);
    const filePath = `${uploadsDir}/${slugify(item.id)}-${Date.now()}.${ext}`;

    const uploadRes = await githubRequest(`${apiBase}/${encodeRepoPath(filePath)}`, cleanToken, {
      method: "PUT",
      body: JSON.stringify({
        message: `Upload product photo for ${item.name}`,
        content: base64Content,
        branch,
      }),
    });

    if (!uploadRes.ok) {
      const errBody = await uploadRes.json().catch(() => ({}));
      if (uploadRes.status === 401 || uploadRes.status === 403) {
        throw new Error(
          `GitHub permission error (${uploadRes.status}): Make sure your token has "Contents: Read and write" access to ${owner}/${repo}.`
        );
      }
      throw new Error(
        errBody.message || `Failed to upload photo for ${item.name} (HTTP ${uploadRes.status}).`
      );
    }

    item.image = filePath;
    uploadedPhotos++;
  }

  // 2. Fetch existing SHA of data/catalog.json (if present)
  onProgress("Preparing updated menu catalog...");
  let existingSha = null;
  const getRes = await githubRequest(
    `${apiBase}/${encodeRepoPath(catalogPath)}?ref=${encodeURIComponent(branch)}`,
    cleanToken
  );

  if (getRes.ok) {
    const existingData = await getRes.json();
    existingSha = existingData.sha || null;
  } else if (getRes.status !== 404) {
    const errBody = await getRes.json().catch(() => ({}));
    if (getRes.status === 401 || getRes.status === 403) {
      throw new Error(
        `GitHub authentication failed (${getRes.status}). Check your Personal Access Token and repository permissions.`
      );
    }
    throw new Error(errBody.message || `Could not access ${catalogPath} on GitHub (HTTP ${getRes.status}).`);
  }

  // 3. Commit updated data/catalog.json using UTF-8 safe base64 encoding
  onProgress("Publishing live menu to GitHub...");
  const payloadObj = {
    version: 1,
    updatedAt: new Date().toISOString(),
    products: cleanedProducts,
  };
  const jsonText = JSON.stringify(payloadObj, null, 2) + "\n";
  const contentBase64 = utf8ToBase64(jsonText);

  const commitBody = {
    message: `Update bakery menu via Owner Admin (${cleanedProducts.length} items${
      uploadedPhotos > 0 ? `, ${uploadedPhotos} new photo${uploadedPhotos > 1 ? "s" : ""}` : ""
    })`,
    content: contentBase64,
    branch,
  };
  if (existingSha) commitBody.sha = existingSha;

  const putRes = await githubRequest(`${apiBase}/${encodeRepoPath(catalogPath)}`, cleanToken, {
    method: "PUT",
    body: JSON.stringify(commitBody),
  });

  if (!putRes.ok) {
    const errBody = await putRes.json().catch(() => ({}));
    throw new Error(
      errBody.message || `Failed to publish ${catalogPath} (HTTP ${putRes.status}).`
    );
  }

  const putData = await putRes.json();
  discardDraft();

  return {
    commitUrl: putData.commit?.html_url || `https://github.com/${owner}/${repo}`,
    uploadedPhotos,
    totalProducts: cleanedProducts.length,
    updatedAt: payloadObj.updatedAt,
  };
}

// ============================================================================
// Download JSON Backup
// ============================================================================
export function downloadCatalogJson(products) {
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    products,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "catalog.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
