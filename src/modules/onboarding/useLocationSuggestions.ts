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
    // TODO(human): debounce `query` (e.g. ~400ms), then call
    // searchPhilippinePlaces(query, signal) and set `suggestions`.
    // Make sure a request that's still in flight when `query` changes
    // again (new keystroke, or the field is cleared) never overwrites
    // `suggestions` with its stale result — an AbortController passed as
    // `signal`, combined with the effect's cleanup function, is the usual
    // tool for this. Also toggle `loading` around the request, and clear
    // `suggestions` outright when `query` is too short to search.
  }, [query]);

  return { suggestions, loading };
}
