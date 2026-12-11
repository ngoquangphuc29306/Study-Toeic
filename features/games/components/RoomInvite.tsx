'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Link as LinkIcon } from 'lucide-react';
import { buildRoomInviteUrl } from '../server/rooms';

export function RoomInvite({ code }: { code: string }) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const inviteUrl = buildRoomInviteUrl(code);

  // Dynamically load `qrcode` ONLY on the friend room screen (Plan 14.1)
  useEffect(() => {
    let active = true;
    void import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(inviteUrl, {
          width: 220,
          margin: 1,
          color: { dark: '#1E293B', light: '#FFFFFF' },
        }),
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [inviteUrl]);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType((cur) => (cur === type ? null : cur)), 1800);
    } catch {
      // Fallback ignored on restricted clipboards
    }
  };

  return (
    <section
      aria-label="Mã mời và QR phòng chơi"
      className="rounded-3xl border border-line bg-surface p-5 text-center shadow-[0_8px_24px_rgba(236,72,153,0.08)]"
    >
      <p className="text-[11px] font-extrabold uppercase tracking-widest text-ink-2">
        MÃ MỜI
      </p>
      <p
        data-room-code="true"
        className="mt-1 font-mono text-2xl font-black tracking-[0.28em] text-accent-text"
      >
        {code.split('').join(' ')}
      </p>

      <div className="mx-auto mt-3 flex h-[176px] w-[176px] items-center justify-center rounded-2xl border border-line bg-surface p-2">
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={`Mã QR mời vào phòng ${code}`}
            className="h-full w-full rounded-lg"
          />
        ) : (
          <span className="text-xs font-semibold text-ink-3">Đang tạo QR…</span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void copyText(code, 'code')}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-accent-text transition hover:bg-tint"
        >
          {copiedType === 'code' ? (
            <>
              <Check className="h-3.5 w-3.5 text-ok-text" aria-hidden="true" />
              Đã chép
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Chép mã
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => void copyText(inviteUrl, 'link')}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-accent-text transition hover:bg-tint"
        >
          {copiedType === 'link' ? (
            <>
              <Check className="h-3.5 w-3.5 text-ok-text" aria-hidden="true" />
              Đã chép
            </>
          ) : (
            <>
              <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Chép link
            </>
          )}
        </button>
      </div>

      <p className="mt-3 text-[11px] font-medium text-ink-2">
        Gửi mã mời hoặc QR cho bạn bè. Tối đa <strong className="text-ink">8 người</strong> cùng chơi.
      </p>
    </section>
  );
}
