import { useState } from 'react';
import { useDebounce } from './useDebounce.js';
import { useFetch } from './useFetch.js';

/** State for paginated, searchable, filterable list pages. */
export function useListQuery(fetcher, { initialFilters = {}, limit = 10 } = {}) {
  const [page, setPage] = useState(1);
  const [search, setSearchRaw] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const debounced = useDebounce(search);
  const params = { page, limit, search: debounced, ...filters };
  const result = useFetch(() => fetcher(params), [JSON.stringify(params)]);

  return {
    ...result,
    page,
    setPage,
    search,
    setSearch: (v) => { setSearchRaw(v); setPage(1); },
    filters,
    setFilter: (name, value) => { setFilters((f) => ({ ...f, [name]: value })); setPage(1); },
    params,
  };
}
