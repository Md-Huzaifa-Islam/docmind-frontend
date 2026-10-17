import type { Metadata } from 'next';
import Script from 'next/script';

export const metadata: Metadata = {
  title: { absolute: 'Northwind Cloud — demo website' },
  description: 'A fictional company website with the DocMind widget embedded.',
};

const KEY = process.env.NEXT_PUBLIC_DEMO_KB_KEY ?? 'pk_northwind_demo';

const FEATURES = [
  {
    title: 'Projects & tasks',
    text: 'Plan work in boards, lists and timelines. Automations move tasks for you.',
  },
  {
    title: 'Single sign-on',
    text: 'SAML SSO with Okta and Microsoft Entra ID on Business and Enterprise.',
  },
  {
    title: 'Developer API',
    text: 'A REST API with scoped keys, webhooks and generous rate limits.',
  },
];

const PLANS = [
  { name: 'Starter', price: 'Free', note: 'Up to 3 users' },
  { name: 'Team', price: '$12', note: 'per user / month, billed annually' },
  { name: 'Business', price: '$24', note: 'per user / month, billed annually' },
];

/** A fake company site (plain styles, no app chrome) that embeds the widget exactly like a
 * customer would: one script tag. Try “Can I get a refund?” in the bubble. */
export default function WidgetDemoPage() {
  return (
    <div className="min-h-dvh bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-8 place-items-center rounded-lg bg-emerald-600 text-white">
              N
            </span>{' '}
            Northwind Cloud
          </span>
          <nav className="hidden gap-6 text-sm text-slate-600 sm:flex" aria-label="Demo site">
            <span>Product</span>
            <span>Pricing</span>
            <span>Docs</span>
            <span>Support</span>
          </nav>
        </div>
      </header>
      <main>
        <section className="mx-auto max-w-5xl px-6 py-20">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
            Demo website · not a real company
          </p>
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
            The workspace where teams ship together.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">
            Questions about pricing, SSO, the API or refunds? Use the help bubble in the corner — it
            answers from our documentation and shows its sources.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <span className="rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white">
              Start free trial
            </span>
            <span className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium">
              Talk to sales
            </span>
          </div>
        </section>
        <section className="border-y border-slate-200 bg-slate-50">
          <div className="mx-auto grid max-w-5xl gap-6 px-6 py-14 sm:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title}>
                <h2 className="font-semibold">{f.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-6 py-14">
          <h2 className="text-2xl font-bold">Pricing</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className="rounded-xl border border-slate-200 p-5">
                <p className="font-semibold">{p.name}</p>
                <p className="mt-2 text-3xl font-bold">{p.price}</p>
                <p className="text-sm text-slate-500">{p.note}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        Northwind Cloud is a fictional product used to demo DocMind. The chat bubble is the
        embeddable widget:{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{`<script src="…/widget.js" data-kb="${KEY}">`}</code>
      </footer>
      <Script src="/widget.js" data-kb={KEY} strategy="afterInteractive" />
    </div>
  );
}
