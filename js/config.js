/**
 * Amma Pastries E-City — Centralized Business Configuration
 * Edit WhatsApp number, store address, and business policies in this single file.
 */

export const BUSINESS_CONFIG = {
  brandName: "Amma Pastries E-City",
  tagline: "Freshly Baked Happiness, Made with Love.",
  subTagline:
    "From delicious cakes to freshly baked treats and traditional snacks, discover the taste of Amma Pastries.",
  shortDescription:
    "At Amma Pastries E-City, we believe every bite should bring happiness. From delicious cakes and freshly baked bakery treats to traditional snacks and crispy favourites, we bring quality, freshness and taste together.",

  // Official Bakery Logo Configuration
  // Drop your original logo file at assets/logo/amma-pastries-logo.jpg (or update src below)
  logo: {
    src: "assets/logo/amma-pastries-logo.jpg",
    alt: "Amma Pastries E-City Official Logo",
  },

  // Custom Domain Configuration (update with your domain, e.g. "https://ammapastriesecity.com")
  siteUrl: "",

  // WhatsApp Ordering Configuration
  // Format: country code + 10-digit number without '+' or spaces
  whatsappNumber: "918150952899",
  whatsappDisplay: "+91 8150952899",
  whatsappBaseUrl: "https://wa.me/918150952899",

  // Store Location
  locationShort: "Electronic City, Bengaluru",
  storeAddress:
    "Next to Bharat Petrol Pump, Opposite BESCOM Sub Division, Sai Baba Temple Road, Hulimangala Main Road, Hobli, Electronic City Phase I, Jigani, Bengaluru, Karnataka 560105.",

  // Social Media (set to null/empty when not available — UI will not show fake links)
  instagramUrl: null,

  // Ordering & Delivery Rules
  orderingOptions: {
    delivery: true,
    pickup: true,
  },
  deliveryChargeNotice:
    "Delivery charges will be confirmed by our team on WhatsApp.",
  confirmationNotice:
    "Your order is confirmed only after our team responds and confirms on WhatsApp.",

  // Currency
  currencySymbol: "₹",

  // Owner Admin Dashboard & Live Publishing Configuration
  admin: {
    // Change this passcode in js/config.js before sharing your live admin URL
    passcode: "amma2026",
    githubOwner: "ammapastriesecity-a11y",
    githubRepo: "santhosh-amma-pastries",
    githubBranch: "main",
    catalogPath: "data/catalog.json",
    uploadsDir: "images/uploads",
  },
};
