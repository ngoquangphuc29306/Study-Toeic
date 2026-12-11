import Image from 'next/image';

export type PipMood = 'happy' | 'cheer' | 'sleep';

interface PipProps {
  mood?: PipMood;
  /** Accessible name. Omit when the mascot is purely decorative. */
  title?: string;
  className?: string;
  priority?: boolean;
}

/**
 * EasyTOEIC Official 3D Puppy Mascot — fluffy sakura-pink puppy wearing
 * round gold glasses & a pink graduation cap, holding a TOEIC book.
 */
export function Pip({
  title,
  className = 'size-40',
  priority = false,
}: PipProps) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[2rem] bg-[#FAD9DF] ring-4 ring-white/80 shadow-[0_18px_38px_-12px_rgba(219,39,119,0.28)] dark:bg-[#2E1A28] dark:ring-white/10 dark:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)] ${className}`}
      aria-hidden={title ? undefined : true}
    >
      <Image
        src="/mascot/easytoeic-mascot.jpg"
        alt={title ?? ''}
        fill
        sizes="(max-width: 640px) 160px, 240px"
        priority={priority}
        className="object-cover object-center select-none"
      />
    </div>
  );
}
