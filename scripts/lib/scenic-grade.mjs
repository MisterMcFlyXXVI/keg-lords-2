/* Keg Lords — regional palette grade for the scenic paintings.
 *
 * The uploads are already close to their region, so this is a small
 * correction, never a repaint:
 *   roar  — every green leaf is graded to ash brown (zero green grass)
 *   wilds — a moody desaturation and a cool, damp shadow
 * Runs after the ocean key, before the PNG encode.
 */
export function gradePixels(px, w, h, mode) {
  if (!mode) return;
  const n = w * h;
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    if (px[p + 3] < 8) continue;
    let r = px[p], g = px[p + 1], b = px[p + 2];
    if (mode === 'roar') {
      if (g > r + 6 && g > b + 6) {
        const t = Math.min(1, (g - Math.max(r, b)) / 26);
        r = Math.round(r * (1 - t) + 112 * t);
        g = Math.round(g * (1 - t) + 94 * t);
        b = Math.round(b * (1 - t) + 72 * t);
      }
    } else if (mode === 'wilds') {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = Math.round((r * 0.3 + l * 0.7) * 0.96);
      g = Math.round((g * 0.3 + l * 0.7) * 0.96);
      b = Math.round((b * 0.3 + l * 0.7) * 0.96);
      r = Math.max(0, r - 5);
      b = Math.min(255, b + 7);
    }
    px[p] = r; px[p + 1] = g; px[p + 2] = b;
  }
}
