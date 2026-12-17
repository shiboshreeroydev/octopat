import type { Palette, ElementType } from "./data";

export function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
export { shade };

type Ctx = CanvasRenderingContext2D;
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}
function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawShadow(ctx: Ctx, x: number, y: number, w: number) {
  ctx.fillStyle = "rgba(8,10,24,0.35)";
  ellipse(ctx, x, y, w * 0.42, w * 0.13);
}

/** Chibi HD-2D character. (x,y) = feet centre, h = height px. */
export function drawCharacter(
  ctx: Ctx, x: number, y: number, h: number, pal: Palette, hairStyle: number,
  dir: "down" | "up" | "left" | "right", walkPhase: number, moving: boolean,
  weapon?: ElementType, flash = false, alpha = 1,
) {
  const u = h / 24;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * u * 0.7 : Math.sin(walkPhase * 0.4) * u * 0.25;
  const swing = moving ? Math.sin(walkPhase) * u * 1.6 : 0;
  const flip = dir === "left" ? -1 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y - bob);
  ctx.scale(flip, 1);
  const col = (c: string) => (flash ? "#ffffff" : c);
  // cape
  ctx.fillStyle = col(shade(pal.cape, -18));
  ctx.beginPath();
  ctx.moveTo(-4.4 * u, -15 * u);
  ctx.quadraticCurveTo(-6 * u, -6 * u, -4.6 * u, -0.6 * u);
  ctx.lineTo(4.6 * u, -0.6 * u);
  ctx.quadraticCurveTo(6 * u, -6 * u, 4.4 * u, -15 * u);
  ctx.closePath(); ctx.fill();
  // legs + boots
  ctx.fillStyle = col(shade(pal.outfit, -45));
  rr(ctx, -3.4 * u, -6.4 * u + Math.max(0, swing) * 0.4, 2.6 * u, 5.4 * u, u);
  rr(ctx, 0.8 * u, -6.4 * u + Math.max(0, -swing) * 0.4, 2.6 * u, 5.4 * u, u);
  ctx.fillStyle = col("#3a2c22");
  rr(ctx, -3.8 * u, -1.7 * u + Math.max(0, swing) * 0.4, 3.2 * u, 1.7 * u, u * 0.6);
  rr(ctx, 0.6 * u, -1.7 * u + Math.max(0, -swing) * 0.4, 3.2 * u, 1.7 * u, u * 0.6);
  // torso
  ctx.fillStyle = col(pal.outfit);
  rr(ctx, -4.6 * u, -15.6 * u, 9.2 * u, 9.6 * u, 2.4 * u);
  ctx.fillStyle = col(shade(pal.outfit, 26));
  rr(ctx, -4.6 * u, -15.6 * u, 9.2 * u, 3.4 * u, 2.4 * u);
  // belt + accent sash
  ctx.fillStyle = col("#4a3520");
  ctx.fillRect(-4.6 * u, -8.2 * u, 9.2 * u, 1.5 * u);
  ctx.fillStyle = col(pal.accent);
  ctx.fillRect(-1.1 * u, -8.4 * u, 2.2 * u, 1.9 * u);
  ctx.save();
  ctx.rotate(0.5);
  ctx.fillRect(-1 * u, -17.5 * u, 2 * u, 9 * u);
  ctx.restore();
  // arms
  ctx.fillStyle = col(shade(pal.outfit, -14));
  rr(ctx, -6.6 * u, -15 * u + swing * 0.5, 2.4 * u, 7.4 * u, 1.2 * u);
  rr(ctx, 4.2 * u, -15 * u - swing * 0.5, 2.4 * u, 7.4 * u, 1.2 * u);
  ctx.fillStyle = col(pal.skin);
  ellipse(ctx, -5.4 * u, -7.4 * u + swing * 0.5, 1.25 * u, 1.25 * u);
  ellipse(ctx, 5.4 * u, -7.4 * u - swing * 0.5, 1.25 * u, 1.25 * u);
  // weapon in right hand
  if (weapon && dir !== "up") drawWeapon(ctx, 5.6 * u, -8 * u - swing * 0.5, u, weapon, col);
  // head
  ctx.fillStyle = col(pal.skin);
  ellipse(ctx, 0, -19.4 * u, 4.3 * u, 4.1 * u);
  // ears
  ellipse(ctx, -4.3 * u, -19 * u, 0.9 * u, 1.1 * u);
  ellipse(ctx, 4.3 * u, -19 * u, 0.9 * u, 1.1 * u);
  if (dir !== "up") {
    // eyes
    const ex = dir === "down" ? 0 : 1.4 * u;
    ctx.fillStyle = flash ? "#fff" : "#26202a";
    ellipse(ctx, -1.7 * u + ex, -19.2 * u, 0.55 * u, 0.85 * u);
    ellipse(ctx, 1.7 * u + ex, -19.2 * u, 0.55 * u, 0.85 * u);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ellipse(ctx, -1.55 * u + ex, -19.55 * u, 0.2 * u, 0.28 * u);
    ellipse(ctx, 1.85 * u + ex, -19.55 * u, 0.2 * u, 0.28 * u);
    // blush + mouth
    ctx.fillStyle = "rgba(224,120,110,0.4)";
    ellipse(ctx, -2.9 * u + ex, -17.9 * u, 0.8 * u, 0.45 * u);
    ellipse(ctx, 2.9 * u + ex, -17.9 * u, 0.8 * u, 0.45 * u);
    ctx.strokeStyle = flash ? "#fff" : "#8a5a44";
    ctx.lineWidth = Math.max(1, u * 0.32);
    ctx.beginPath(); ctx.arc(ex, -17.7 * u, 0.85 * u, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  drawHair(ctx, u, pal, hairStyle, dir, col);
  ctx.restore();
}

function drawHair(ctx: Ctx, u: number, pal: Palette, style: number, dir: string, col: (c: string) => string) {
  ctx.fillStyle = col(pal.hair);
  const back = dir === "up";
  switch (style % 8) {
    case 0: // short swept
      ctx.beginPath(); ctx.ellipse(0, -21.6 * u, 4.5 * u, 3.1 * u, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-4.5 * u, -21.4 * u); ctx.lineTo(-1 * u, -19.6 * u); ctx.lineTo(2 * u, -21.2 * u); ctx.lineTo(4.5 * u, -20.2 * u); ctx.lineTo(4.5 * u, -22.4 * u); ctx.lineTo(-4.5 * u, -22.4 * u); ctx.closePath(); ctx.fill();
      break;
    case 1: // long straight
      rr(ctx, -5 * u, -23.4 * u, 10 * u, back ? 13 * u : 9.5 * u, 3.4 * u);
      if (!back) { ctx.fillStyle = col(pal.skin); ellipse(ctx, 0, -19.3 * u, 3.7 * u, 3.7 * u); redrawFace(ctx, u, col); }
      ctx.fillStyle = col(pal.hair);
      ctx.beginPath(); ctx.ellipse(0, -22.3 * u, 4.6 * u, 2.6 * u, 0, Math.PI, 0); ctx.fill();
      break;
    case 2: // spiky
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 1.9 * u - 1.3 * u, -21.8 * u);
        ctx.lineTo(i * 1.9 * u + (i === 0 ? 0 : i * 0.5 * u), -25.6 * u + Math.abs(i) * 0.9 * u);
        ctx.lineTo(i * 1.9 * u + 1.3 * u, -21.8 * u);
        ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, -21.9 * u, 4.5 * u, 2.4 * u, 0, Math.PI, 0); ctx.fill();
      break;
    case 3: // ponytail
      ctx.beginPath(); ctx.ellipse(0, -21.9 * u, 4.5 * u, 2.9 * u, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3.4 * u, -23.4 * u);
      ctx.quadraticCurveTo(7.6 * u, -19 * u, 6.2 * u, -11.5 * u);
      ctx.quadraticCurveTo(4.6 * u, -16 * u, 2.6 * u, -21 * u);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = col(pal.accent); ellipse(ctx, 3.6 * u, -23.2 * u, 1 * u, 1 * u);
      break;
    case 4: // bob + glasses hint
      rr(ctx, -5.1 * u, -23.6 * u, 10.2 * u, 8.6 * u, 3.6 * u);
      if (!back) { ctx.fillStyle = col(pal.skin); ellipse(ctx, 0, -19.2 * u, 3.8 * u, 3.8 * u); redrawFace(ctx, u, col);
        ctx.strokeStyle = col(pal.accent); ctx.lineWidth = Math.max(1, u * 0.3);
        ctx.beginPath(); ctx.arc(-1.7 * u, -19.2 * u, 1.25 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(1.7 * u, -19.2 * u, 1.25 * u, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = col(pal.hair);
      ctx.beginPath(); ctx.ellipse(0, -22.6 * u, 4.7 * u, 2.5 * u, 0, Math.PI, 0); ctx.fill();
      break;
    case 5: // slicked + circlet
      ctx.beginPath(); ctx.ellipse(0, -22 * u, 4.5 * u, 2.8 * u, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = col(pal.accent);
      ctx.fillRect(-4.4 * u, -21.5 * u, 8.8 * u, 0.9 * u);
      ellipse(ctx, 0, -20.9 * u, 0.8 * u, 0.8 * u);
      break;
    case 6: // twin buns, long
      rr(ctx, -5 * u, -23.2 * u, 10 * u, back ? 12 * u : 8.6 * u, 3.4 * u);
      if (!back) { ctx.fillStyle = col(pal.skin); ellipse(ctx, 0, -19.3 * u, 3.7 * u, 3.7 * u); redrawFace(ctx, u, col); }
      ctx.fillStyle = col(pal.hair);
      ellipse(ctx, -4.4 * u, -23.6 * u, 2 * u, 2 * u);
      ellipse(ctx, 4.4 * u, -23.6 * u, 2 * u, 2 * u);
      ctx.beginPath(); ctx.ellipse(0, -22.5 * u, 4.6 * u, 2.4 * u, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = col(pal.accent);
      ellipse(ctx, -4.4 * u, -23.6 * u, 0.8 * u, 0.8 * u);
      ellipse(ctx, 4.4 * u, -23.6 * u, 0.8 * u, 0.8 * u);
      break;
    default: // 7: messy + beard
      ctx.beginPath(); ctx.ellipse(0, -22 * u, 4.6 * u, 3 * u, 0, Math.PI, 0); ctx.fill();
      if (!back) {
        ctx.fillStyle = col(shade(pal.hair, -8));
        ctx.beginPath(); ctx.ellipse(0, -16.6 * u, 3.1 * u, 2.1 * u, 0, 0, Math.PI); ctx.fill();
      }
      break;
  }
}
function redrawFace(ctx: Ctx, u: number, col: (c: string) => string) {
  ctx.fillStyle = col("#26202a");
  ellipse(ctx, -1.7 * u, -19.2 * u, 0.55 * u, 0.85 * u);
  ellipse(ctx, 1.7 * u, -19.2 * u, 0.55 * u, 0.85 * u);
  ctx.fillStyle = "rgba(224,120,110,0.4)";
  ellipse(ctx, -2.9 * u, -17.9 * u, 0.8 * u, 0.45 * u);
  ellipse(ctx, 2.9 * u, -17.9 * u, 0.8 * u, 0.45 * u);
  ctx.strokeStyle = col("#8a5a44"); ctx.lineWidth = Math.max(1, u * 0.32);
  ctx.beginPath(); ctx.arc(0, -17.7 * u, 0.85 * u, 0.25, Math.PI - 0.25); ctx.stroke();
}

function drawWeapon(ctx: Ctx, x: number, y: number, u: number, weapon: ElementType, col: (c: string) => string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
  ctx.fillStyle = col("#5a4230");
  switch (weapon) {
    case "sword":
      ctx.fillRect(-0.45 * u, -1 * u, 0.9 * u, 3 * u);
      ctx.fillStyle = col("#d9e2ee"); ctx.beginPath();
      ctx.moveTo(-0.85 * u, -1 * u); ctx.lineTo(0, -10.5 * u); ctx.lineTo(0.85 * u, -1 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col("#e8b34b"); ctx.fillRect(-1.7 * u, -1.6 * u, 3.4 * u, 0.8 * u);
      break;
    case "spear":
      ctx.fillRect(-0.35 * u, -11 * u, 0.7 * u, 14 * u);
      ctx.fillStyle = col("#d9e2ee"); ctx.beginPath();
      ctx.moveTo(-0.9 * u, -11 * u); ctx.lineTo(0, -14.5 * u); ctx.lineTo(0.9 * u, -11 * u); ctx.closePath(); ctx.fill();
      break;
    case "dagger":
      ctx.fillRect(-0.4 * u, -0.5 * u, 0.8 * u, 2.2 * u);
      ctx.fillStyle = col("#cfd8e6"); ctx.beginPath();
      ctx.moveTo(-0.7 * u, -0.5 * u); ctx.lineTo(0, -6 * u); ctx.lineTo(0.7 * u, -0.5 * u); ctx.closePath(); ctx.fill();
      break;
    case "bow":
      ctx.strokeStyle = col("#7a5230"); ctx.lineWidth = u * 0.55;
      ctx.beginPath(); ctx.arc(0, -4 * u, 6.4 * u, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = col("#e8e2d2"); ctx.lineWidth = Math.max(1, u * 0.22);
      ctx.beginPath();
      ctx.moveTo(Math.cos(-1.25) * 6.4 * u, -4 * u + Math.sin(-1.25) * 6.4 * u);
      ctx.lineTo(Math.cos(1.25) * 6.4 * u, -4 * u + Math.sin(1.25) * 6.4 * u);
      ctx.stroke();
      break;
    case "axe":
      ctx.fillRect(-0.4 * u, -9 * u, 0.8 * u, 12 * u);
      ctx.fillStyle = col("#b8c4d4"); ctx.beginPath();
      ctx.moveTo(0, -9.5 * u); ctx.quadraticCurveTo(4.4 * u, -8.5 * u, 4 * u, -4.5 * u);
      ctx.quadraticCurveTo(2 * u, -6 * u, 0, -6 * u); ctx.closePath(); ctx.fill();
      break;
    default: // staff
      ctx.fillRect(-0.35 * u, -11 * u, 0.7 * u, 14 * u);
      ctx.fillStyle = col("#7db4ff"); ellipse(ctx, 0, -12.2 * u, 1.5 * u, 1.5 * u);
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ellipse(ctx, -0.5 * u, -12.7 * u, 0.5 * u, 0.5 * u);
      break;
  }
  ctx.restore();
}

/** Bust portrait for menus / select screen. Draws into a square canvas of size s. */
export function drawPortrait(ctx: Ctx, s: number, pal: Palette, hairStyle: number) {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, shade(pal.outfit, 42)); g.addColorStop(1, shade(pal.cape, -30));
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  // halo ring
  ctx.strokeStyle = "rgba(232,179,75,0.55)"; ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.arc(s / 2, s * 0.46, s * 0.34, 0, Math.PI * 2); ctx.stroke();
  // shoulders
  ctx.fillStyle = pal.outfit;
  ctx.beginPath(); ctx.ellipse(s / 2, s * 1.08, s * 0.42, s * 0.42, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.72); ctx.lineTo(s * 0.42, s * 0.98); ctx.lineTo(s * 0.58, s * 0.98); ctx.closePath(); ctx.fill();
  // neck + head, reuse character head by translating: draw simplified
  const u = s / 24;
  ctx.save();
  ctx.translate(s / 2, s * 0.98);
  ctx.fillStyle = pal.skin;
  rr(ctx, -1.8 * u, -8.6 * u, 3.6 * u, 3.4 * u, u);
  ellipse(ctx, 0, -11.6 * u, 5.4 * u, 5.2 * u);
  ellipse(ctx, -5.4 * u, -11.1 * u, 1.1 * u, 1.4 * u);
  ellipse(ctx, 5.4 * u, -11.1 * u, 1.1 * u, 1.4 * u);
  ctx.fillStyle = "#26202a";
  ellipse(ctx, -2.1 * u, -11.4 * u, 0.7 * u, 1.05 * u);
  ellipse(ctx, 2.1 * u, -11.4 * u, 0.7 * u, 1.05 * u);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ellipse(ctx, -1.9 * u, -11.8 * u, 0.26 * u, 0.34 * u);
  ellipse(ctx, 2.3 * u, -11.8 * u, 0.26 * u, 0.34 * u);
  ctx.fillStyle = "rgba(224,120,110,0.4)";
  ellipse(ctx, -3.6 * u, -9.8 * u, 1 * u, 0.55 * u);
  ellipse(ctx, 3.6 * u, -9.8 * u, 1 * u, 0.55 * u);
  ctx.strokeStyle = "#8a5a44"; ctx.lineWidth = Math.max(1, u * 0.36);
  ctx.beginPath(); ctx.arc(0, -9.7 * u, 1.05 * u, 0.3, Math.PI - 0.3); ctx.stroke();
  // hair scaled up: draw with bigger unit by reusing drawHair at offset
  ctx.translate(0, 7.8 * u);
  ctx.scale(1.26, 1.26);
  drawHair(ctx, u, pal, hairStyle, "down", (c) => c);
  ctx.restore();
}

/** Enemy sprite. (x,y) feet centre, h height px, t seconds. */
export function drawEnemy(ctx: Ctx, x: number, y: number, h: number, kind: string, pal: Palette, t: number, flash = false, alpha = 1, broken = false) {
  const u = h / 24;
  const bob = Math.sin(t * 2.4 + x * 0.01) * u * (kind === "bat" ? 1.6 : 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y - (kind === "bat" ? h * 0.35 + bob : bob * 0.4));
  if (broken) ctx.rotate(0.06);
  const col = (c: string) => (flash ? "#ffffff" : c);
  switch (kind) {
    case "slime": {
      const sq = 1 + Math.sin(t * 5 + x) * 0.07;
      ctx.fillStyle = col(pal.outfit);
      ctx.beginPath(); ctx.ellipse(0, -6 * u * sq, 8.4 * u, 6.4 * u * sq, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = col(shade(pal.outfit, 34));
      ctx.beginPath(); ctx.ellipse(-2.6 * u, -10.4 * u * sq, 3.4 * u, 2 * u, -0.4, 0, Math.PI * 2); ctx.fill();
      // sprout
      ctx.strokeStyle = col(pal.hair); ctx.lineWidth = u * 0.7;
      ctx.beginPath(); ctx.moveTo(0, -12.2 * u * sq); ctx.quadraticCurveTo(0.4 * u, -14.6 * u, 1.8 * u, -15.4 * u); ctx.stroke();
      ctx.fillStyle = col(pal.accent);
      ctx.beginPath(); ctx.ellipse(2.8 * u, -15.4 * u, 1.9 * u, 1 * u, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col("#1e2a1a");
      ellipse(ctx, -2.8 * u, -6.4 * u, 0.85 * u, 1.2 * u);
      ellipse(ctx, 2.8 * u, -6.4 * u, 0.85 * u, 1.2 * u);
      ctx.strokeStyle = col("#1e2a1a"); ctx.lineWidth = u * 0.4;
      ctx.beginPath(); ctx.arc(0, -4.4 * u, 1.5 * u, 0.3, Math.PI - 0.3); ctx.stroke();
      break;
    }
    case "fox": case "wolf": {
      const wag = Math.sin(t * 6 + x) * 0.25;
      // tail
      ctx.fillStyle = col(shade(pal.outfit, -16));
      ctx.save(); ctx.translate(7.4 * u, -8 * u); ctx.rotate(0.7 + wag);
      ctx.beginPath(); ctx.ellipse(3.4 * u, 0, 4.6 * u, 1.9 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col(pal.accent);
      ctx.beginPath(); ctx.ellipse(7 * u, 0, 1.7 * u, 1.6 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // legs
      ctx.fillStyle = col(shade(pal.outfit, -30));
      for (const lx of [-6, -3.4, 3.6, 6.2]) rr(ctx, lx * u, -5.4 * u, 1.9 * u, 5.4 * u, 0.8 * u);
      // body
      ctx.fillStyle = col(pal.outfit);
      ctx.beginPath(); ctx.ellipse(0, -8.4 * u, 8.6 * u, 4.4 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col(shade(pal.outfit, 26));
      ctx.beginPath(); ctx.ellipse(-1 * u, -10.6 * u, 6.4 * u, 2.4 * u, 0, 0, Math.PI * 2); ctx.fill();
      // head (facing left)
      ctx.fillStyle = col(pal.outfit);
      ellipse(ctx, -8.6 * u, -11.6 * u, 4 * u, 3.6 * u);
      ctx.beginPath(); ctx.moveTo(-11.6 * u, -10.4 * u); ctx.lineTo(-15.4 * u, -8.9 * u); ctx.lineTo(-11.4 * u, -7.9 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col("#2a2026"); ellipse(ctx, -15.2 * u, -8.9 * u, 0.75 * u, 0.65 * u);
      // ears
      ctx.fillStyle = col(shade(pal.outfit, -12));
      for (const ex of [-11, -7.4]) {
        ctx.beginPath(); ctx.moveTo(ex * u, -14.4 * u); ctx.lineTo((ex + 1.1) * u, -18.2 * u); ctx.lineTo((ex + 2.4) * u, -14.2 * u); ctx.closePath(); ctx.fill();
      }
      if (kind === "fox") { // flame tuft
        ctx.fillStyle = col("#f2994a");
        ctx.beginPath(); ctx.moveTo(-8.6 * u, -15 * u);
        ctx.quadraticCurveTo(-7 * u, -19.4 * u, -5.4 * u, -15.2 * u);
        ctx.quadraticCurveTo(-7 * u, -16.4 * u, -8.6 * u, -15 * u); ctx.fill();
      }
      ctx.fillStyle = col(kind === "wolf" ? "#e0655a" : "#2a2026");
      ellipse(ctx, -10.2 * u, -12 * u, 0.6 * u, 0.85 * u);
      // fangs
      ctx.fillStyle = col("#ffffff");
      ctx.beginPath(); ctx.moveTo(-13.6 * u, -8.2 * u); ctx.lineTo(-13 * u, -6.7 * u); ctx.lineTo(-12.3 * u, -8.2 * u); ctx.closePath(); ctx.fill();
      break;
    }
    case "bat": {
      const flap = Math.sin(t * 11 + x) * 0.55;
      ctx.fillStyle = col(pal.outfit);
      for (const s of [-1, 1]) {
        ctx.save(); ctx.scale(s, 1); ctx.rotate(-flap * 0.5);
        ctx.beginPath();
        ctx.moveTo(1.6 * u, -10 * u);
        ctx.quadraticCurveTo(8 * u, -15.5 * u, 13.5 * u, -12.5 * u);
        ctx.quadraticCurveTo(10.5 * u, -10 * u, 11 * u, -6.6 * u);
        ctx.quadraticCurveTo(8 * u, -8.6 * u, 6 * u, -5.4 * u);
        ctx.quadraticCurveTo(4 * u, -8 * u, 1.6 * u, -7 * u);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = col(shade(pal.outfit, 18));
      ellipse(ctx, 0, -9.4 * u, 4 * u, 4.6 * u);
      for (const ex of [-3, 1.2]) {
        ctx.beginPath(); ctx.moveTo(ex * u, -13.2 * u); ctx.lineTo((ex + 0.9) * u, -17.4 * u); ctx.lineTo((ex + 1.9) * u, -13 * u); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = col(pal.accent);
      ellipse(ctx, -1.5 * u, -10.2 * u, 0.65 * u, 0.9 * u);
      ellipse(ctx, 1.5 * u, -10.2 * u, 0.65 * u, 0.9 * u);
      ctx.fillStyle = col("#fff");
      for (const fx of [-1.1, 0.5]) {
        ctx.beginPath(); ctx.moveTo(fx * u, -7.6 * u); ctx.lineTo((fx + 0.4) * u, -6 * u); ctx.lineTo((fx + 0.85) * u, -7.6 * u); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "skeleton": {
      ctx.fillStyle = col(pal.hair);
      // legs
      for (const lx of [-2.6, 1.2]) { rr(ctx, lx * u, -7 * u, 1.6 * u, 7 * u, 0.7 * u); }
      // ribs
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.ellipse(0, (-13.6 + i * 1.7) * u, (4.4 - i * 0.35) * u, 1.15 * u, 0, 0, Math.PI); ctx.fill();
      }
      rr(ctx, -0.8 * u, -15.4 * u, 1.6 * u, 8.6 * u, 0.7 * u);
      // arms
      ctx.save(); ctx.translate(-4.6 * u, -14.6 * u); ctx.rotate(0.5 + Math.sin(t * 2 + x) * 0.12);
      rr(ctx, -0.8 * u, 0, 1.6 * u, 7.6 * u, 0.7 * u); ctx.restore();
      ctx.save(); ctx.translate(4.6 * u, -14.6 * u); ctx.rotate(-0.9);
      rr(ctx, -0.8 * u, 0, 1.6 * u, 7.6 * u, 0.7 * u);
      // rusty sword
      ctx.fillStyle = col("#8a7a5e"); ctx.fillRect(-0.4 * u, 7 * u, 0.8 * u, 7 * u);
      ctx.restore();
      // skull
      ctx.fillStyle = col(pal.hair);
      ellipse(ctx, 0, -19 * u, 4.1 * u, 3.9 * u);
      rr(ctx, -2.2 * u, -16.2 * u, 4.4 * u, 2.2 * u, 0.8 * u);
      ctx.fillStyle = col("#181420");
      ellipse(ctx, -1.6 * u, -19.2 * u, 1.05 * u, 1.3 * u);
      ellipse(ctx, 1.6 * u, -19.2 * u, 1.05 * u, 1.3 * u);
      ctx.fillStyle = col("#7db4ff");
      ellipse(ctx, -1.6 * u, -19.2 * u, 0.4 * u, 0.5 * u);
      ellipse(ctx, 1.6 * u, -19.2 * u, 0.4 * u, 0.5 * u);
      ctx.fillStyle = col("#181420");
      for (let i = -1; i <= 1; i++) ctx.fillRect(i * 1.3 * u - 0.22 * u, -15.6 * u, 0.44 * u, 1.5 * u);
      break;
    }
    case "cultist": case "warden": {
      const big = kind === "warden";
      // robe / armour skirt
      ctx.fillStyle = col(pal.outfit);
      ctx.beginPath();
      ctx.moveTo(-5.4 * u, -15 * u); ctx.lineTo(5.4 * u, -15 * u);
      ctx.lineTo(7 * u, 0); ctx.lineTo(-7 * u, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col(shade(pal.outfit, -26));
      ctx.beginPath(); ctx.moveTo(0, -15 * u); ctx.lineTo(5.4 * u, -15 * u); ctx.lineTo(7 * u, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      // torso
      ctx.fillStyle = col(shade(pal.outfit, 14));
      rr(ctx, -5.2 * u, -19.4 * u, 10.4 * u, 5.6 * u, 2 * u);
      // arms
      ctx.fillStyle = col(pal.outfit);
      rr(ctx, -7.6 * u, -18.6 * u, 2.7 * u, 8.6 * u, 1.3 * u);
      rr(ctx, 4.9 * u, -18.6 * u, 2.7 * u, 8.6 * u, 1.3 * u);
      if (big) {
        // greatsword planted
        ctx.fillStyle = col("#aebacd");
        ctx.beginPath(); ctx.moveTo(7.6 * u, -16 * u); ctx.lineTo(9 * u, -16 * u); ctx.lineTo(8.3 * u, -1 * u); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col(pal.accent); ctx.fillRect(6.2 * u, -17 * u, 4.2 * u, 1 * u);
        // pauldrons
        ctx.fillStyle = col(shade(pal.outfit, 38));
        ellipse(ctx, -6.2 * u, -19 * u, 3 * u, 2.4 * u);
        ellipse(ctx, 6.2 * u, -19 * u, 3 * u, 2.4 * u);
        // horned helm
        ctx.fillStyle = col(shade(pal.outfit, 30));
        ctx.beginPath(); ctx.ellipse(0, -22.4 * u, 4.6 * u, 4.2 * u, 0, Math.PI, 0); ctx.fill();
        rr(ctx, -4.6 * u, -22.6 * u, 9.2 * u, 4.6 * u, 1.6 * u);
        ctx.strokeStyle = col(pal.accent); ctx.lineWidth = u * 1.1;
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(s * 4.2 * u, -24.6 * u);
          ctx.quadraticCurveTo(s * 8.4 * u, -26.4 * u, s * 8.8 * u, -21.6 * u); ctx.stroke();
        }
        ctx.fillStyle = col("#ff5a3a");
        ellipse(ctx, -1.8 * u, -21.4 * u, 0.7 * u, 0.5 * u);
        ellipse(ctx, 1.8 * u, -21.4 * u, 0.7 * u, 0.5 * u);
        // ember core
        const pulse = 0.75 + Math.sin(t * 3.2) * 0.25;
        ctx.fillStyle = `rgba(255,${Math.floor(110 * pulse)},50,${0.85 * pulse})`;
        ellipse(ctx, 0, -16.6 * u, 1.7 * u, 1.7 * u);
      } else {
        // hood
        ctx.fillStyle = col(shade(pal.outfit, -10));
        ctx.beginPath(); ctx.ellipse(0, -21.6 * u, 4.9 * u, 4.8 * u, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col("#160f14");
        ellipse(ctx, 0, -21.2 * u, 3.4 * u, 3.5 * u);
        ctx.fillStyle = col(pal.accent);
        ellipse(ctx, -1.3 * u, -21.6 * u, 0.5 * u, 0.7 * u);
        ellipse(ctx, 1.3 * u, -21.6 * u, 0.5 * u, 0.7 * u);
        // staff with ember
        ctx.fillStyle = col("#4a3520"); ctx.fillRect(6.8 * u, -20 * u, 0.8 * u, 20 * u);
        const pulse = 0.7 + Math.sin(t * 4 + x) * 0.3;
        ctx.fillStyle = `rgba(255,140,60,${pulse})`;
        ellipse(ctx, 7.2 * u, -21.4 * u, 1.6 * u, 1.9 * u);
      }
      break;
    }
    case "golem": {
      ctx.fillStyle = col(pal.outfit);
      // legs
      rr(ctx, -5.4 * u, -6.4 * u, 4 * u, 6.4 * u, 1.4 * u);
      rr(ctx, 1.4 * u, -6.4 * u, 4 * u, 6.4 * u, 1.4 * u);
      // torso block
      rr(ctx, -7.6 * u, -17.6 * u, 15.2 * u, 12 * u, 2.6 * u);
      ctx.fillStyle = col(shade(pal.outfit, 22));
      rr(ctx, -7.6 * u, -17.6 * u, 15.2 * u, 4.4 * u, 2.6 * u);
      // arms
      ctx.fillStyle = col(shade(pal.outfit, -12));
      rr(ctx, -11.6 * u, -17 * u, 4.2 * u, 11.6 * u, 1.8 * u);
      rr(ctx, 7.4 * u, -17 * u, 4.2 * u, 11.6 * u, 1.8 * u);
      ellipse(ctx, -9.5 * u, -4.6 * u, 2.6 * u, 2.4 * u);
      ellipse(ctx, 9.5 * u, -4.6 * u, 2.6 * u, 2.4 * u);
      // head
      ctx.fillStyle = col(shade(pal.outfit, 8));
      rr(ctx, -3.8 * u, -22.6 * u, 7.6 * u, 5.6 * u, 1.6 * u);
      ctx.fillStyle = col(pal.accent);
      ellipse(ctx, -1.8 * u, -20.2 * u, 0.75 * u, 0.6 * u);
      ellipse(ctx, 1.8 * u, -20.2 * u, 0.75 * u, 0.6 * u);
      // runes
      ctx.strokeStyle = col(pal.accent); ctx.lineWidth = u * 0.5;
      const pulse = 0.55 + Math.sin(t * 2.6 + x) * 0.45;
      ctx.globalAlpha = alpha * pulse;
      ctx.beginPath(); ctx.arc(0, -11.6 * u, 3.1 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -14.7 * u); ctx.lineTo(0, -8.5 * u);
      ctx.moveTo(-3.1 * u, -11.6 * u); ctx.lineTo(3.1 * u, -11.6 * u); ctx.stroke();
      ctx.globalAlpha = alpha;
      // moss
      ctx.fillStyle = col("#5f8a4a");
      ellipse(ctx, -5.6 * u, -17.4 * u, 2.6 * u, 1.2 * u);
      ellipse(ctx, 4.8 * u, -22.4 * u, 2 * u, 1 * u);
      break;
    }
    default: {
      ctx.fillStyle = col(pal.outfit);
      ellipse(ctx, 0, -9 * u, 7 * u, 9 * u);
    }
  }
  ctx.restore();
}

// ---------- Tiles ----------
const GROUND: Record<string, [string, string]> = {
  ".": ["#4d7a44", "#55854b"], ",": ["#b09a72", "#baa37c"], "o": ["#8a8fa8", "#949ab2"],
  "S": ["#4a4a63", "#52526b"], "g": ["#3f6b3a", "#477544"], "f": ["#4d7a44", "#55854b"],
  "~": ["#2e5a8a", "#35679c"], "T": ["#456f3e", "#4d7a44"], "R": ["#7e4a3a", "#8a5240"],
  "#": ["#c9b18c", "#d2bc97"], "D": ["#c9b18c", "#d2bc97"], "r": ["#4d7a44", "#55854b"],
  "P": ["#4a4a63", "#52526b"], "x": ["#4d7a44", "#55854b"], "L": ["#3d3d55", "#45455e"],
};
const FOREST_TINT: Record<string, [string, string]> = {
  ".": ["#3d6638", "#446f3e"], ",": ["#9a8663", "#a48f6a"], "g": ["#33592f", "#3a6336"], "f": ["#3d6638", "#446f3e"],
};

export function drawGround(ctx: Ctx, ch: string, px: number, py: number, size: number, tx: number, ty: number, ambient: string, t: number) {
  const table = ambient === "forest" && FOREST_TINT[ch] ? FOREST_TINT : GROUND;
  const pair = table[ch] ?? GROUND["."]!;
  const hsh = hash2(tx, ty);
  ctx.fillStyle = (tx + ty) % 2 === 0 ? pair[0] : pair[1];
  if (ambient === "shrine" && (ch === "S" || ch === "o")) ctx.fillStyle = (tx + ty) % 2 === 0 ? "#43435c" : "#4b4b66";
  ctx.fillRect(px - 0.5, py - 0.5, size + 1, size + 1);
  const u = size / 24;
  if (ch === "." || ch === "f" || ch === "g" || ch === "T" || ch === "r" || ch === "x") {
    // grass blades
    ctx.strokeStyle = ambient === "forest" ? "rgba(140,200,110,0.5)" : "rgba(160,215,125,0.45)";
    ctx.lineWidth = Math.max(1, u * 0.5);
    const blades = ch === "g" ? 9 : 4;
    for (let i = 0; i < blades; i++) {
      const bx = px + hash2(tx * 7 + i, ty * 3) * size;
      const by = py + size * 0.35 + hash2(tx + i, ty * 11) * size * 0.6;
      const sway = Math.sin(t * 1.6 + tx + i) * u * 0.8;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway, by - u * 2.4, bx + sway * 1.6, by - u * (ch === "g" ? 5.4 : 3.4));
      ctx.stroke();
    }
    if (ch === "f") {
      const cols = ["#f2b8d0", "#ffd97a", "#ffffff", "#c4a8ff"];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = cols[Math.floor(hash2(tx + i * 3, ty) * 4)]!;
        const fx = px + hash2(tx * 3 + i, ty * 7) * size;
        const fy = py + hash2(tx, ty * 5 + i) * size;
        ellipse(ctx, fx, fy, u * 0.85, u * 0.85);
        ctx.fillStyle = "#e8b34b"; ellipse(ctx, fx, fy, u * 0.36, u * 0.36);
      }
    }
  } else if (ch === "," || ch === "o") {
    ctx.fillStyle = "rgba(0,0,0,0.13)";
    for (let i = 0; i < 3; i++) {
      const sx = px + hash2(tx * 5 + i, ty) * size;
      const sy = py + hash2(tx, ty * 5 + i) * size;
      ellipse(ctx, sx, sy, u * (1.6 + hsh), u * 1.1);
    }
    if (ch === "o") {
      ctx.strokeStyle = "rgba(20,22,40,0.35)"; ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, size - 2, size - 2);
    }
  } else if (ch === "~") {
    ctx.strokeStyle = "rgba(190,225,255,0.55)"; ctx.lineWidth = Math.max(1, u * 0.55);
    for (let i = 0; i < 2; i++) {
      const wy = py + size * (0.3 + i * 0.4) + Math.sin(t * 2 + tx * 1.3 + i * 2) * u * 0.7;
      ctx.beginPath();
      ctx.moveTo(px + size * 0.12, wy);
      ctx.quadraticCurveTo(px + size * 0.38, wy - u * 1.4, px + size * 0.62, wy);
      ctx.quadraticCurveTo(px + size * 0.82, wy + u * 1.2, px + size * 0.94, wy);
      ctx.stroke();
    }
  } else if (ch === "S" || ch === "P" || ch === "L") {
    ctx.strokeStyle = "rgba(14,14,28,0.5)"; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
    if (hsh > 0.72) { // crack
      ctx.strokeStyle = "rgba(10,10,22,0.55)";
      ctx.beginPath();
      ctx.moveTo(px + size * hsh, py + size * 0.15);
      ctx.lineTo(px + size * (hsh - 0.2), py + size * 0.55);
      ctx.lineTo(px + size * hsh, py + size * 0.9);
      ctx.stroke();
    }
  }
}

/** Tall object drawn in depth order. px,py = tile top-left. */
export function drawObject(ctx: Ctx, ch: string, px: number, py: number, size: number, tx: number, ty: number, ambient: string, t: number, quality: number) {
  const u = size / 24;
  const cx = px + size / 2;
  if (ch === "T") {
    const s = 0.92 + hash2(tx, ty) * 0.35;
    drawShadow(ctx, cx + size * 0.08, py + size * 0.94, size * 0.95);
    ctx.fillStyle = "#5a4230";
    rr(ctx, cx - 1.7 * u * s, py + size * 0.52, 3.4 * u * s, size * 0.46, u);
    ctx.fillStyle = "#4a3524";
    rr(ctx, cx + 0.2 * u * s, py + size * 0.52, 1.5 * u * s, size * 0.46, u);
    const greens = ambient === "forest" ? ["#2e5529", "#38652f", "#43753a", "#528a45"] : ["#356030", "#3f7038", "#4c8143", "#5f9a50"];
    const sway = Math.sin(t * 0.9 + tx * 1.7 + ty) * u * 0.7;
    const layers: [number, number, number][] = [
      [0, 0.34, 0.52], [-0.26, 0.46, 0.4], [0.26, 0.46, 0.4], [0, 0.16, 0.42], [-0.15, 0.28, 0.34], [0.16, 0.3, 0.32],
    ];
    layers.forEach(([ox, oy, r], i) => {
      ctx.fillStyle = greens[Math.min(i, 3)]!;
      ellipse(ctx, cx + (ox * size + sway) * s, py + (oy - 0.34) * size * s + size * 0.36, r * size * s, r * size * 0.82 * s);
    });
    if (quality > 0) {
      ctx.fillStyle = "rgba(255,240,190,0.20)";
      ellipse(ctx, cx - size * 0.16 * s + sway, py + size * 0.08, size * 0.2 * s, size * 0.13 * s);
    }
    if (hash2(tx * 3, ty * 7) > 0.78) { // fruit / blossom dots
      ctx.fillStyle = "#e88aa0";
      for (let i = 0; i < 4; i++) {
        ellipse(ctx, cx + (hash2(tx + i, ty) - 0.5) * size * 0.8, py + hash2(tx, ty + i) * size * 0.45, u * 0.8, u * 0.8);
      }
    }
  } else if (ch === "R") {
    // roof tile with shingles + top highlight (pseudo-3D)
    ctx.fillStyle = "#7e4a3a";
    ctx.fillRect(px - 0.5, py - size * 0.34, size + 1, size * 1.34);
    ctx.fillStyle = "#8f5543";
    ctx.fillRect(px - 0.5, py - size * 0.34, size + 1, size * 0.4);
    ctx.strokeStyle = "rgba(60,30,22,0.55)"; ctx.lineWidth = Math.max(1, u * 0.6);
    for (let i = 0; i < 3; i++) {
      const ly = py - size * 0.1 + i * size * 0.34;
      ctx.beginPath(); ctx.moveTo(px, ly); ctx.lineTo(px + size, ly); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,210,170,0.28)";
    ctx.beginPath(); ctx.moveTo(px, py - size * 0.32); ctx.lineTo(px + size, py - size * 0.32); ctx.stroke();
  } else if (ch === "#" || ch === "D") {
    ctx.fillStyle = "#c9b18c";
    ctx.fillRect(px - 0.5, py - size * 0.1, size + 1, size * 1.1);
    ctx.fillStyle = "rgba(120,90,55,0.35)";
    ctx.fillRect(px - 0.5, py + size * 0.72, size + 1, size * 0.28);
    // timber beams
    ctx.fillStyle = "#6b4a2f";
    ctx.fillRect(px, py - size * 0.1, u * 1.6, size * 1.1);
    ctx.fillRect(px + size - u * 1.6, py - size * 0.1, u * 1.6, size * 1.1);
    ctx.fillRect(px, py - size * 0.1, size, u * 1.7);
    if (ch === "D") {
      ctx.fillStyle = "#5a3d24";
      rr(ctx, cx - size * 0.26, py + size * 0.06, size * 0.52, size * 0.94, size * 0.16);
      ctx.fillStyle = "#6f4c2c";
      rr(ctx, cx - size * 0.19, py + size * 0.13, size * 0.38, size * 0.8, size * 0.12);
      ctx.fillStyle = "#e8b34b";
      ellipse(ctx, cx + size * 0.13, py + size * 0.55, u * 1.05, u * 1.05);
      // lantern glow by door
      const flick = 0.75 + Math.sin(t * 7 + tx) * 0.12;
      const grad = ctx.createRadialGradient(cx + size * 0.42, py + size * 0.2, 1, cx + size * 0.42, py + size * 0.2, size * 0.85);
      grad.addColorStop(0, `rgba(255,196,96,${0.5 * flick})`);
      grad.addColorStop(1, "rgba(255,196,96,0)");
      ctx.fillStyle = grad;
      ellipse(ctx, cx + size * 0.42, py + size * 0.2, size * 0.85, size * 0.85);
      ctx.fillStyle = "#3a2c1c";
      rr(ctx, cx + size * 0.36, py + size * 0.1, size * 0.13, size * 0.2, u);
      ctx.fillStyle = "#ffd97a";
      rr(ctx, cx + size * 0.385, py + size * 0.13, size * 0.08, size * 0.14, u * 0.6);
    } else if (hash2(tx, ty) > 0.45) {
      // glowing window
      const flick = 0.85 + Math.sin(t * 5 + tx * 2 + ty) * 0.1;
      ctx.fillStyle = `rgba(255,205,110,${flick})`;
      rr(ctx, cx - size * 0.19, py + size * 0.16, size * 0.38, size * 0.42, u);
      ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = Math.max(1.4, u * 0.8);
      ctx.strokeRect(cx - size * 0.19, py + size * 0.16, size * 0.38, size * 0.42);
      ctx.beginPath();
      ctx.moveTo(cx, py + size * 0.16); ctx.lineTo(cx, py + size * 0.58);
      ctx.moveTo(cx - size * 0.19, py + size * 0.37); ctx.lineTo(cx + size * 0.19, py + size * 0.37);
      ctx.stroke();
    }
  } else if (ch === "P") {
    drawShadow(ctx, cx + size * 0.1, py + size * 0.96, size * 0.8);
    ctx.fillStyle = "#5c5c78";
    rr(ctx, cx - size * 0.3, py - size * 0.85, size * 0.6, size * 1.85, u * 1.4);
    ctx.fillStyle = "#6e6e8c";
    rr(ctx, cx - size * 0.3, py - size * 0.85, size * 0.24, size * 1.85, u * 1.4);
    ctx.fillStyle = "#4a4a63";
    ctx.fillRect(cx - size * 0.38, py - size * 0.95, size * 0.76, size * 0.2);
    ctx.fillRect(cx - size * 0.38, py + size * 0.8, size * 0.76, size * 0.2);
    ctx.strokeStyle = "rgba(20,20,38,0.5)"; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const ly = py - size * 0.45 + i * size * 0.42;
      ctx.beginPath(); ctx.moveTo(cx - size * 0.3, ly); ctx.lineTo(cx + size * 0.3, ly); ctx.stroke();
    }
    if (hash2(tx, ty) > 0.6) {
      ctx.fillStyle = "rgba(95,138,74,0.8)";
      ellipse(ctx, cx - size * 0.18, py + size * 0.55, size * 0.17, size * 0.12);
    }
  } else if (ch === "L") {
    const pulse = 0.65 + Math.sin(t * 2.6 + tx * 1.4 + ty) * 0.35;
    const grad = ctx.createRadialGradient(cx, py + size * 0.55, 1, cx, py + size * 0.55, size * 1.05);
    grad.addColorStop(0, `rgba(255,130,70,${0.42 * pulse})`);
    grad.addColorStop(1, "rgba(255,130,70,0)");
    ctx.fillStyle = grad;
    ellipse(ctx, cx, py + size * 0.55, size * 1.05, size * 1.05);
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * size * 0.24;
      const hh = size * (0.72 - Math.abs(i - 1) * 0.2);
      ctx.fillStyle = i === 1 ? "#e0655a" : "#b04a44";
      ctx.beginPath();
      ctx.moveTo(cx + ox - size * 0.15, py + size * 0.98);
      ctx.lineTo(cx + ox, py + size * 0.98 - hh);
      ctx.lineTo(cx + ox + size * 0.15, py + size * 0.98);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,220,190,0.75)";
      ctx.beginPath();
      ctx.moveTo(cx + ox - size * 0.05, py + size * 0.98 - hh * 0.55);
      ctx.lineTo(cx + ox, py + size * 0.98 - hh);
      ctx.lineTo(cx + ox + size * 0.05, py + size * 0.98 - hh * 0.55);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === "r") {
    drawShadow(ctx, cx + size * 0.06, py + size * 0.9, size * 0.72);
    ctx.fillStyle = ambient === "shrine" ? "#5c5c78" : "#7c8288";
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.34, py + size * 0.9);
    ctx.lineTo(cx - size * 0.22, py + size * 0.42);
    ctx.lineTo(cx + size * 0.08, py + size * 0.3);
    ctx.lineTo(cx + size * 0.36, py + size * 0.55);
    ctx.lineTo(cx + size * 0.32, py + size * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.22, py + size * 0.42);
    ctx.lineTo(cx + size * 0.08, py + size * 0.3);
    ctx.lineTo(cx + size * 0.12, py + size * 0.58);
    ctx.lineTo(cx - size * 0.1, py + size * 0.62);
    ctx.closePath(); ctx.fill();
  } else if (ch === "x") {
    ctx.fillStyle = "#7a5a3a";
    rr(ctx, cx - size * 0.42, py + size * 0.34, u * 2, size * 0.6, u * 0.6);
    rr(ctx, cx + size * 0.42 - u * 2, py + size * 0.34, u * 2, size * 0.6, u * 0.6);
    ctx.fillRect(px, py + size * 0.44, size, u * 1.7);
    ctx.fillRect(px, py + size * 0.7, size, u * 1.7);
  }
}

export function drawChest(ctx: Ctx, cx: number, cy: number, size: number, opened: boolean, t: number) {
  const u = size / 24;
  drawShadow(ctx, cx, cy + size * 0.3, size * 0.8);
  if (!opened) {
    const pulse = 0.5 + Math.sin(t * 3) * 0.3;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.95);
    grad.addColorStop(0, `rgba(255,217,122,${0.4 * pulse})`);
    grad.addColorStop(1, "rgba(255,217,122,0)");
    ctx.fillStyle = grad; ellipse(ctx, cx, cy, size * 0.95, size * 0.95);
  }
  ctx.fillStyle = "#6f4c2c";
  rr(ctx, cx - size * 0.36, cy - size * 0.12, size * 0.72, size * 0.44, u * 1.6);
  ctx.fillStyle = "#845c36";
  if (opened) {
    ctx.save(); ctx.translate(cx - size * 0.36, cy - size * 0.12); ctx.rotate(-0.7);
    rr(ctx, 0, -size * 0.3, size * 0.72, size * 0.3, u * 1.6);
    ctx.restore();
    ctx.fillStyle = "#2e2013";
    rr(ctx, cx - size * 0.3, cy - size * 0.16, size * 0.6, size * 0.14, u);
  } else {
    ctx.beginPath(); ctx.ellipse(cx, cy - size * 0.1, size * 0.36, size * 0.26, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e8b34b";
    ctx.fillRect(cx - size * 0.36, cy - size * 0.14, size * 0.72, u * 1.7);
    rr(ctx, cx - u * 2, cy - size * 0.2, u * 4, size * 0.24, u);
    ctx.fillStyle = "#7a5a1e"; ellipse(ctx, cx, cy - size * 0.08, u * 1.1, u * 1.1);
  }
}
