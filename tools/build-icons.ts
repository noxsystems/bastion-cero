/** Draws the icon of the installed game: Sunrev's mask, an eclipse. Usage: pnpm icons:build */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><radialGradient id="glow"><stop offset=".55" stop-color="#ff9a3c" stop-opacity=".75"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
  <rect width="64" height="64" fill="#2a2030"/>
  <circle cx="32" cy="32" r="29" fill="url(#glow)"/>
  <circle cx="32" cy="32" r="17" fill="#120d18" stroke="#ffd27a" stroke-width="3"/>
</svg>`;

await mkdir("public/icons", { recursive: true });
for (const size of [180, 192, 512]) await sharp(Buffer.from(ICON), { density: 72 * (size / 64) }).resize(size).png().toFile(`public/icons/${size}.png`);
