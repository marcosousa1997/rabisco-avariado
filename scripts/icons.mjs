// Gera os ícones da app a partir de scripts/icone.webp. Correr com: node scripts/icons.mjs
// (o ícone vem do prompt 13 do plano de refresh; enquanto scripts/icone.webp não existir, os ícones atuais ficam como estão)
import sharp from 'sharp';
const SRC = 'scripts/icone.webp', BG = '#FFF6E0', OUT = 'public/icons/';
async function make(name, size, frac) {
  const inner = Math.round(size * frac);
  const art = await sharp(SRC).resize(inner, inner, { fit: 'contain', background: BG }).flatten({ background: BG }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: BG } })
    .composite([{ input: art, gravity: 'center' }]).png().toFile(OUT + name);
}
await make('icon-192-v3.png', 192, 0.96);
await make('icon-512-v3.png', 512, 0.96);
await make('icon-maskable-512-v3.png', 512, 0.8); // zona segura do Android
await make('apple-touch-icon-v3.png', 180, 0.92);
