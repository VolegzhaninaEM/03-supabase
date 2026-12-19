const maxPreviewLength = 100;

export function previewArgument(value: string): string {
  if (value.length <= maxPreviewLength) return value;
  // Keep the preview within the limit without splitting a UTF-16 surrogate pair.
  const last = maxPreviewLength - 1;
  const end = (value.codePointAt(last) ?? 0) > 0xffff ? last : maxPreviewLength;
  return `${value.slice(0, end)}…`;
}
