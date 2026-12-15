import { describe, expect, it } from "vitest";
import type { businesses } from "../../drizzle/schema";
import { computeQuote } from "./orders";

type Business = typeof businesses.$inferSelect;

const base: Business = {
  id: 1,
  ownerUserId: 1,
  name: "La Picada del Puerto",
  slug: "la-picada",
  category: "restaurantes",
  tagline: null,
  description: null,
  phone: null,
  addressLine: "Calle Prat 12",
  zone: "Centro",
  lat: "-32.880500",
  lng: "-71.249000",
  coverUrl: null,
  rating: "4.8",
  ratingCount: 10,
  prepTimeMin: 20,
  minOrder: 0,
  commissionPct: 12,
  deliveryEnabled: true,
  deliveryFee: 1500,
  deliveryRadiusKm: "4.0",
  ownDelivery: false,
  pickupEnabled: true,
  isOpen: true,
  pauseReason: null,
  status: "active",
  hours: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// ~1 km al sur del local
const near = { lat: -32.8895, lng: -71.249 };
// ~9 km al sur: fuera del radio de 4 km
const far = { lat: -32.961, lng: -71.249 };

function mode(quote: ReturnType<typeof computeQuote>, key: string) {
  const found = quote.modes.find(m => m.mode === key);
  if (!found) throw new Error(`Modalidad ${key} no encontrada`);
  return found;
}

describe("computeQuote", () => {
  it("habilita delivery de plataforma con cobertura y repartidores conectados", () => {
    const quote = computeQuote(base, near, 2);
    expect(quote.distanceKm).toBeGreaterThan(0);
    expect(mode(quote, "platform").available).toBe(true);
    expect(mode(quote, "platform").fee).toBe(1500);
    expect(mode(quote, "pickup").available).toBe(true);
    expect(mode(quote, "own").available).toBe(false);
  });

  it("no promete delivery de plataforma si no hay repartidores conectados", () => {
    const quote = computeQuote(base, near, 0);
    const platform = mode(quote, "platform");
    expect(platform.available).toBe(false);
    expect(platform.reason).toMatch(/repartidores/i);
    // El retiro sigue disponible como alternativa
    expect(mode(quote, "pickup").available).toBe(true);
  });

  it("rechaza delivery cuando la dirección está fuera del radio", () => {
    const quote = computeQuote(base, far, 3);
    expect(quote.distanceKm).toBeGreaterThan(4);
    expect(mode(quote, "platform").available).toBe(false);
    expect(mode(quote, "platform").reason).toMatch(/cobertura/i);
  });

  it("deshabilita el delivery si el comercio no lo ofrece", () => {
    const quote = computeQuote({ ...base, deliveryEnabled: false }, near, 3);
    expect(mode(quote, "platform").available).toBe(false);
    expect(mode(quote, "own").available).toBe(false);
    expect(mode(quote, "pickup").available).toBe(true);
  });

  it("prioriza el reparto propio cuando el comercio lo usa", () => {
    const quote = computeQuote({ ...base, ownDelivery: true }, near, 3);
    expect(mode(quote, "platform").available).toBe(false);
    expect(mode(quote, "platform").reason).toMatch(/repartidor propio/i);
    expect(mode(quote, "own").available).toBe(true);
    expect(mode(quote, "own").fee).toBe(1500);
  });

  it("respeta el retiro deshabilitado", () => {
    const quote = computeQuote({ ...base, pickupEnabled: false }, near, 3);
    expect(mode(quote, "pickup").available).toBe(false);
  });

  it("sin dirección no calcula distancia pero mantiene modalidades", () => {
    const quote = computeQuote(base, null, 1);
    expect(quote.distanceKm).toBe(0);
    expect(mode(quote, "platform").available).toBe(true);
    expect(mode(quote, "pickup").etaMinutes).toBeGreaterThanOrEqual(10);
  });

  it("calcula la distancia en kilómetros redondeada", () => {
    const quote = computeQuote(base, near, 1);
    expect(quote.distanceKm).toBeGreaterThan(0.8);
    expect(quote.distanceKm).toBeLessThan(1.3);
  });
});
