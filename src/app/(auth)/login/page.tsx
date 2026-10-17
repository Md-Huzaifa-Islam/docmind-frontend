'use client';

import { BadgeCheck, Quote, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { LogoMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';

const DEMO = { email: 'admin@docmind.dev', password: 'Demo1234!' };

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/kbs';
}

function LoginForm() {
  const { login, status } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = safeNext(params.get('next'));

  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, router, next]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-describedby={error ? 'login-error' : undefined}
    >
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && (
        <p id="login-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" loading={busy}>
        Sign in
      </Button>
      <button
        type="button"
        className="w-full rounded-md border border-dashed px-3 py-2 text-left text-xs text-muted-foreground hover:bg-accent"
        onClick={() => {
          setEmail(DEMO.email);
          setPassword(DEMO.password);
        }}
      >
        Demo account: <span className="font-medium text-foreground">{DEMO.email}</span> /{' '}
        {DEMO.password} — click to fill
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-lg font-semibold">
            <LogoMark className="size-8" /> DocMind
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            Answers from your documentation, with sources you can check.
          </p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
      <div className="hidden flex-col justify-center gap-6 bg-sidebar px-12 lg:flex">
        {[
          {
            icon: Quote,
            title: 'Every answer is cited',
            text: 'Citations open the exact passage, highlighted, in the original document.',
          },
          {
            icon: ShieldCheck,
            title: 'No guessing',
            text: 'When the documentation doesn’t cover a question, DocMind says so and offers a handoff.',
          },
          {
            icon: BadgeCheck,
            title: 'Measured, not hoped',
            text: 'A built-in eval harness tracks retrieval hit rate, correctness, faithfulness and refusals.',
          },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex max-w-md gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon className="size-4" aria-hidden />
            </div>
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
