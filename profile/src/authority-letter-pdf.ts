import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { credentialStatus, qrProfileUrl, type Reporter } from "./domain";

const PAGE_HEIGHT = 844.3898;
const CARD_FACE_WIDTH = 1112;
const CARD_FACE_HEIGHT = 1758;
const TEXT_COLOR = rgb(0.067, 0.067, 0.067);

export function formatAuthorityDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || "—";
}

export function safeAuthorityFilename(
  reporter: Pick<Reporter, "serial_number" | "id">,
): string {
  const raw = reporter.serial_number?.trim() || reporter.id;
  const safeSerial =
    raw.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "member";
  return `96NewsHD-Authority-Letter-${safeSerial}.pdf`;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function loadImage(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function createCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = words.slice(i).join(" ");
        break;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines).map((line, index) => {
    if (index < maxLines - 1 && lines.length <= maxLines) return line;
    if (ctx.measureText(line).width <= maxWidth) return line;
    let clipped = line;
    while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
      clipped = clipped.slice(0, -1);
    }
    return `${clipped}…`;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  ry: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + rx, y);
  ctx.lineTo(x + w - rx, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + ry);
  ctx.lineTo(x + w, y + h - ry);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rx, y + h);
  ctx.lineTo(x + rx, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - ry);
  ctx.lineTo(x, y + ry);
  ctx.quadraticCurveTo(x, y, x + rx, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawAuthorityStamp(
  ctx: CanvasRenderingContext2D,
  template: HTMLImageElement,
) {
  const sx = Math.round(0.465 * CARD_FACE_WIDTH);
  const sy = Math.round(0.49 * CARD_FACE_HEIGHT);
  const sw = Math.round((0.82 - 0.465) * CARD_FACE_WIDTH);
  const sh = Math.round((0.698 - 0.49) * CARD_FACE_HEIGHT);
  const stamp = createCanvas(sw, sh);
  if (!stamp) return;
  try {
    stamp.ctx.drawImage(template, sx, sy, sw, sh, 0, 0, sw, sh);
    const imageData = stamp.ctx.getImageData(0, 0, sw, sh);
    const d = imageData.data;
    // Match ReporterCard.tsx SVG matrix: A' = 4 * (B - R) so blue ink stays and red/white vanish.
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = Math.max(0, Math.min(255, 4 * (d[i + 2]! - d[i]!)));
    }
    stamp.ctx.putImageData(imageData, 0, 0);
    ctx.drawImage(stamp.canvas, sx, sy, sw, sh);
  } catch {
    // Skip stamp overlay if canvas pixel read is blocked.
  }
}

