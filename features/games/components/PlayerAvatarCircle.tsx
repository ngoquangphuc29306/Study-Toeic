export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

/** Shows a signed avatar image when available, else a colored-initials fallback. */
export function PlayerAvatarCircle({
  avatarUrl,
  displayName,
  sizeClassName,
  fallbackClassName,
  onImgError,
}: {
  avatarUrl: string | undefined;
  displayName: string;
  sizeClassName: string;
  fallbackClassName: string;
  onImgError: () => void;
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={displayName}
        onError={onImgError}
        className={`shrink-0 rounded-full object-cover shadow-sm ${sizeClassName}`}
      />
    );
  }
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full font-black text-on-accent shadow-sm ${sizeClassName} ${fallbackClassName}`}
    >
      {getInitials(displayName)}
    </div>
  );
}
