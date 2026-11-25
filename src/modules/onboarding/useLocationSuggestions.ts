import { useEffect, useState } from 'react';
import { searchPhilippinePlaces, type PlaceSuggestion } from '../../lib/places';

/**
 * Debounces `query` and fetches city/municipality suggestions from Nominatim,
 * discarding any in-flight request that a newer keystroke has superseded.
 */
export function useLocationSuggestions(query: string) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      searchPhilippinePlaces(trimmed, controller.signal)
        .then(results => { setSuggestions(results); setLoading(false); })
        .catch(error => {
          if (error instanceof Error && error.name === 'AbortError') return;
          setSuggestions([]);
          setLoading(false);
        });
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return { suggestions, loading };
}
