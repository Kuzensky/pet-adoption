export type PlaceSuggestion = { id: string; label: string };

/**
 * City/municipality search via OpenStreetMap's free Nominatim API — no API
 * key required. Scoped to the Philippines since that's where this shelter
 * network operates (see the "Manila time" reminders and barangay copy
 * elsewhere in the app).
 */
export async function searchPhilippinePlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
    format: 'jsonv2', addressdetails: '1', limit: '6', countrycodes: 'ph', q,
  })}`;
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) return [];
  const results = await response.json() as Array<{
    place_id: number; display_name: string;
    address?: Record<string, string>;
  }>;
  return results.map(result => {
    const address = result.address ?? {};
    const place = address.city || address.town || address.municipality || address.village || address.suburb;
    const province = address.province || address.state;
    return { id: String(result.place_id), label: [place, province].filter(Boolean).join(', ') || result.display_name };
  });
}
