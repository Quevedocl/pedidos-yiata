/** Distancia haversine en kilómetros entre dos coordenadas. */
export function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Minutos de viaje urbano para bicicleta/moto, con margen de preparación. */
export function travelMinutes(distanceKm: number): number {
  return Math.max(6, Math.round(distanceKm * 3.2 + 4));
}

export function estimateEta(prepMinutes: number, distanceKm: number, buffer = 4): number {
  return Math.max(10, Math.round(prepMinutes + travelMinutes(distanceKm) + buffer));
}

/** Pago al repartidor: base + por kilómetro, redondeado a la centena. */
export function courierPayout(distanceKm: number, base: number, perKm: number): number {
  return Math.round((base + perKm * Math.max(0, distanceKm)) / 100) * 100;
}

export function clampMoney(value: number): number {
  return Math.max(0, Math.round(value));
}
