import type { City, Forecast } from "@/domain/types";

export const testCity: City = {
  id: 1,
  name: "Testville",
  country: "Testland",
  latitude: 30.2,
  longitude: -92.0,
};

export function makeForecast(temperatureC = 20): Forecast {
  return {
    timezone: "America/Chicago",
    current: {
      time: "2026-11-22T10:00",
      temperatureC,
      apparentTemperatureC: temperatureC - 1,
      humidityPercent: 60,
      windSpeedKmh: 12,
      weatherCode: 1,
      isDay: true,
    },
    daily: ["2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"].map((date) => ({
      date,
      weatherCode: 2,
      maxC: temperatureC + 3,
      minC: temperatureC - 5,
      precipitationProbability: 10,
    })),
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Deterministic pseudo-random generator (mulberry32) for repeatable experiments. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
