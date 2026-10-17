/**
 * DocMind embeddable widget.
 *
 *   <script src="https://YOUR-DOCMIND/widget.js" data-kb="pk_..." defer></script>
 *
 * Optional attributes: data-api (API origin, defaults to the script's origin),
 * data-color / data-title / data-welcome (override the saved theme), data-open="true".
 * Everything renders inside a Shadow DOM, so the host page's CSS can't leak in or out.
 */
import { readSse } from '../../src/lib/sse';
import { excerpt, parseAnswer, randomId, readableOn } from './format';
import { CSS } from './styles';

interface Citation {
  marker: number;
  chunkId: string;
  documentTitle: string;
  headingPath: string;
  pageNumber: number | null;
}
interface Message {
  id: string;
  content: string;
  citations: Citation[];
  refused: boolean;
}
interface Config {
  kbName: string;
  title: string;
  color: string;
  welcomeMessage: string;
  supportUrl: string | null;
  starters: string[];
}

const ICON_CHAT =
  '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const ICON_CLOSE =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const ICON_SEND =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 14-7-4 14-3-6-7-1z"/></svg>';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function storage(kind: 'local' | 'session') {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

class DocMindWidget {
  private root: ShadowRoot;
  private panel!: HTMLDivElement;
  private launcher!: HTMLButtonElement;
  private list!: HTMLDivElement;
  private input!: HTMLTextAreaElement;
  private sendBtn!: HTMLButtonElement;
  private config: Config | null = null;
  private conversationId: string | null;
  private anonId: string;
  private busy = false;

  constructor(
    private readonly key: string,
    private readonly api: string,
    private readonly overrides: Partial<Config>,
    openOnLoad: boolean,
  ) {
    const host = el('div');
    host.setAttribute('data-docmind-widget', '');
    document.body.appendChild(host);
    this.root = host.attachShadow({ mode: 'open' });
    const style = el('style');
    style.textContent = CSS;
    this.root.appendChild(style);

    const local = storage('local');
    this.anonId = local?.getItem(`docmind:anon:${key}`) ?? randomId();
    local?.setItem(`docmind:anon:${key}`, this.anonId);
    this.conversationId = storage('session')?.getItem(`docmind:conv:${key}`) ?? null;

    this.build();
    void this.loadConfig().then(() => {
      if (openOnLoad) this.toggle(true);
    });
  }

  private url(path: string) {
    return `${this.api}/api/v1/public/${encodeURIComponent(this.key)}${path}`;
  }

  private async loadConfig() {
    try {
      const res = await fetch(this.url('/config'));
      if (!res.ok) throw new Error(String(res.status));
      this.config = { ...((await res.json()) as Config), ...this.overrides };
    } catch {
      this.config = {
        kbName: '',
        title: 'Help',
        color: '#4f46e5',
        welcomeMessage: 'The assistant is unavailable right now.',
        supportUrl: null,
        starters: [],
        ...this.overrides,
      };
    }
    this.applyTheme();
    this.renderWelcome();
  }

  private applyTheme() {
    const c = this.config!;
    const host = this.root.host as HTMLElement;
    host.style.setProperty('--dm-color', c.color);
    host.style.setProperty('--dm-on-color', readableOn(c.color));
    this.root.querySelector('.dm-title')!.textContent = c.title;
    this.panel.setAttribute('aria-label', c.title);
  }

  private build() {
    this.launcher = el('button', 'dm-launcher');
    this.launcher.type = 'button';
    this.launcher.setAttribute('aria-label', 'Open help chat');
    this.launcher.setAttribute('aria-expanded', 'false');
    this.launcher.innerHTML = ICON_CHAT;
    this.launcher.addEventListener('click', () => this.toggle());

    this.panel = el('div', 'dm-panel');
    this.panel.setAttribute('role', 'dialog');
    this.panel.hidden = true;

    const header = el('div', 'dm-header');
    const title = el('div', 'dm-title', 'Help');
    const close = el('button', 'dm-icon');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close chat');
    close.innerHTML = ICON_CLOSE;
    close.addEventListener('click', () => this.toggle(false));
    header.append(title, close);

    this.list = el('div', 'dm-list');
    this.list.setAttribute('aria-live', 'polite');

    const form = el('form', 'dm-form');
    this.input = el('textarea', 'dm-input');
    this.input.rows = 1;
    this.input.maxLength = 1000;
    this.input.placeholder = 'Ask a question…';
    this.input.setAttribute('aria-label', 'Your question');
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void this.ask(this.input.value);
      }
    });
    this.sendBtn = el('button', 'dm-send');
    this.sendBtn.type = 'submit';
    this.sendBtn.setAttribute('aria-label', 'Send');
    this.sendBtn.innerHTML = ICON_SEND;
    form.append(this.input, this.sendBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.ask(this.input.value);
    });

    const foot = el('div', 'dm-foot', 'Answers come from our documentation, with sources.');
    this.panel.append(header, this.list, form, foot);
    this.panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.toggle(false);
    });
    this.root.append(this.panel, this.launcher);
  }

  toggle(open = this.panel.hidden) {
    this.panel.hidden = !open;
    this.launcher.setAttribute('aria-expanded', String(open));
    this.launcher.setAttribute('aria-label', open ? 'Close help chat' : 'Open help chat');
    if (open) setTimeout(() => this.input.focus(), 30);
    else this.launcher.focus();
  }

  private renderWelcome() {
    const c = this.config!;
    this.list.replaceChildren();
    this.list.append(el('div', 'dm-bubble dm-bot', c.welcomeMessage));
    if (c.starters.length) {
      const chips = el('div', 'dm-starters');
      for (const q of c.starters) {
        const b = el('button', 'dm-starter', q);
        b.type = 'button';
        b.addEventListener('click', () => void this.ask(q));
        chips.append(b);
      }
      this.list.append(chips);
    }
  }

  private scroll() {
    this.list.scrollTop = this.list.scrollHeight;
  }

  private async ask(text: string) {
    const question = text.trim();
    if (!question || this.busy) return;
    this.busy = true;
    this.sendBtn.disabled = true;
    this.input.value = '';
    this.root.querySelector('.dm-starters')?.remove();
    this.list.append(el('div', 'dm-bubble dm-user', question));
    const bot = el('div', 'dm-bubble dm-bot dm-streaming');
    this.list.append(bot);
    this.scroll();
    let streamed = '';
    try {
      const send = () =>
        fetch(this.url('/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify({
            anonId: this.anonId,
            conversationId: this.conversationId,
            message: question,
          }),
        });
      let res = await send();
      if (res.status === 404 && this.conversationId) {
        // The stored conversation is gone (deleted, or the KB was reset): start a new one.
        this.conversationId = null;
        storage('session')?.removeItem(`docmind:conv:${this.key}`);
        res = await send();
      }
      if (res.status === 429)
        throw new Error('You’re sending messages quickly. Please wait a minute and try again.');
      if (!res.ok) throw new Error('The assistant is unavailable right now.');
      await readSse(res, ({ event, data }) => {
        const d = data as Record<string, unknown>;
        if (event === 'meta') {
          this.conversationId = d.conversationId as string;
          storage('session')?.setItem(`docmind:conv:${this.key}`, this.conversationId);
        } else if (event === 'delta') {
          streamed += d.text as string;
          bot.textContent = streamed;
          this.scroll();
        } else if (event === 'done') {
          this.renderAnswer(bot, d.message as Message, d.supportUrl as string | null);
        } else if (event === 'error') {
          throw new Error((d.message as string) || 'Something went wrong.');
        }
      });
    } catch (e) {
      bot.classList.add('dm-error');
      bot.textContent = e instanceof Error ? e.message : 'Something went wrong.';
    } finally {
      bot.classList.remove('dm-streaming');
      this.busy = false;
      this.sendBtn.disabled = false;
      this.scroll();
    }
  }

  private renderAnswer(bot: HTMLElement, msg: Message, supportUrl: string | null) {
    bot.replaceChildren();
    if (msg.refused) {
      bot.classList.add('dm-refused');
      bot.append(el('p', '', msg.content));
      const href = supportUrl ?? this.config?.supportUrl;
      if (href && /^(https?:|mailto:)/i.test(href)) {
        const a = el('a', 'dm-support', 'Contact support');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        bot.append(a);
      }
      return;
    }
    const byMarker = new Map(msg.citations.map((c) => [c.marker, c]));
    let list: HTMLUListElement | null = null;
    for (const block of parseAnswer(msg.content, [...byMarker.keys()])) {
      const node = el(block.kind === 'li' ? 'li' : 'p');
      for (const seg of block.segments) {
        if (seg.type === 'text') node.append(document.createTextNode(seg.value));
        else node.append(this.chip(byMarker.get(seg.marker)!, bot));
      }
      if (block.kind === 'li') {
        if (!list) {
          list = el('ul');
          bot.append(list);
        }
        list.append(node);
      } else {
        list = null;
        bot.append(node);
      }
    }
    const meta = el('div', 'dm-meta');
    meta.append(
      this.feedbackButton(msg.id, 1, 'Helpful', '👍'),
      this.feedbackButton(msg.id, -1, 'Not helpful', '👎'),
    );
    bot.append(meta);
  }

  private chip(c: Citation, bot: HTMLElement) {
    const b = el('button', 'dm-chip', String(c.marker));
    b.type = 'button';
    b.title = c.documentTitle + (c.pageNumber ? ` · page ${c.pageNumber}` : '');
    b.setAttribute('aria-label', `Source ${c.marker}: ${c.documentTitle}`);
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => void this.showSource(c, bot, b));
    return b;
  }

  private async showSource(c: Citation, bot: HTMLElement, chip: HTMLButtonElement) {
    const existing = bot.querySelector<HTMLElement>(`[data-source="${c.chunkId}"]`);
    if (existing) {
      existing.remove();
      chip.setAttribute('aria-expanded', 'false');
      return;
    }
    bot.querySelectorAll('.dm-source').forEach((n) => n.remove());
    bot.querySelectorAll('.dm-chip').forEach((n) => n.setAttribute('aria-expanded', 'false'));
    chip.setAttribute('aria-expanded', 'true');
    const card = el('div', 'dm-source');
    card.dataset.source = c.chunkId;
    const head = el('div', 'dm-source-title', `[${c.marker}] ${c.documentTitle}`);
    const sub = el(
      'div',
      'dm-source-sub',
      [c.headingPath, c.pageNumber ? `page ${c.pageNumber}` : ''].filter(Boolean).join(' · '),
    );
    const body = el('div', 'dm-source-body', 'Loading…');
    card.append(head, sub, body);
    bot.insertBefore(card, bot.querySelector('.dm-meta'));
    this.scroll();
    try {
      const res = await fetch(this.url(`/chunks/${encodeURIComponent(c.chunkId)}`));
      if (!res.ok) throw new Error();
      const v = (await res.json()) as {
        context: { text: string; highlightStart: number; highlightEnd: number };
      };
      const [before, passage, after] = excerpt(
        v.context.text,
        v.context.highlightStart,
        v.context.highlightEnd,
      );
      const mark = el('mark', '', passage);
      body.replaceChildren(document.createTextNode(before), mark, document.createTextNode(after));
    } catch {
      body.textContent = 'This source is no longer available.';
    }
  }

  private feedbackButton(messageId: string, rating: 1 | -1, label: string, glyph: string) {
    const b = el('button', 'dm-fb', glyph);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', async () => {
      const res = await fetch(this.url(`/messages/${encodeURIComponent(messageId)}/feedback`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anonId: this.anonId, rating }),
      }).catch(() => null);
      if (res?.ok) {
        b.parentElement
          ?.querySelectorAll('.dm-fb')
          .forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
      }
    });
    return b;
  }
}

function boot() {
  const script =
    (document.currentScript as HTMLScriptElement | null) ??
    document.querySelector<HTMLScriptElement>('script[src*="widget.js"][data-kb]');
  if (!script) return;
  const key = script.dataset.kb;
  if (!key) {
    console.warn('[DocMind] widget.js needs a data-kb attribute');
    return;
  }
  const api = (script.dataset.api ?? new URL(script.src, window.location.href).origin).replace(
    /\/+$/,
    '',
  );
  const overrides: Partial<Config> = {};
  if (script.dataset.color && /^#[0-9a-f]{6}$/i.test(script.dataset.color))
    overrides.color = script.dataset.color;
  if (script.dataset.title) overrides.title = script.dataset.title;
  if (script.dataset.welcome) overrides.welcomeMessage = script.dataset.welcome;
  const start = () => new DocMindWidget(key, api, overrides, script.dataset.open === 'true');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}

boot();
