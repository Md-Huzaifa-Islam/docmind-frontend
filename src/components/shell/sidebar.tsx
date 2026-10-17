'use client';

import {
  BarChart3,
  BookOpen,
  FlaskConical,
  Library,
  MessagesSquare,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { Logo } from '@/components/brand';
import { NativeSelect } from '@/components/ui/input';
import { useKbs } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { UserMenu } from './user-menu';

interface NavItem {
  segment: string;
  label: string;
  icon: LucideIcon;
  admin?: boolean;
}

const KB_NAV: NavItem[] = [
  { segment: 'chat', label: 'Chat', icon: MessagesSquare },
  { segment: 'sources', label: 'Sources', icon: BookOpen, admin: true },
  { segment: 'evals', label: 'Evals', icon: FlaskConical, admin: true },
  { segment: 'analytics', label: 'Analytics', icon: BarChart3, admin: true },
  { segment: 'settings', label: 'Settings', icon: Settings, admin: true },
];

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const kbs = useKbs();
  const kbId = params.id;
  const section = kbId ? pathname.split('/')[3] : undefined;

  const link = (href: string, label: string, Icon: LucideIcon, active: boolean) => (
    <li key={href}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
          active && 'bg-accent font-medium text-accent-foreground',
        )}
      >
        <Icon className="size-4" aria-hidden />
        {label}
      </Link>
    </li>
  );

  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="px-1.5 pt-1">
        <Logo />
      </div>
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto">
        <ul className="space-y-0.5">
          {link('/kbs', 'Knowledge bases', Library, pathname === '/kbs')}
        </ul>
        {kbId && (
          <div>
            <label
              htmlFor="kb-switch"
              className="mb-1 block px-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground/80"
            >
              Knowledge base
            </label>
            <NativeSelect
              id="kb-switch"
              className="mb-2 h-8 text-sm"
              value={kbId}
              onChange={(e) => {
                router.push(`/kbs/${e.target.value}/${section ?? 'chat'}`);
                onNavigate?.();
              }}
            >
              {(kbs.data ?? []).map((kb) => (
                <option key={kb.id} value={kb.id}>
                  {kb.name}
                </option>
              ))}
            </NativeSelect>
            <ul className="space-y-0.5">
              {KB_NAV.filter((i) => !i.admin || isAdmin).map((i) =>
                link(`/kbs/${kbId}/${i.segment}`, i.label, i.icon, section === i.segment),
              )}
            </ul>
          </div>
        )}
      </nav>
      <div className="border-t pt-3">
        <UserMenu />
      </div>
    </div>
  );
}
