import { UploadedImage } from '../types/tiler';

/**
 * Generates crisp local sample artwork on a high-res canvas so users can test tiling immediately
 * without relying on external image hosts.
 */
export function createSamplePoster(variant: 'bauhaus' | 'botanical'): UploadedImage {
  const canvas = document.createElement('canvas');

  if (variant === 'bauhaus') {
    canvas.width = 1800;
    canvas.height = 2400;
    const ctx = canvas.getContext('2d')!;

    // Warm archival paper background
    ctx.fillStyle = '#F4EFE6';
    ctx.fillRect(0, 0, 1800, 2400);

    // Architectural grid lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 3;
    for (let x = 150; x < 1800; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 2400);
      ctx.stroke();
    }
    for (let y = 150; y < 2400; y += 150) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1800, y);
      ctx.stroke();
    }

    // Cobalt semi-circle arch
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.arc(900, 1080, 620, Math.PI, 0);
    ctx.lineTo(1520, 1580);
    ctx.lineTo(280, 1580);
    ctx.closePath();
    ctx.fill();

    // Terracotta sun disc
    ctx.fillStyle = '#D95338';
    ctx.beginPath();
    ctx.arc(1180, 740, 260, 0, Math.PI * 2);
    ctx.fill();

    // Ochre geometric bar
    ctx.fillStyle = '#E09F3E';
    ctx.fillRect(280, 1660, 860, 140);

    // Charcoal structural pillar
    ctx.fillStyle = '#111827';
    ctx.fillRect(280, 420, 140, 1160);
    ctx.fillRect(1220, 1660, 300, 420);

    // Crisp Swiss exhibition typography
    ctx.fillStyle = '#111827';
    ctx.font = '700 112px "Inter", sans-serif';
    ctx.fillText('FORM & SCALE', 280, 290);

    ctx.fillStyle = '#475569';
    ctx.font = '500 44px "JetBrains Mono", monospace';
    ctx.fillText('MULTI-SHEET ARCHIVAL PRINT · 3:4', 280, 2190);

    return {
      name: 'bauhaus-exhibition-poster.png',
      src: canvas.toDataURL('image/png'),
      naturalWidth: 1800,
      naturalHeight: 2400,
    };
  }

  // Botanical / Landscape Panorama sample (4:3)
  canvas.width = 2400;
  canvas.height = 1800;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 1800);
  grad.addColorStop(0, '#E8EEF5');
  grad.addColorStop(0.55, '#F6F3EC');
  grad.addColorStop(1, '#DCE5DF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2400, 1800);

  // Horizon sun
  ctx.fillStyle = '#E76F51';
  ctx.beginPath();
  ctx.arc(1680, 560, 220, 0, Math.PI * 2);
  ctx.fill();

  // Layered mountain silhouettes
  ctx.fillStyle = '#52796F';
  ctx.beginPath();
  ctx.moveTo(0, 1250);
  ctx.lineTo(480, 780);
  ctx.lineTo(980, 1120);
  ctx.lineTo(1560, 680);
  ctx.lineTo(2120, 1060);
  ctx.lineTo(2400, 860);
  ctx.lineTo(2400, 1800);
  ctx.lineTo(0, 1800);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2F3E46';
  ctx.beginPath();
  ctx.moveTo(0, 1420);
  ctx.lineTo(640, 1020);
  ctx.lineTo(1240, 1340);
  ctx.lineTo(1880, 960);
  ctx.lineTo(2400, 1280);
  ctx.lineTo(2400, 1800);
  ctx.lineTo(0, 1800);
  ctx.closePath();
  ctx.fill();

  // Foreground geometric waves
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(1200, 1950, 380 + i * 95, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Frame border
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 28;
  ctx.strokeRect(90, 90, 2220, 1620);

  return {
    name: 'alpine-horizon-landscape.png',
    src: canvas.toDataURL('image/png'),
    naturalWidth: 2400,
    naturalHeight: 1800,
  };
}