async function renderCardFacesPngs(
  reporter: Reporter,
  qrDataUrl: string,
): Promise<{ front: Uint8Array; back: Uint8Array } | null> {
  const frontCanvas = createCanvas(CARD_FACE_WIDTH, CARD_FACE_HEIGHT);
  const backCanvas = createCanvas(CARD_FACE_WIDTH, CARD_FACE_HEIGHT);
  if (!frontCanvas || !backCanvas) return null;

  const [templateImg, qrImg] = await Promise.all([
    loadImage("/reporter-card-v3.webp"),
    loadImage(qrDataUrl),
  ]);

  let photoImg: HTMLImageElement | null = null;
  if (reporter.photo_url) {
    try {
      photoImg = await loadImage(reporter.photo_url, "anonymous");
    } catch {
      photoImg = null;
    }
  }

  const cqw = CARD_FACE_WIDTH / 100;
  const fontFamily = 'Calibri, "Carlito", "Segoe UI", Arial, sans-serif';
  const fctx = frontCanvas.ctx;

  fctx.drawImage(
    templateImg,
    0,
    0,
    CARD_FACE_WIDTH,
    CARD_FACE_HEIGHT,
    0,
    0,
    CARD_FACE_WIDTH,
    CARD_FACE_HEIGHT,
  );

  // Portrait box
  const px = 0.311 * CARD_FACE_WIDTH;
  const py = 0.377 * CARD_FACE_HEIGHT;
  const pw = 0.383 * CARD_FACE_WIDTH;
  const ph = 0.301 * CARD_FACE_HEIGHT;
  fctx.save();
  drawRoundedRectPath(fctx, px, py, pw, ph, pw * 0.1, ph * 0.08);
  fctx.fillStyle = "#e9edf1";
  fctx.fill();
  fctx.clip();
  if (photoImg) {
    try {
      drawCoverImage(fctx, photoImg, px, py, pw, ph);
    } catch {
      // Skip portrait cleanly if image draw fails.
    }
  }
  fctx.restore();

  drawAuthorityStamp(fctx, templateImg);

  // Front identity text
  const idX = CARD_FACE_WIDTH / 2;
  const idMaxW = 0.88 * CARD_FACE_WIDTH;
  let curY = 0.693 * CARD_FACE_HEIGHT;
  fctx.textAlign = "center";
  fctx.textBaseline = "top";

  const nameSize = (reporter.name.length > 40 ? 3.4 : 4.5) * cqw;
  fctx.font = `700 ${nameSize}px ${fontFamily}`;
  fctx.fillStyle = "#111111";
  for (const line of wrapTextLines(fctx, reporter.name, idMaxW, 2)) {
    fctx.fillText(line, idX, curY);
    curY += nameSize * 1.12;
  }

  const subFields: { text: string; size: number; color: string }[] = [
    { text: reporter.designation, size: 3.5 * cqw, color: "#111111" },
    { text: reporter.city, size: 2.8 * cqw, color: "#222222" },
  ];
  for (const field of subFields) {
    curY += 0.4 * cqw;
    fctx.font = `700 ${field.size}px ${fontFamily}`;
    fctx.fillStyle = field.color;
    const [line = ""] = wrapTextLines(fctx, field.text, idMaxW, 1);
    fctx.fillText(line, idX, curY);
    curY += field.size * 1.12;
  }

  // Serial number on front
  const serial = reporter.serial_number || "—";
  const serialSize = 4.0 * cqw;
  fctx.font = `700 ${serialSize}px ${fontFamily}`;
  fctx.fillStyle = "#ffffff";
  const [serialLine = ""] = wrapTextLines(fctx, serial, 0.38 * CARD_FACE_WIDTH, 1);
  fctx.fillText(serialLine, 0.205 * CARD_FACE_WIDTH, 0.922 * CARD_FACE_HEIGHT);

  // QR code on front
  const qrX = 0.696 * CARD_FACE_WIDTH;
  const qrY = 0.811 * CARD_FACE_HEIGHT;
  const qrSize = 0.268 * CARD_FACE_WIDTH;
  const qrPad = 0.006 * CARD_FACE_WIDTH;
  fctx.fillStyle = "#ffffff";
  fctx.fillRect(qrX, qrY, qrSize, qrSize);
  fctx.drawImage(qrImg, qrX + qrPad, qrY + qrPad, qrSize - qrPad * 2, qrSize - qrPad * 2);

  // Back face
  const bctx = backCanvas.ctx;
  bctx.drawImage(
    templateImg,
    CARD_FACE_WIDTH,
    0,
    CARD_FACE_WIDTH,
    CARD_FACE_HEIGHT,
    0,
    0,
    CARD_FACE_WIDTH,
    CARD_FACE_HEIGHT,
  );
  const backX = 0.285 * CARD_FACE_WIDTH;
  const backMaxW = 0.67 * CARD_FACE_WIDTH;
  bctx.textAlign = "left";
  bctx.textBaseline = "top";
  bctx.fillStyle = "#111111";

  const backLines: { text: string; top: number; size: number; maxLines: number }[] = [
    { text: reporter.cnic || "Private", top: 0.182 * CARD_FACE_HEIGHT, size: 4.1 * cqw, maxLines: 1 },
    { text: reporter.contact, top: 0.2225 * CARD_FACE_HEIGHT, size: 4.1 * cqw, maxLines: 1 },
    { text: `${reporter.issue_date} — ${reporter.expiry_date}`, top: 0.2625 * CARD_FACE_HEIGHT, size: 3.5 * cqw, maxLines: 1 },
    { text: reporter.address || "Private", top: 0.3025 * CARD_FACE_HEIGHT, size: 3.4 * cqw, maxLines: 2 },
  ];
  for (const item of backLines) {
    bctx.font = `700 ${item.size}px ${fontFamily}`;
    let y = item.top;
    for (const line of wrapTextLines(bctx, item.text, backMaxW, item.maxLines)) {
      bctx.fillText(line, backX, y);
      y += item.size * 1.15;
    }
  }

  return {
    front: dataUrlToBytes(frontCanvas.canvas.toDataURL("image/png")),
    back: dataUrlToBytes(backCanvas.canvas.toDataURL("image/png")),
  };
}

