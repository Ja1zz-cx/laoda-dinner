import { foodLabel, formatTicketTime } from './ticket.js';

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1440;

const FONT_STACK = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";
const COLORS = {
  paper: '#FFF8E7',
  panel: '#FFFDF5',
  ink: '#1E1E1E',
  red: '#FF4D2E',
  yellow: '#FFD43B',
};

const PANEL = { x: 60, y: 64, width: 960, height: 1296 };
const TEXT_X = 120;
const TEXT_WIDTH = 840;

export function getPosterFilename(ticket) {
  return `干饭许可证-老大专用-${ticket?.ticketNo ?? ''}.png`;
}

export function wrapCanvasText(text, maxWidth, measure) {
  const chars = Array.from(String(text ?? ''));
  const lines = [];
  let line = '';

  for (const char of chars) {
    if (char === '\n') {
      lines.push(line);
      line = '';
      continue;
    }
    const next = line + char;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = char;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function clampLines(lines, maxLines, maxWidth, measure) {
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = `${kept[maxLines - 1]}…`;
  while (last.length > 1 && measure(last) > maxWidth) {
    last = `${Array.from(last).slice(0, -2).join('')}…`;
  }
  kept[maxLines - 1] = last;
  return kept;
}

function font(size, weight = 'normal') {
  return `${weight} ${size}px ${FONT_STACK}`;
}

function drawText(ctx, text, x, y, {
  size,
  weight = 'normal',
  color = COLORS.ink,
  align = 'left',
  baseline = 'alphabetic',
} = {}) {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

function drawStamp(ctx) {
  ctx.save();
  ctx.translate(842, 180);
  ctx.rotate(-0.12);
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 9;
  ctx.lineJoin = 'miter';
  ctx.strokeRect(-106, -58, 212, 116);
  ctx.fillStyle = COLORS.red;
  ctx.font = font(96, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('准奏', 0, 0);
  ctx.restore();
}

function drawDecorations(ctx) {
  ctx.fillStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(20, 1400, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.red;
  ctx.beginPath();
  ctx.arc(1058, 34, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(1046, 1372, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.red;
  ctx.beginPath();
  ctx.arc(22, 76, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(PANEL.x + 16, PANEL.y + 16, PANEL.width, PANEL.height);

  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 8;
  ctx.strokeRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);

  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(154, 44, 190, 42);
  ctx.fillStyle = COLORS.red;
  ctx.fillRect(742, 40, 168, 36);
}

function drawHeader(ctx) {
  drawText(ctx, '干饭许可证', TEXT_X, 204, { size: 112, weight: 'bold' });
  ctx.fillStyle = COLORS.red;
  ctx.fillRect(TEXT_X, 226, 388, 12);
  drawText(ctx, '老大专用 · 请妥善保管（其实也没啥用）', TEXT_X, 300, {
    size: 36,
    weight: 'bold',
  });
  drawStamp(ctx);
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(TEXT_X, 338, TEXT_WIDTH, 5);
}

function drawFields(ctx, ticket) {
  const note = String(ticket?.note ?? '').trim();
  const fields = [
    '持票人：老大',
    `时间：${formatTicketTime(ticket)}`,
    `吃啥：${foodLabel(ticket.food)}`,
  ];
  if (note) fields.push(`吩咐：${note}`);
  fields.push('买单人：小的');
  fields.push(`编号：No. ${ticket.ticketNo}`);

  let y = 410;
  for (const field of fields) {
    ctx.font = font(40);
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const measure = (value) => ctx.measureText(value).width;
    const lines = clampLines(wrapCanvasText(field, TEXT_WIDTH, measure), 4, TEXT_WIDTH, measure);
    for (const line of lines) {
      ctx.fillText(line, TEXT_X, y);
      y += 58;
    }
  }
}

function drawFooter(ctx, ticket) {
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(TEXT_X, 1072, TEXT_WIDTH, 4);

  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(TEXT_X - 8, 1108, 704, 66);
  drawText(ctx, '其实就是想见老大，顺便吃顿好的。', TEXT_X, 1154, {
    size: 42,
    weight: 'bold',
  });
  drawText(ctx, '最终解释权归老大所有', TEXT_X, 1212, {
    size: 30,
    weight: 'bold',
  });

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(PANEL.x, 1266, PANEL.width, 94);
  drawText(ctx, `No. ${ticket.ticketNo}`, TEXT_X, 1327, {
    size: 36,
    weight: 'bold',
    color: COLORS.paper,
  });
}

export function drawPoster(ctx, ticket) {
  ctx.save();
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  drawDecorations(ctx);
  drawHeader(ctx);
  drawFields(ctx, ticket);
  drawFooter(ctx, ticket);
  ctx.restore();
}

function blobToPngDataUrl(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('poster-encode-failed'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error ?? new Error('poster-encode-failed'));
      reader.readAsDataURL(blob);
    }, 'image/png');
  });
}

export async function generatePosterPng(ticket, { document = globalThis.document } = {}) {
  if (!document || typeof document.createElement !== 'function') {
    throw new Error('poster-no-document');
  }
  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (!ctx) throw new Error('poster-no-context');
  drawPoster(ctx, ticket);

  let dataUrl;
  if (typeof canvas.toDataURL === 'function') {
    dataUrl = canvas.toDataURL('image/png');
  } else if (typeof canvas.toBlob === 'function') {
    dataUrl = await blobToPngDataUrl(canvas);
  }
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png')) {
    throw new Error('poster-encode-failed');
  }
  return dataUrl;
}

export function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = globalThis.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('poster-timeout'));
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        reject(error);
      },
    );
  });
}
