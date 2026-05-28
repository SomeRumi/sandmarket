'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/utils';
import { Card, Button, Input } from '@/components/ui';
import { ArrowLeft, CheckCircle, AlertTriangle, Info } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function WithdrawPage() {
  const qc = useQueryClient();
  const [amount, setAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('bank');
  const [accountDetails, setAccountDetails] = useState({ accountName: '', accountNumber: '', routingNumber: '' });
  const [submitted, setSubmitted] = useState(false);

  const { data: walletData } = useQuery({ queryKey: ['wallet'], queryFn: () => api.wallet.get() });
  const wallet = walletData?.data;
  const available = wallet?.availableBalance ?? 0;

  const amountCents = amount ? Math.round(parseFloat(amount) * 100) : 0;
  const isValid = amountCents >= 1000 && amountCents <= 200000 && amountCents <= available && accountDetails.accountName.length > 2;

  const withdrawMutation = useMutation({
    mutationFn: () => api.withdrawals.request({
      amountCents,
      payoutMethod,
      payoutDetails: accountDetails,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallet'] });
      setSubmitted(true);
    },
    onError: (err: any) => toast.error(err.response?.data?.message ?? 'Withdrawal request failed'),
  });

  if (submitted) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <Card className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-900/40">
            <CheckCircle size={28} className="text-blue-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Withdrawal requested</p>
            <p className="mt-1 text-sm text-slate-400">
              Your withdrawal of {formatPrice(amountCents)} is under review and will be processed within 1–3 business days.
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/wallet"><Button variant="secondary">View wallet</Button></Link>
            <Link href="/dashboard"><Button>Dashboard</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/wallet" className="rounded-lg p-2 text-slate-400 hover:bg-dark-800">
          <ArrowLeft size={18} />
        </Link>
        <h1 className="text-xl font-bold text-slate-100">Withdraw Funds</h1>
      </div>

      <Card className="space-y-5">
        {/* Balance */}
        <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3">
          <p className="text-xs text-slate-500">Available to withdraw</p>
          <p className="text-2xl font-bold text-sand-400">{formatPrice(available)}</p>
        </div>

        {/* Notice */}
        <div className="flex items-start gap-2 rounded-lg border border-blue-700/30 bg-blue-900/10 p-3 text-sm text-blue-300">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>Withdrawals are reviewed before processing. Allow 1–3 business days for bank transfers.</span>
        </div>

        {/* Amount */}
        <Input
          label="Withdrawal amount (USD)"
          type="number"
          min="10.00"
          max="2000.00"
          step="0.01"
          placeholder="50.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={amountCents > available ? 'Exceeds available balance' : amountCents > 0 && amountCents < 1000 ? 'Minimum withdrawal is $10' : undefined}
        />

        {/* Payout method */}
        <div>
          <label className="mb-2 block text-xs font-medium text-slate-400">Payout method</label>
          <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)}
            className="w-full rounded-lg border border-dark-600 bg-dark-800 px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-sand-500/50">
            <option value="bank">Bank transfer (ACH)</option>
            <option value="paypal">PayPal</option>
            <option value="wise">Wise</option>
          </select>
        </div>

        {/* Bank details */}
        <div className="space-y-3">
          <Input label="Account holder name" placeholder="John Smith" value={accountDetails.accountName}
            onChange={(e) => setAccountDetails({ ...accountDetails, accountName: e.target.value })} />
          {payoutMethod === 'bank' && (
            <>
              <Input label="Account number" placeholder="000123456789" value={accountDetails.accountNumber}
                onChange={(e) => setAccountDetails({ ...accountDetails, accountNumber: e.target.value })} />
              <Input label="Routing number (ABA)" placeholder="021000021" value={accountDetails.routingNumber}
                onChange={(e) => setAccountDetails({ ...accountDetails, routingNumber: e.target.value })} />
            </>
          )}
          {payoutMethod === 'paypal' && (
            <Input label="PayPal email" placeholder="you@example.com" value={accountDetails.accountNumber}
              onChange={(e) => setAccountDetails({ ...accountDetails, accountNumber: e.target.value })} />
          )}
        </div>

        {amountCents > 0 && amountCents <= available && (
          <div className="rounded-lg border border-dark-700 bg-dark-800/60 px-4 py-3 text-sm space-y-1">
            <div className="flex justify-between text-slate-400"><span>Withdrawal amount</span><span>{formatPrice(amountCents)}</span></div>
            <div className="flex justify-between font-semibold text-slate-200 border-t border-dark-700 pt-2"><span>You receive</span><span>{formatPrice(amountCents)}</span></div>
          </div>
        )}

        <Button className="w-full" size="lg" disabled={!isValid} loading={withdrawMutation.isPending}
          onClick={() => withdrawMutation.mutate()}>
          Request Withdrawal
        </Button>

        <p className="text-center text-xs text-slate-600">
          By requesting a withdrawal you agree to our{' '}
          <Link href="/terms" className="underline hover:text-slate-400">Terms of Service</Link>
        </p>
      </Card>
    </div>
  );
}
