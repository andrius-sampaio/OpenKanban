import sharp from "sharp";
import fs from "node:fs";

const svg = fs.readFileSync("public/app-icon.svg");

await sharp(svg).resize(192, 192).png().toFile("public/pwa-192x192.png");
await sharp(svg).resize(512, 512).png().toFile("public/pwa-512x512.png");
await sharp(svg).resize(180, 180).png().toFile("public/apple-touch-icon.png");

const inner = await sharp(svg).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#0079BF" } })
  .composite([{ input: inner, gravity: "center" }])
  .png()
  .toFile("public/pwa-maskable-512x512.png");

console.log("Ícones PWA gerados em public/.");
