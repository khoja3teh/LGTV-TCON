import * as THREE from 'three';

/**
 * Generates high-resolution (2048x1024) procedural Top, Back & Bump textures
 * faithful to the macro photos of LG Display 6870C-0532B.
 */
export function createPCBTextures() {
  const W = 2048;
  const H = 1024;

  // Helper: map board coords (x: -7.4..+7.4, z: -3.2..+3.2) -> canvas pixel (u, v)
  const bx = (x) => ((x + 7.4) / 14.8) * W;
  const bz = (z) => ((z + 3.2) / 6.4) * H;

  // --- TOP TEXTURE ---
  const topCanvas = document.createElement('canvas');
  topCanvas.width = W;
  topCanvas.height = H;
  const ctx = topCanvas.getContext('2d');

  // Rich solder-mask green base
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#134e2a');
  grad.addColorStop(0.5, '#195f34');
  grad.addColorStop(1, '#114524');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle woven FR4 fiberglass micro-grid
  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i < W; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
  }
  for (let j = 0; j < H; j += 16) {
    ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(W, j); ctx.stroke();
  }

  // Subtle buried copper pours & differential LVDS pair aesthetics (CN1 -> UC1)
  ctx.strokeStyle = 'rgba(54, 150, 88, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const sx = bx(-1.95 + i * 0.14);
    const ex = bx(-1.05 + i * 0.06);
    ctx.beginPath();
    ctx.moveTo(sx, bz(2.28));
    ctx.lineTo(sx, bz(1.42));
    ctx.lineTo(ex, bz(0.62));
    ctx.stroke();
  }

  // Copper grounding ears on left and right mounting tabs
  ctx.fillStyle = '#b47238';
  ctx.fillRect(bx(-7.4), bz(-2.15), bx(-6.28) - bx(-7.4), bz(0.18) - bz(-2.15));
  ctx.fillRect(bx(6.32), bz(-2.55), bx(7.4) - bx(6.32), bz(-0.22) - bz(-2.55));

  // White Barcode Sticker (49 6871L-3850DFDBOSG8184)
  const bcX = bx(-0.12), bcY = bz(-2.72), bcW = bx(2.22) - bcX, bcH = bz(-1.72) - bcY;
  ctx.fillStyle = '#ecebe6';
  ctx.fillRect(bcX, bcY, bcW, bcH);
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 42; i++) {
    const bw = (i % 3 === 0) ? 5 : (i % 2 === 0 ? 3 : 2);
    ctx.fillRect(bcX + 18 + i * 7.2, bcY + 14, bw, bcH * 0.56);
  }
  ctx.font = 'bold 17px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('49 6871L-3850DFDBOSG8184', bcX + bcW / 2, bcY + bcH - 14);

  // Dark green stamp "3850DF" under barcode
  ctx.fillStyle = 'rgba(7, 36, 22, 0.65)';
  ctx.font = 'bold 34px Consolas, monospace';
  ctx.fillText('3850DF', bx(0.95), bz(-1.38));

  // Silkscreen Header Text (Top-Center Left of Barcode)
  ctx.fillStyle = 'rgba(235, 245, 238, 0.92)';
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px Consolas, monospace';
  ctx.fillText('LG Display Co., Ltd.', bx(-2.55), bz(-2.78));
  ctx.font = '15px Consolas, monospace';
  ctx.fillText('DESC: V15 FHD DRD_non-scaning_v0.2', bx(-2.55), bz(-2.52));
  ctx.fillText('P/N: 6870C-0532B Halogen Free', bx(-2.55), bz(-2.28));
  ctx.fillText('DESIGNED: 2014/05/19', bx(-2.55), bz(-2.04));

  // aSS'Y/N box
  ctx.strokeStyle = 'rgba(235, 245, 238, 0.85)';
  ctx.lineWidth = 2;
  ctx.fillText("aSS'Y/N:", bx(0.32), bz(-2.86));
  ctx.strokeRect(bx(1.12), bz(-3.04), bx(2.05) - bx(1.12), bz(-2.78) - bz(-3.04));
  ctx.fillText('A - 1 - 7', bx(1.22), bz(-2.85));

  // Left Wing Silkscreen
  ctx.font = 'bold 18px Consolas, monospace';
  ctx.fillText('dynamic K DO-VO', bx(-5.25), bz(-0.68));
  ctx.font = '16px Consolas, monospace';
  ctx.fillText('E255400 94V-0', bx(-5.25), bz(-0.44));
  ctx.fillText('1536-2', bx(-5.25), bz(-0.20));

  // CN4 Test Pad Silkscreen Legend Box (Faithful to macro photo 1000263962.jpg)
  ctx.strokeStyle = 'rgba(238, 248, 240, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx(-3.60), bz(-1.62));
  ctx.lineTo(bx(-3.60), bz(-0.88));
  ctx.stroke();

  ctx.font = 'bold 13px Consolas, monospace';
  ctx.textAlign = 'right';
  const leftLabels = ['VCOM_top', 'VCOM_bot', 'VGL', 'VGH_ODD', 'CLK5', 'CLK3', 'CLK1'];
  leftLabels.forEach((lbl, idx) => {
    ctx.fillText(lbl, bx(-3.66), bz(-1.55 + idx * 0.115));
  });
  ctx.textAlign = 'left';
  const rightLabels = ['VST', 'VGH_EVEN', 'CLK6', 'CLK4', 'CLK2'];
  rightLabels.forEach((lbl, idx) => {
    ctx.fillText(lbl, bx(-3.54), bz(-1.42 + idx * 0.125));
  });

  // Silkscreen Reference Boxes (A), (B), (C)
  ctx.strokeStyle = 'rgba(235, 245, 238, 0.72)';
  ctx.strokeRect(bx(-2.48), bz(-1.88), bx(-1.42) - bx(-2.48), bz(-1.32) - bz(-1.88));
  ctx.strokeRect(bx(-1.12), bz(-1.84), bx(-0.35) - bx(-1.12), bz(-1.40) - bz(-1.84));
  ctx.strokeRect(bx(2.38), bz(-1.92), bx(3.16) - bx(2.38), bz(-1.44) - bz(-1.92));

  // Connector Labels & Pin-1 Triangles
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px Consolas, monospace';
  ctx.fillText('CN4', bx(-2.98), bz(-2.62));
  ctx.fillText('CN3', bx(2.02), bz(-2.62));
  ctx.fillText('CN1', bx(-2.72), bz(2.75));
  ctx.fillText('UC1', bx(-1.48), bz(0.68));
  ctx.fillText('U11', bx(3.54), bz(0.32));
  ctx.fillText('F1 2A/125V', bx(0.52), bz(2.42));
  ctx.fillText('R104', bx(4.12), bz(-0.30));
  ctx.fillText('R111', bx(4.12), bz(-0.10));
  ctx.fillText('VGH', bx(4.65), bz(-1.12));
  ctx.fillText('VGL', bx(1.42), bz(-0.78));
  ctx.fillText('OP1', bx(5.55), bz(2.65));

  // Pin 1 white triangles on CN4 (right), CN3 (right), CN1 (left)
  const drawTri = (x, z, dir = 1) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(bx(x), bz(z));
    ctx.lineTo(bx(x - 0.12), bz(z + 0.16 * dir));
    ctx.lineTo(bx(x + 0.12), bz(z + 0.16 * dir));
    ctx.closePath();
    ctx.fill();
  };
  drawTri(-3.24, -2.35, 1);  // CN4 Pin 1 (Right)
  drawTri(5.90, -2.35, 1);   // CN3 Pin 1 (Right)
  drawTri(-2.18, 2.38, -1);  // CN1 Pin 1 (Left)

  const topTex = new THREE.CanvasTexture(topCanvas);
  topTex.anisotropy = 8;
  topTex.colorSpace = THREE.SRGBColorSpace;

  // --- BACK TEXTURE (Faithful to 1000263955.jpg) ---
  const backCanvas = document.createElement('canvas');
  backCanvas.width = W;
  backCanvas.height = H;
  const bctx = backCanvas.getContext('2d');

  bctx.fillStyle = '#114826';
  bctx.fillRect(0, 0, W, H);

  // Large white silkscreen insulating bands on back
  bctx.fillStyle = '#e5e7eb';
  // Top full-length white band
  bctx.fillRect(bx(-6.25), bz(-3.12), bx(6.28) - bx(-6.25), bz(-1.35) - bz(-3.12));
  // Bottom-right white band
  bctx.fillRect(bx(-2.80), bz(1.38), bx(3.60) - bx(-2.80), bz(3.12) - bz(1.38));

  // Back copper ears
  bctx.fillStyle = '#b47238';
  bctx.fillRect(bx(-7.4), bz(-2.15), bx(-6.28) - bx(-7.4), bz(0.18) - bz(-2.15));
  bctx.fillRect(bx(6.32), bz(-2.55), bx(7.4) - bx(6.32), bz(-0.22) - bz(-2.55));

  // Two 5x5 Copper Thermal Pads under UC1 & U11
  const drawThermalPad = (cx, cz, size) => {
    const px = bx(cx - size / 2), py = bz(cz - size / 2);
    const pw = bx(cx + size / 2) - px, ph = bz(cz + size / 2) - py;
    bctx.fillStyle = '#c87d3b';
    bctx.fillRect(px, py, pw, ph);
    bctx.fillStyle = '#114826';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        bctx.beginPath();
        bctx.arc(px + (c + 0.5) * (pw / 5), py + (r + 0.5) * (ph / 5), 3.2, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  };
  drawThermalPad(-0.55, 0.10, 0.72);
  drawThermalPad(2.98, 0.38, 0.86);

  // Back side labels C116, C122, ET 40
  bctx.fillStyle = '#f1f5f9';
  bctx.font = 'bold 18px Consolas, monospace';
  bctx.fillText('C116', bx(3.85), bz(1.88));
  bctx.fillText('C122', bx(3.12), bz(2.22));
  bctx.fillStyle = 'rgba(10, 35, 18, 0.7)';
  bctx.font = 'bold 28px Consolas, monospace';
  bctx.fillText('ET 40', bx(5.75), bz(2.58));

  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.anisotropy = 8;
  backTex.colorSpace = THREE.SRGBColorSpace;

  return { topTex, backTex };
}
