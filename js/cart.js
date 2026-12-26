/**
 * Amma Pastries E-City — Shopping Cart Engine
 * Persists cart state in localStorage and notifies subscribers on every mutation.
 * Supports both regular products and customized cakes (with message, date, instructions).
 */

const STORAGE_KEY = "amma_pastries_ecity_cart_v1";

class CartStore {
  constructor() {
    this.items = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  _notify() {
    this._save();
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  /**
   * Build a unique cart line key so customized cakes with different messages/dates
   * stay separate while identical items merge quantities cleanly.
   */
  _makeKey(productId, customization = null) {
    if (!customization) return productId;
    const parts = [
      productId,
      (customization.message || "").trim().toLowerCase(),
      (customization.date || "").trim(),
      (customization.instructions || "").trim().toLowerCase(),
    ];
    return parts.join("::");
  }

  addItem(product, qty = 1, customization = null) {
    const cleanQty = Math.max(1, parseInt(qty, 10) || 1);
    const key = this._makeKey(product.id, customization);
    const existing = this.items.find((item) => item.key === key);

    if (existing) {
      existing.quantity += cleanQty;
    } else {
      this.items.push({
        key,
        id: product.id,
        name: product.name,
        price: product.price,
        weight: product.weight || "",
        image: product.image,
        isCake: Boolean(product.isCake),
        quantity: cleanQty,
        customization: customization
          ? {
              message: (customization.message || "").trim(),
              date: (customization.date || "").trim(),
              instructions: (customization.instructions || "").trim(),
            }
          : null,
      });
    }
    this._notify();
  }

  updateQuantity(key, delta) {
    const idx = this.items.findIndex((item) => item.key === key);
    if (idx === -1) return;
    const nextQty = this.items[idx].quantity + delta;
    if (nextQty <= 0) {
      this.items.splice(idx, 1);
    } else {
      this.items[idx].quantity = nextQty;
    }
    this._notify();
  }

  setQuantity(key, quantity) {
    const idx = this.items.findIndex((item) => item.key === key);
    if (idx === -1) return;
    const cleanQty = parseInt(quantity, 10) || 0;
    if (cleanQty <= 0) {
      this.items.splice(idx, 1);
    } else {
      this.items[idx].quantity = cleanQty;
    }
    this._notify();
  }

  removeItem(key) {
    this.items = this.items.filter((item) => item.key !== key);
    this._notify();
  }

  clear() {
    this.items = [];
    this._notify();
  }

  getProductQuantity(productId) {
    return this.items
      .filter((item) => item.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0);
  }

  getState() {
    const totalItems = this.items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = this.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    return {
      items: this.items.map((item) => ({ ...item })),
      totalItems,
      subtotal,
      total: subtotal, // Delivery charges are never added automatically
    };
  }
}

export const cart = new CartStore();
