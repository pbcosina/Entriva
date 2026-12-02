import { eventTime, formatDate } from './dates.js';

export const registrationStatus = {
  confirmed: 'Confirmed', checked_in: 'Checked in', waitlisted: 'Waitlisted', cancelled: 'Cancelled',
};

export function ticketHasQr(ticket) {
  return ['confirmed', 'checked_in'].includes(ticket.status);
}

export function ticketFilename(ticket, format) {
  const slug = ticket.event.title.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '');
  return 'Entriva-' + (slug || 'event') + '-' + ticket.ticketCode + '.' + format;
}

export async function copyTicketCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    return;
  } catch {
    const trigger = document.activeElement;
    const input = document.createElement('textarea');
    input.value = code;
    input.readOnly = true;
    input.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(input);
    try {
      input.select();
      input.setSelectionRange(0, code.length);
      if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
    } finally {
      input.remove();
      trigger?.focus();
    }
  }
}

function wrapText(context, value, width) {
  const lines = [];
  let line = '';
  for (const word of value.trim().split(/\s+/)) {
    const joined = line ? line + ' ' + word : word;
    if (context.measureText(joined).width <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && context.measureText(line + character).width > width) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  return [...lines, line];
}

function drawTicket(ticket, qr) {
  if (ticketHasQr(ticket) && !qr?.width) throw new Error('Ticket QR is unavailable. Try again.');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const width = 600;
  const inset = 42;
  const scale = 2;
  const font = 'Inter, "Segoe UI", sans-serif';
  const mono = 'Consolas, monospace';
  const palette = getComputedStyle(document.documentElement);
  const brand = palette.getPropertyValue('--color-brand').trim() || '#184a3c';
  const ink = palette.getPropertyValue('--color-ink').trim() || '#182824';
  const muted = palette.getPropertyValue('--color-muted').trim() || '#52625b';
  const layout = [
    [null, ticket.event.title, '600 34px ' + font, 42],
    ['Event date', formatDate(ticket.event.startsAt)],
    ['Event time (Cebu)', eventTime(ticket.event)],
    ['Venue', ticket.event.venue],
    ['Attendee', ticket.fullName],
    ['Registration status', registrationStatus[ticket.status]],
    ['Ticket code', ticket.ticketCode, '600 21px ' + mono],
  ].map(([label, value, face = '600 23px ' + font, lineHeight = 29]) => {
    context.font = face;
    return { label, face, lineHeight, lines: wrapText(context, value, width - inset * 2) };
  });
  const qrSize = 256;
  let top = 144;
  const qrTop = top + layout.reduce((height, row) =>
    height + (row.label ? 24 : 0) + row.lines.length * row.lineHeight + 17, 0);
  canvas.width = width * scale;
  canvas.height = (qrTop + (ticketHasQr(ticket) ? qrSize + 18 : 0) + inset - 17) * scale;
  context.scale(scale, scale);
  context.textBaseline = 'top';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, canvas.height / scale);
  context.fillStyle = brand;
  context.fillRect(0, 0, width, 108);
  context.fillStyle = '#fff';
  context.font = '600 31px ' + font;
  context.fillText('Entriva', inset + 41, 35);
  context.save();
  context.translate(inset, 39);
  context.scale(1.25, 1.25);
  context.strokeStyle = '#fff';
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke(new Path2D('M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z M13 5v2 M13 11v2 M13 17v2'));
  context.restore();

  for (const { label, lines, face, lineHeight } of layout) {
    if (label) {
      context.fillStyle = muted;
      context.font = '600 16px ' + font;
      context.fillText(label, inset, top);
      top += 24;
    }
    context.fillStyle = ink;
    context.font = face;
    for (const line of lines) {
      context.fillText(line, inset, top);
      top += lineHeight;
    }
    top += 17;
  }
  if (ticketHasQr(ticket)) {
    context.imageSmoothingEnabled = false;
    context.drawImage(qr, (width - qrSize) / 2, qrTop, qrSize, qrSize);
  }
  return canvas;
}

export function ticketPdf(jpeg, imageWidth, imageHeight) {
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 34;
  const scale = Math.min((pageWidth - margin * 2) / imageWidth, (pageHeight - margin * 2) / imageHeight);
  const width = (imageWidth * scale).toFixed(2);
  const height = (imageHeight * scale).toFixed(2);
  const position = ((pageWidth - width) / 2).toFixed(2) + ' ' + (pageHeight - margin - height).toFixed(2);
  const content = 'q\n' + width + ' 0 0 ' + height + ' ' + position + ' cm\n/Ticket Do\nQ\n';
  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let length = chunks[0].length;
  function append(part) {
    chunks.push(part);
    length += typeof part === 'string' ? part.length : part.byteLength;
  }
  function object(...parts) {
    offsets.push(length);
    append((offsets.length - 1) + ' 0 obj\n');
    parts.forEach(append);
    append('\nendobj\n');
  }
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R >>');
  object('<< /Type /XObject /Subtype /Image /Width ' + imageWidth + ' /Height ' + imageHeight +
    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.byteLength + ' >>\nstream\n', jpeg, '\nendstream');
  object('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
  const start = length;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n');
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
  return new Blob(chunks, { type: 'application/pdf' });
}

export async function downloadTicket(ticket, format, qr) {
  const canvas = drawTicket(ticket, qr);
  const image = await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Ticket could not be exported.')), format === 'pdf' ? 'image/jpeg' : 'image/png', 0.98);
  });
  const file = format === 'pdf' ? ticketPdf(await image.arrayBuffer(), canvas.width, canvas.height) : image;
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = ticketFilename(ticket, format);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
