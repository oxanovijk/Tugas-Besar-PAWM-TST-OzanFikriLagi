import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { CatalogFilters, Destination } from './ApiService';
import { catalog } from './catalog';
import { useResource } from './useResource';

export function useExploreCatalog({ query, region, category }: CatalogFilters) {
  const [allDestinations, setAllDestinations] = useState<Destination[]>([]);
  const hasFocused = useRef(false);
  const load = useCallback(async (signal: AbortSignal) => {
    const destinations = await catalog.listDestinations({ query, region, category }, signal);
    if (!query && !region && !category && !signal.aborted) setAllDestinations(destinations);
    return destinations;
  }, [query, region, category]);
  const resource = useResource(load);
  const { retry } = resource;

  useFocusEffect(useCallback(() => {
    if (hasFocused.current) retry();
    hasFocused.current = true;
  }, [retry]));

  return {
    ...resource,
    categories: [...new Set(allDestinations.map((item) => item.category))].sort(),
    regions: [...new Set(allDestinations.map((item) => item.region))].sort(),
  };
}
