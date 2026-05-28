'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice, cn, rarityBadgeClass } from '@/lib/utils';
import { Button, Card, Input, Badge } from '@/components/ui';
import { RefreshCw, CheckCircle, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

export default function SellPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [price, setPrice] = useState('');
  const [step, setStep] = useState<'select' | 'price' | 'done'>('select');

  const { data: inventoryData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => api.inventory.get(),
  });

  const syncMutation = useMutation({
    mutationFn: () => api.inventory.sync(),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['inventory'] }); toast.success('Inventory synced'); },
    onError: () => toast.error('Sync failed'),
  });

  const listMutation = useMutation({
    mutationFn: () => api.listings.create({ itemId: selectedItem.item.id, priceUsd: Math.round(parseFloat(price) * 100) }),
    onSuccess: (data) => {
      toast.success('Listing created!');
      setStep('done');
      queryClient.invalidateQueries({ queryKey: ['myListings'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message ?? 'Failed to create listing'),
  });

  const inventory = inventoryData?.data ?? [];
  const priceCents = price ? Math.round(parseFloat(price) * 100) : 0;
  const fee = Math.round(priceCents * 0.02);
  const proceeds = priceCents - fee;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-bold text-slate-100">Sell an Item</h1>
      <p className="mb-6 text-sm text-slate-500">List your S&box cosmetics for sale. 2% fee on completed sales.</p>

      {/* Step indicator */}
      <div className="mb-6 flex items-center gap-2">
        {['Select Item', 'Set Price', 'Done'].map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={cn('flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
              i < ['select', 'price', 'done'].indexOf(step) ? 'bg-sand-500 text-dark-950' :
              ['select', 'price', 'done'].indexOf(step) === i ? 'bg-sand-500/20 text-sand-400 ring-1 ring-sand-500/40' :
              'bg-dark-700 text-slate-500')}>
              {i + 1}
            </div>
            <span className={cn('text-sm', ['select', 'price', 'done'].indexOf(step) === i ? 'text-slate-200 font-medium' : 'text-slate-500')}>{s}</span>
            {i < 2 && <div className="h-px w-8 bg-dark-700" />}
          </div>
        ))}
      </div>

      {/* Step 1: Select item */}
      {step === 'select' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-slate-200">Your Inventory</h2>
            <Button variant="secondary" size="sm" loading={syncMutation.isPending || isFetching} onClick={() => syncMutation.mutate()}>
              <RefreshCw size={14} /> Sync
            </Button>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-xl bg-dark-700" />
              ))}
            </div>
          ) : inventory.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <Package size={32} className="text-slate-600" />
              <p className="text-slate-400">No items found</p>
              <p className="text-sm text-slate-600">Sync your Steam inventory to see your S&box items</p>
              <Button onClick={() => syncMutation.mutate()} loading={syncMutation.isPending} size="sm">
                <RefreshCw size={14} /> Sync Inventory
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {inventory.map((ownership: any) => (
                <button
                  key={ownership.id}
                  onClick={() => { setSelectedItem(ownership); setStep('price'); }}
                  disabled={!ownership.tradable}
                  className={cn(
                    'group relative aspect-square overflow-hidden rounded-xl border transition-all',
                    ownership.tradable
                      ? 'border-dark-600 hover:border-sand-500/50 hover:card-glow'
                      : 'border-dark-700 opacity-40 cursor-not-allowed',
                  )}>
                  <Image src={ownership.item.imageUrl || '/placeholder.png'} alt={ownership.item.name} fill className="object-cover" sizes="120px" />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-950/80 to-transparent" />
                  <div className="absolute bottom-1 left-1 right-1">
                    <p className="truncate text-[10px] font-medium text-slate-200">{ownership.item.name}</p>
                    <span className={cn('text-[9px] font-semibold', rarityBadgeClass(ownership.item.rarity))}>{ownership.item.rarity}</span>
                  </div>
                  {!ownership.tradable && (
                    <div className="absolute inset-0 flex items-center justify-center bg-dark-950/60">
                      <span className="text-xs font-medium text-slate-400">Not tradable</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Step 2: Set price */}
      {step === 'price' && selectedItem && (
        <Card className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-dark-700">
              <Image src={selectedItem.item.imageUrl || '/placeholder.png'} alt={selectedItem.item.name} width={64} height={64} className="h-full w-full object-cover" />
            </div>
            <div>
              <p className="font-semibold text-slate-200">{selectedItem.item.name}</p>
              <span className={cn('text-xs font-medium', rarityBadgeClass(selectedItem.item.rarity))}>{selectedItem.item.rarity}</span>
              {selectedItem.item.avgSalePrice && (
                <p className="text-xs text-slate-500 mt-0.5">Avg sale: {formatPrice(selectedItem.item.avgSalePrice)}</p>
              )}
            </div>
          </div>

          <Input
            label="Listing price (USD)"
            type="number"
            min="1.00"
            step="0.01"
            placeholder="e.g. 24.99"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />

          {priceCents > 0 && (
            <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3 text-sm space-y-2">
              <div className="flex justify-between text-slate-400"><span>Listing price</span><span>{formatPrice(priceCents)}</span></div>
              <div className="flex justify-between text-slate-400"><span>Platform fee (2%)</span><span>-{formatPrice(fee)}</span></div>
              <div className="flex justify-between font-semibold text-green-400 border-t border-dark-700 pt-2"><span>You receive</span><span>{formatPrice(proceeds)}</span></div>
            </div>
          )}

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => { setStep('select'); setSelectedItem(null); }}>← Back</Button>
            <Button className="flex-1" disabled={priceCents < 100} loading={listMutation.isPending} onClick={() => listMutation.mutate()}>
              Publish Listing
            </Button>
          </div>
        </Card>
      )}

      {/* Step 3: Done */}
      {step === 'done' && (
        <Card className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-900/40">
            <CheckCircle size={28} className="text-green-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Listing live!</p>
            <p className="mt-1 text-sm text-slate-400">{selectedItem?.item?.name} is now listed for {formatPrice(priceCents)}.</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setStep('select'); setSelectedItem(null); setPrice(''); }} className="text-sm text-slate-400 hover:text-slate-200">List another</button>
            <Button onClick={() => router.push('/dashboard')}>Go to Dashboard</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
