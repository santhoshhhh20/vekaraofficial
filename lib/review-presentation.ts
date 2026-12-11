export function formatReviewAuthorName(displayName: string) {
  const pieces = displayName.trim().split(/\s+/).filter(Boolean);
  return pieces.length > 1 ? `${pieces[0]} ${pieces.at(-1)?.[0] ?? ""}.` : pieces[0] ?? "Customer";
}
