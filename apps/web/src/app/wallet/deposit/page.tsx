'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/utils';
import { Button, Card, Input } from '@/components/ui';
import { Shield, ArrowLeft, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

const PRESET_AMOUNTS = [1000, 2500, 5000, 10000, 25000]; // cents

export default function DepositPage() {
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'amount' | 'processing' | 'done'>('amount');
  const [customAmount, setCustomAmount] = useState('');

  const { data: configData } = useQuery({
    queryKey: ['deposit-config'],
    queryFn: () => api.deposits.config(),
  });

  const config = configData?.data;
  const minAmount = config?.minAmountCents ?? 500;
  const maxAmount = config?.maxAmountCents ?? 500000;

  const selectedCents = customAmount
    ? Math.round(parseFloat(customAmount) * 100)
    : amount ? parseInt(amount) : 0;

  const isValid = selectedCents >= minAmount && selectedCents <= maxAmount;

  const createIntentMutation = useMutation({
    mutationFn: () => api.deposits.createIntent(selectedCents),
    onSuccess: () => {
      // In production: redirect to Stripe hosted checkout or use Elements
      // For this implementation we simulate a successful dev deposit
      setStep('processing');
      setTimeout(() => setStep('done'), 2000);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message ?? 'Failed to create payment intent');
    },
  });

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/wallet" className="rounded-lg p-2 text-slate-400 hover:bg-dark-800">
          <ArrowLeft size={18} />
        </Link>
        <h1 className="text-xl font-bold text-slate-100">Deposit Funds</h1>
      </div>

      {step === 'amount' && (
        <Card className="space-y-6">
          <div>
            <p className="mb-1 text-xs text-slate-500">Select amount</p>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_AMOUNTS.map((cents) => (
                <button key={cents}
                  onClick={() => { setAmount(String(cents)); setCustomAmount(''); }}
                  className={`rounded-lg border py-2.5 text-sm font-semibold transition-colors ${
                    amount === String(cents) && !customAmount
                      ? 'border-sand-500/50 bg-sand-500/10 text-sand-400'
                      : 'border-dark-600 bg-dark-800 text-slate-300 hover:bg-dark-700'
                  }`}>
                  {formatPrice(cents)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Input
              label="Or enter custom amount ($)"
              type="number"
              min={minAmount / 100}
              max={maxAmount / 100}
              step="0.01"
              placeholder={`${minAmount / 100}.00`}
              value={customAmount}
              onChange={(e) => { setCustomAmount(e.target.value); setAmount(''); }}
            />
            <p className="mt-1 text-xs text-slate-600">
              Min: {formatPrice(minAmount)} · Max: {formatPrice(maxAmount)}
            </p>
          </div>

          {selectedCents > 0 && (
            <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Deposit amount</span><span>{formatPrice(selectedCents)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-200 border-t border-dark-700 mt-2 pt-2">
                <span>Wallet credit</span><span>{formatPrice(selectedCents)}</span>
              </div>
            </div>
          )}

          <Button className="w-full" size="lg" disabled={!isValid} loading={createIntentMutation.isPending} onClick={() => createIntentMutation.mutate()}>
            Continue to Payment
          </Button>

          <div className="flex flex-col gap-1 text-xs text-slate-600">
            <div className="flex items-center gap-2"><Shield size={11} /> Payments processed securely via Stripe</div>
            <div className="flex items-center gap-2"><Shield size={11} /> Funds credited instantly upon payment confirmation</div>
          </div>
        </Card>
      )}

      {step === 'processing' && (
        <Card className="flex flex-col items-center gap-4 py-12">
          <svg className="h-10 w-10 animate-spin text-sand-400" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="font-semibold text-slate-200">Processing payment…</p>
          <p className="text-sm text-slate-500">This usually takes a few seconds.</p>
        </Card>
      )}

      {step === 'done' && (
        <Card className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-900/40">
            <CheckCircle size={28} className="text-green-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Deposit complete!</p>
            <p className="mt-1 text-sm text-slate-400">{formatPrice(selectedCents)} has been added to your wallet.</p>
          </div>
          <div className="flex gap-3">
            <Link href="/wallet"><Button variant="secondary">View wallet</Button></Link>
            <Link href="/market"><Button>Browse market</Button></Link>
          </div>
        </Card>
      )}
    </div>
  );
}
