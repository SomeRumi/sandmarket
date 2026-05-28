'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { Button, Input, Card } from '@/components/ui';
import { MessageCircle, Shield, Wallet, ShoppingBag, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const HELP_TOPICS = [
  { icon: ShoppingBag, title: 'Buying & Orders', href: '/faq#buying', desc: 'How purchases work, transfer status, receipts' },
  { icon: Wallet, title: 'Deposits & Withdrawals', href: '/faq#wallet', desc: 'Adding funds, cashing out, limits' },
  { icon: Shield, title: 'Disputes & Refunds', href: '/faq#disputes', desc: 'Open a dispute, evidence, resolutions' },
  { icon: MessageCircle, title: 'Account & Security', href: '/faq#account', desc: 'Login issues, 2FA, linked accounts' },
];

export default function SupportPage() {
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const orderId = searchParams.get('orderId') ?? '';

  const [form, setForm] = useState({ subject: '', orderId, message: '', email: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!form.subject || !form.message) {
      toast.error('Please fill in subject and message');
      return;
    }
    // In production: POST to /api/v1/support with form data
    await new Promise((r) => setTimeout(r, 500));
    setSubmitted(true);
    toast.success('Support ticket submitted');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-slate-100">Support</h1>
        <p className="mt-2 text-slate-500">We typically respond within 24 hours on business days.</p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Help topics */}
        <div>
          <h2 className="mb-4 font-semibold text-slate-200">Common topics</h2>
          <div className="space-y-3">
            {HELP_TOPICS.map(({ icon: Icon, title, href, desc }) => (
              <Link
                key={href}
                href={href}
                className="flex items-start gap-3 rounded-xl border border-dark-700 bg-dark-900/60 p-4 transition-colors hover:border-dark-600"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-dark-700">
                  <Icon size={16} className="text-sand-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-200">{title}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-dark-700 bg-dark-900/60 p-4">
            <p className="text-sm font-semibold text-slate-200">📧 Email support</p>
            <p className="mt-1 text-sm text-slate-500">
              For urgent issues: <a href="mailto:support@example.com" className="text-sand-400 hover:text-sand-300">support@example.com</a>
            </p>
          </div>
        </div>

        {/* Contact form */}
        <div>
          <h2 className="mb-4 font-semibold text-slate-200">Submit a ticket</h2>
          {submitted ? (
            <Card className="flex flex-col items-center gap-4 py-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-900/40">
                <HelpCircle size={28} className="text-green-400" />
              </div>
              <div>
                <p className="font-bold text-slate-100">Ticket submitted!</p>
                <p className="mt-1 text-sm text-slate-400">We'll reply within 24 hours. Check your notifications for updates.</p>
              </div>
              <Button variant="secondary" onClick={() => setSubmitted(false)}>Submit another</Button>
            </Card>
          ) : (
            <Card className="space-y-4">
              {!isAuthenticated && (
                <Input
                  label="Your email"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              )}
              <Input
                label="Subject"
                placeholder="Brief description of your issue"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
              {orderId && (
                <Input
                  label="Order ID"
                  value={form.orderId}
                  onChange={(e) => setForm({ ...form, orderId: e.target.value })}
                />
              )}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-400">Message</label>
                <textarea
                  rows={5}
                  placeholder="Please describe your issue in detail…"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-sand-500/50 resize-none"
                />
              </div>
              <Button className="w-full" onClick={handleSubmit}>Submit Ticket</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
