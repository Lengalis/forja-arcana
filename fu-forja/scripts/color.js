const clampByte = c => Math.max(0, Math.min(255, Math.round(c)));
export const rgb = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
export const hex = channels => `#${channels.map(c => clampByte(c).toString(16).padStart(2, "0")).join("")}`;
export const rgbTriplet = channels => channels.map(clampByte).join(" ");
export const mix = (a, b, amount) => a.map((c, i) => c + (b[i] - c) * amount);

export function luminance(channels) {
  const [r, g, b] = channels.map(c => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
