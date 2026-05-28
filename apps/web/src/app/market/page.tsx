'use client';

import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { api } from '@/lib/api';
import { formatPrice, rarityBadgeClass, cn } from '@/lib/utils';
import { Badge, Skeleton, Input, Button, EmptyState } from '@/components/ui';
import { Search, SlidersHorizontal, LayoutGrid, List, ChevronDown, X } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';

const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low → High' },
  { value: 'price_desc', label: 'Price: High → Low' },
  { value: 'popular', label: 'Most Viewed' },
];

function ListingGridCard({ listing }: { listing: any }) {
  return (
    <Link href={`/listings/${listing.id}`} className="group card-dark overflow-hidden transition-all hover:border-sand-600/40 hover:card-glow">
      <div className="relative aspect-square overflow-hidden bg-dark-800">
        <Image src={listing.item.imageUrl || '/placeholder.png'} alt={listing.item.name} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width:640px) 50vw,25vw" />
        <span className={cn('absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold', rarityBadgeClass(listing.item.rarity))}>
          {listing.item.rarity}
        </span>
      </div>
      <div className="p-3">
        <p className="truncate text-sm font-semibold text-slate-200 group-hover:text-sand-300 transition-colors">{listing.item.name}</p>
        {listing.item.collection && <p className="truncate text-xs text-slate-500">{listing.item.collection.name}</p>}
        <div className="mt-2 flex items-center justify-between">
          <span className="font-bold text-sand-400">{formatPrice(listing.priceUsd)}</span>
          <span className="text-xs text-slate-600">{listing.seller.username}</span>
        </div>
      </div>
    </Link>
  );
}

function ListingTableRow({ listing }: { listing: any }) {
  return (
    <Link href={`/listings/${listing.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-dark-800/50">
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-dark-700">
        <Image src={listing.item.thumbnailUrl || listing.item.imageUrl || '/placeholder.png'} alt={listing.item.name} width={40} height={40} className="h-full w-full object-cover" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="truncate text-sm font-medium text-slate-200">{listing.item.name}</p>
        <p className="text-xs text-slate-500">{listing.item.collection?.name ?? listing.item.category?.name ?? '—'}</p>
      </div>
      <span className={cn('hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline-block', rarityBadgeClass(listing.item.rarity))}>
        {listing.item.rarity}
      </span>
      <span className="text-xs text-slate-500">{listing.seller.username}</span>
      <span className="ml-2 font-bold text-sand-400">{formatPrice(listing.priceUsd)}</span>
    </Link>
  );
}

export default function MarketPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [rarity, setRarity] = useState(searchParams.get('rarity') ?? '');
  const [sortBy, setSortBy] = useState<string>(searchParams.get('sort') ?? 'newest');
  const [minPrice, setMinPrice] = useState(searchParams.get('min') ?? '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max') ?? '');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const debouncedSearch = useDebounce(search, 400);

  const queryParams = {
    q: debouncedSearch || undefined,
    rarity: rarity || undefined,
    sortBy,
    minPrice: minPrice ? parseInt(minPrice) * 100 : undefined,
    maxPrice: maxPrice ? parseInt(maxPrice) * 100 : undefined,
    page,
    limit: 24,
  };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['listings', 'search', queryParams],
    queryFn: () => api.listings.search(queryParams),
    placeholderData: (prev) => prev,
  });

  const { data: categoriesData } = useQuery({ queryKey: ['categories'], queryFn: () => api.items.categories() });

  const listings = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const clearFilters = () => { setSearch(''); setRarity(''); setMinPrice(''); setMaxPrice(''); setSortBy('newest'); setPage(1); };
  const hasFilters = search || rarity || minPrice || maxPrice;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Market</h1>
          <p className="text-sm text-slate-500">{total.toLocaleString()} listing{total !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setViewMode('grid')} className={cn('rounded-lg p-2 transition-colors', viewMode === 'grid' ? 'bg-dark-700 text-sand-400' : 'text-slate-500 hover:bg-dark-800')}>
            <LayoutGrid size={18} />
          </button>
          <button onClick={() => setViewMode('list')} className={cn('rounded-lg p-2 transition-colors', viewMode === 'list' ? 'bg-dark-700 text-sand-400' : 'text-slate-500 hover:bg-dark-800')}>
            <List size={18} />
          </button>
        </div>
      </div>

      {/* Search + filter bar */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search items…"
            className="w-full rounded-lg border border-dark-600 bg-dark-800 py-2.5 pl-9 pr-4 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-sand-500/50 focus:ring-1 focus:ring-sand-500/30"
          />
        </div>
        <div className="flex gap-2">
          <select value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(1); }} className="rounded-lg border border-dark-600 bg-dark-800 px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-sand-500/50">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button onClick={() => setShowFilters(!showFilters)} className={cn('flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors', showFilters ? 'border-sand-600/50 bg-sand-500/10 text-sand-400' : 'border-dark-600 bg-dark-800 text-slate-400 hover:bg-dark-700')}>
            <SlidersHorizontal size={14} /> Filters
          </button>
          {hasFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1 rounded-lg border border-dark-600 bg-dark-800 px-3 text-sm text-slate-500 hover:text-red-400">
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Expanded filters */}
      {showFilters && (
        <div className="mb-6 rounded-xl border border-dark-700 bg-dark-900/60 p-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">Rarity</label>
              <div className="flex flex-wrap gap-1.5">
                {RARITIES.map((r) => (
                  <button key={r} onClick={() => { setRarity(rarity === r ? '' : r); setPage(1); }}
                    className={cn('rounded-full px-2.5 py-1 text-xs font-medium transition-colors', rarity === r ? rarityBadgeClass(r) + ' ring-1 ring-current' : 'border border-dark-600 bg-dark-800 text-slate-400 hover:bg-dark-700')}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">Min Price ($)</label>
              <input value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setPage(1); }} type="number" min="0" placeholder="0.00"
                className="w-full rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-slate-200 outline-none focus:border-sand-500/50" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">Max Price ($)</label>
              <input value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }} type="number" min="0" placeholder="No limit"
                className="w-full rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-slate-200 outline-none focus:border-sand-500/50" />
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {isLoading ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="card-dark overflow-hidden">
                <Skeleton className="aspect-square w-full rounded-none" />
                <div className="space-y-2 p-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-dark-700 overflow-hidden rounded-xl border border-dark-700">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        )
      ) : listings.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No listings found"
          description="Try adjusting your search or filters"
          action={hasFilters ? <button onClick={clearFilters} className="text-sm text-sand-400 hover:text-sand-300">Clear all filters</button> : undefined}
        />
      ) : viewMode === 'grid' ? (
        <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6', isFetching && 'opacity-70 transition-opacity')}>
          {listings.map((l: any) => <ListingGridCard key={l.id} listing={l} />)}
        </div>
      ) : (
        <div className={cn('divide-y divide-dark-700 overflow-hidden rounded-xl border border-dark-700', isFetching && 'opacity-70')}>
          {listings.map((l: any) => <ListingTableRow key={l.id} listing={l} />)}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</Button>
          <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next →</Button>
        </div>
      )}
    </div>
  );
}
