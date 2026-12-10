'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChartNoAxesCombined, ChevronDown, Shield, Trophy, Users } from 'lucide-react';

const destinations = [
  { href: '/app/progress/community', label: 'Bảng xếp hạng', icon: Trophy },
  { href: '/app/progress', label: 'Tiến độ cá nhân', icon: ChartNoAxesCombined },
  { href: '/app/progress/privacy', label: 'Quyền riêng tư và hỗ trợ', icon: Shield },
] as const;

export function CommunityMenu({ active, onNavigate }: { active: boolean; onNavigate?: (href: string) => void }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const id = useId();
  const hoverPreview = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelClose = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div ref={root} className="relative"
      onPointerEnter={event => { if (event.pointerType === 'mouse') { cancelClose(); if (!open) hoverPreview.current = true; setOpen(true); } }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') timer.current = setTimeout(() => {
        if (!root.current?.contains(document.activeElement)) setOpen(false);
      }, 140); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => { if (event.key === 'Escape') { hoverPreview.current = false; cancelClose(); setOpen(false); trigger.current?.focus(); } }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={id}
        onClick={() => { cancelClose(); if (hoverPreview.current) { hoverPreview.current = false; setOpen(true); } else setOpen(value => !value); }}
        className={`flex min-h-10 items-center gap-1.5 rounded-lg px-2 py-2 text-xs sm:px-2.5 sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 ${active || open ? 'bg-pink-50 text-pink-700' : 'text-gray-600 hover:bg-pink-50 hover:text-pink-700'}`}>
        <Users aria-hidden="true" className="h-4 w-4" /><span>Cộng đồng</span>
        <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <nav id={id} aria-label="Cộng đồng" className="absolute right-0 top-full z-50 w-64 max-w-[calc(100vw-1.5rem)] pt-2">
        <ul className="rounded-2xl border border-pink-100 bg-white p-1.5 shadow-lg shadow-pink-950/10">
          {destinations.map(({ href, label, icon: Icon }) => <li key={href}>
            <Link href={href} prefetch={false} aria-current={pathname === href ? 'page' : undefined} onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              // Leave-study guards restore focus to a control that survives the closed popup.
              trigger.current?.focus();
              setOpen(false);
              if (onNavigate) { event.preventDefault(); onNavigate(href); }
            }} className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-pink-50 hover:text-pink-700 aria-[current=page]:bg-pink-50 aria-[current=page]:text-pink-700 aria-[current=page]:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500">
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-pink-600" />{label}
            </Link>
          </li>)}
        </ul>
      </nav>}
    </div>
  );
}
