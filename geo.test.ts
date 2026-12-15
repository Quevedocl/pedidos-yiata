import { describe, expect, it } from "vitest";
import { clampMoney, courierPayout, estimateEta, haversineKm, travelMinutes } from "./geo";

describe("haversineKm", () => {
  it("devuelve 0 para el mismo punto", () => {
    expect(haversineKm(-32.88, -71.25, -32.88, -71.25)).toBe(0);
  });

  it("calcula una distancia urbana razonable en Quillota", () => {
    // Plaza de Armas de Quillota a un punto en Arrau (aprox. 2 km)
    const distance = haversineKm(-32.8805, -71.249, -32.8955, -71.2595);
    expect(distance).toBeGreaterThan(1.5);
    expect(distance).toBeLessThan(2.6);
  });

  it("es simétrica", () => {
    const a = haversineKm(-32.88, -71.25, -32.9, -71.27);
    const b = haversineKm(-32.9, -71.27, -32.88, -71.25);
    expect(a).toBeCloseTo(b, 10);
  });
});

describe("tiempos de viaje y ETA", () => {
  it("nunca baja de 6 minutos de viaje", () => {
    expect(travelMinutes(0)).toBe(6);
    expect(travelMinutes(0.2)).toBe(6);
  });

  it("suma preparación, viaje y margen", () => {
    const eta = estimateEta(20, 2);
    expect(eta).toBeGreaterThan(20);
    expect(eta).toBe(20 + travelMinutes(2) + 4);
  });

  it("mantiene un mínimo de 10 minutos", () => {
    expect(estimateEta(0, 0)).toBe(10);
    expect(estimateEta(1, 0)).toBe(11);
  });
});

describe("pago al repartidor", () => {
  it("aplica base más kilómetro y redondea a la centena", () => {
    expect(courierPayout(2.4, 1200, 350)).toBe(2000);
    expect(courierPayout(0, 1200, 350)).toBe(1200);
  });

  it("ignora distancias negativas", () => {
    expect(courierPayout(-3, 1000, 300)).toBe(1000);
  });

  it("clampMoney nunca devuelve negativos", () => {
    expect(clampMoney(-500)).toBe(0);
    expect(clampMoney(1499.6)).toBe(1500);
  });
});