async function drawCenteredField(
  pdfDoc: PDFDocument,
  page: PDFPage,
  font: PDFFont,
  text: string,
  xCenter: number,
  yBaseline: number,
  fontSize: number,
) {
  try {
    const width = font.widthOfTextAtSize(text, fontSize);
    page.drawText(text, {
      x: xCenter - width / 2,
      y: yBaseline,
      size: fontSize,
      font,
      color: TEXT_COLOR,
    });
  } catch {
    // Fallback for non-WinAnsi Unicode text (e.g., Urdu serial numbers).
    const scale = 4;
    const probe = createCanvas(400, 80);
    if (!probe) return;
    const fontCss = `700 ${fontSize * scale}px Calibri, "Segoe UI", Arial, sans-serif`;
    probe.ctx.font = fontCss;
    const measured = Math.ceil(probe.ctx.measureText(text).width) + 16;
    const height = Math.ceil(fontSize * scale * 1.4);
    const out = createCanvas(Math.max(measured, 16), height);
    if (!out) return;
    out.ctx.font = fontCss;
    out.ctx.fillStyle = "#111111";
    out.ctx.textAlign = "center";
    out.ctx.textBaseline = "alphabetic";
    out.ctx.fillText(text, out.canvas.width / 2, fontSize * scale * 1.05);
    const png = await pdfDoc.embedPng(dataUrlToBytes(out.canvas.toDataURL("image/png")));
    const drawW = out.canvas.width / scale;
    const drawH = out.canvas.height / scale;
    page.drawImage(png, {
      x: xCenter - drawW / 2,
      y: yBaseline - drawH * 0.25,
      width: drawW,
      height: drawH,
    });
  }
}

export async function generateAuthorityLetterPdf(
  reporter: Reporter,
  membershipStatus: string,
): Promise<Uint8Array> {
  if (credentialStatus(reporter) !== "active" || membershipStatus !== "active") {
    throw new Error(
      "Authority letter is only available for active credentials and active memberships.",
    );
  }

  const response = await fetch("/authority-letter-template.pdf");
  if (!response.ok) {
    throw new Error("Could not load authority letter template.");
  }

  const templateBytes = new Uint8Array(await response.arrayBuffer());
  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  if (!page) {
    throw new Error("Authority letter template has no pages.");
  }

  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qrDataUrl = await QRCode.toDataURL(qrProfileUrl(reporter.id), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 600,
  });

  await drawCenteredField(
    pdfDoc,
    page,
    font,
    reporter.serial_number || "—",
    164.8,
    613.4,
    11.5,
  );
  await drawCenteredField(
    pdfDoc,
    page,
    font,
    formatAuthorityDate(reporter.issue_date),
    489.5,
    641.0,
    11.5,
  );
  await drawCenteredField(
    pdfDoc,
    page,
    font,
    formatAuthorityDate(reporter.expiry_date),
    489.5,
    613.4,
    11.5,
  );

  const qrImage = await pdfDoc.embedPng(dataUrlToBytes(qrDataUrl));
  page.drawImage(qrImage, {
    x: 464,
    y: PAGE_HEIGHT - 442,
    width: 100,
    height: 100,
  });

  const cardPngs = await renderCardFacesPngs(reporter, qrDataUrl);
  if (cardPngs) {
    const [frontImg, backImg] = await Promise.all([
      pdfDoc.embedPng(cardPngs.front),
      pdfDoc.embedPng(cardPngs.back),
    ]);
    const cardHeight = 252;
    const cardWidth = cardHeight * (CARD_FACE_WIDTH / CARD_FACE_HEIGHT);
    const gap = 16;
    const yCards = PAGE_HEIGHT - 514;
    page.drawImage(frontImg, {
      x: 44,
      y: yCards,
      width: cardWidth,
      height: cardHeight,
    });
    page.drawImage(backImg, {
      x: 44 + cardWidth + gap,
      y: yCards,
      width: cardWidth,
      height: cardHeight,
    });
  }

  return await pdfDoc.save();
}

export async function downloadAuthorityLetterPdf(
  reporter: Reporter,
  membershipStatus: string,
): Promise<void> {
  const pdfBytes = await generateAuthorityLetterPdf(reporter, membershipStatus);
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeAuthorityFilename(reporter);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
