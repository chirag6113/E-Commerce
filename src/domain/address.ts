/** "Gotri lake" → "Near Gotri lake"; leaves "Near Gotri lake" / "opp. bank" as typed. */
export function landmarkPhrase(landmark: string): string {
  const t = landmark.trim();
  if (!t) return "";
  return /^(near|opp\.?|opposite|behind|beside|next to)\b/i.test(t) ? t : `Near ${t}`;
}
