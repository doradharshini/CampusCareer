/** "Asha Kumar" -> "AK" for the round avatar. */
export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

/** 0.734 -> 73 */
export function percent(value: number | null | undefined): number {
  return Math.round(Math.max(0, Math.min(1, value ?? 0)) * 100);
}

/** 1536000 -> "1.5 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
