import type { LucideIcon } from 'lucide-react';

export type BadgeTone = 'violet' | 'rose' | 'mint' | 'peach' | 'sky' | 'accent';

// [from, to, glow]. The same in light and dark: the badge is a saturated object on a tinted surface.
const TONES: Record<BadgeTone, readonly [string, string, string]> = {
  violet: ['#A78BFA', '#6D28D9', '109 40 217'],
  rose: ['#FB7185', '#BE123C', '190 18 60'],
  mint: ['#34D399', '#047857', '4 120 87'],
  peach: ['#FDA45A', '#C2410C', '194 65 12'],
  sky: ['#38BDF8', '#0369A1', '3 105 161'],
  accent: ['#F472B6', '#BE185D', '190 24 93'],
};

interface IconBadgeProps {
  icon: LucideIcon;
  tone: BadgeTone;
  /** Pixel size of the round badge. */
  size?: number;
  className?: string;
}

/** A glossy round icon badge with a colored glow, used to anchor cards and list rows. */
export function IconBadge({ icon: Icon, tone, size = 52, className = '' }: IconBadgeProps) {
  const [from, to, glow] = TONES[tone];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid shrink-0 place-items-center rounded-full text-white ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(150deg, ${from}, ${to})`,
        boxShadow: `0 10px 18px -8px rgb(${glow} / 0.65), inset 0 1.5px 0 rgb(255 255 255 / 0.45), inset 0 -3px 6px rgb(0 0 0 / 0.14)`,
      }}
    >
      <span
        className="pointer-events-none absolute left-[14%] top-[8%] h-[38%] w-[72%] rounded-full"
        style={{ background: 'linear-gradient(180deg, rgb(255 255 255 / 0.4), rgb(255 255 255 / 0))' }}
      />
      <Icon
        className="relative drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]"
        style={{ width: size * 0.48, height: size * 0.48 }}
        strokeWidth={2.2}
        fill="currentColor"
        fillOpacity={0.22}
      />
    </span>
  );
}
