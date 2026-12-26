/**
 * Amma Pastries E-City — WhatsApp Click-to-Chat Order Message Builder
 * Strictly routes all orders to BUSINESS_CONFIG.whatsappNumber (+91 8150952899).
 * Uses encodeURIComponent() for reliable WhatsApp Web & mobile app compatibility.
 */

import { BUSINESS_CONFIG } from "./config.js";

/**
 * Format an ISO date (YYYY-MM-DD) into a readable date string like "25 Dec 2026".
 */
function formatReadableDate(dateStr) {
  if (!dateStr) return "";
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/**
 * Format a 24-hour time string (HH:MM) into 12-hour format like "5:00 PM".
 */
function formatReadableTime(timeStr) {
  if (!timeStr) return "";
  if (timeStr.includes("AM") || timeStr.includes("PM")) return timeStr;
  try {
    const [hStr, mStr] = timeStr.split(":");
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${mStr} ${suffix}`;
  } catch {
    return timeStr;
  }
}

/**
 * Build a WhatsApp Click-to-Chat URL for a full cart checkout order.
 */
export function buildCartWhatsAppOrder({ cartState, customer }) {
  const sym = BUSINESS_CONFIG.currencySymbol;
  const lines = [];

  lines.push(`Hello ${BUSINESS_CONFIG.brandName}! I would like to place an order.`);
  lines.push("");
  lines.push(`Customer Name: ${customer.name.trim()}`);
  lines.push(`Mobile Number: ${customer.phone.trim()}`);
  lines.push("");
  lines.push("Order Details:");

  cartState.items.forEach((item, index) => {
    const weightPart = item.weight ? ` (${item.weight})` : "";
    const lineTotal = item.price * item.quantity;
    lines.push(
      `${index + 1}. ${item.name}${weightPart} — ${sym}${item.price} × ${item.quantity} = ${sym}${lineTotal}`
    );

    if (item.customization) {
      if (item.customization.message) {
        lines.push(`   • Cake Message: "${item.customization.message}"`);
      }
      if (item.customization.date) {
        lines.push(
          `   • Required Date: ${formatReadableDate(item.customization.date)}`
        );
      }
      if (item.customization.instructions) {
        lines.push(`   • Cake Note: ${item.customization.instructions}`);
      }
    }
  });

  lines.push("");
  lines.push(`Subtotal: ${sym}${cartState.subtotal}`);
  lines.push("");

  const isDelivery = customer.orderType === "delivery";
  lines.push(`Order Type: ${isDelivery ? "Home Delivery" : "Store Pickup"}`);

  if (isDelivery) {
    lines.push(`Delivery Address: ${customer.address.trim()}`);
    lines.push(`Delivery Charges: To be confirmed on WhatsApp`);
  } else {
    lines.push(`Pickup Store: ${BUSINESS_CONFIG.storeAddress}`);
  }

  const prefParts = [];
  if (customer.preferredDate) {
    prefParts.push(formatReadableDate(customer.preferredDate));
  }
  if (customer.preferredTime) {
    prefParts.push(formatReadableTime(customer.preferredTime));
  }
  if (prefParts.length > 0) {
    lines.push(
      `${isDelivery ? "Preferred Delivery" : "Preferred Pickup"} Date & Time: ${prefParts.join(", ")}`
    );
  }

  if (customer.instructions && customer.instructions.trim()) {
    lines.push(`Special Instructions: ${customer.instructions.trim()}`);
  }

  lines.push("");
  lines.push(`Total Amount: ${sym}${cartState.total}`);
  lines.push("");
  lines.push("Please confirm my order. Thank you!");

  const message = lines.join("\n");
  const url = `${BUSINESS_CONFIG.whatsappBaseUrl}?text=${encodeURIComponent(message)}`;

  return { message, url };
}

/**
 * Build a direct WhatsApp Click-to-Chat URL for a custom cake inquiry/order.
 */
export function buildDirectCakeWhatsAppUrl({
  cake,
  quantity = 1,
  message = "",
  date = "",
  instructions = "",
}) {
  const sym = BUSINESS_CONFIG.currencySymbol;
  const total = cake.price * quantity;
  const lines = [
    `Hello ${BUSINESS_CONFIG.brandName}! I would like to order a fresh cream cake.`,
    "",
    `Cake Flavour: ${cake.name}`,
    `Weight: ${cake.weight || "Contact us to confirm"}`,
    `Price: ${sym}${cake.price} × ${quantity} = ${sym}${total}`,
  ];

  if (message.trim()) {
    lines.push(`Custom Cake Message: "${message.trim()}"`);
  }
  if (date.trim()) {
    lines.push(`Required Date: ${formatReadableDate(date.trim())}`);
  }
  if (instructions.trim()) {
    lines.push(`Special Instructions: ${instructions.trim()}`);
  }

  lines.push("");
  lines.push("Please confirm availability and order details. Thank you!");

  const text = lines.join("\n");
  return {
    message: text,
    url: `${BUSINESS_CONFIG.whatsappBaseUrl}?text=${encodeURIComponent(text)}`,
  };
}

/**
 * Build a general WhatsApp inquiry URL (for nav button, hero button, floating button).
 */
export function buildGeneralWhatsAppUrl(
  customText = `Hello ${BUSINESS_CONFIG.brandName}! I would like to place an order or enquire about your bakery menu.`
) {
  return `${BUSINESS_CONFIG.whatsappBaseUrl}?text=${encodeURIComponent(customText)}`;
}
