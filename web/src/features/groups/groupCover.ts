const covers = ["ciudadela", "umbral", "valle"];
export function groupCover(id: string) {
  const hash = Array.from(id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return `/art/${covers[hash % covers.length]}.webp`;
}
