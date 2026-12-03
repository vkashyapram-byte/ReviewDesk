import QRCode from "qrcode";

export interface QrOptions {
  size?: number;
  fg?: string;
  bg?: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeQrOptions(options?: QrOptions) {
  const size =
    options?.size && Number.isFinite(options.size)
      ? Math.min(2048, Math.max(128, Math.round(options.size)))
      : 512;
  const fg = options?.fg && HEX_COLOR_RE.test(options.fg) ? options.fg : "#0f172a";
  const bg = options?.bg && HEX_COLOR_RE.test(options.bg) ? options.bg : "#ffffff";
  return { size, fg, bg };
}

/**
 * Generates a high-error-correction QR code (Level H with a 4-module quiet zone)
 * encoding the tag's public URL. Both printed QR codes and NFC tags share this exact URL.
 */
export async function generateQrPng(url: string, options?: QrOptions): Promise<Buffer> {
  const { size, fg, bg } = normalizeQrOptions(options);
  return QRCode.toBuffer(url, {
    type: "png",
    errorCorrectionLevel: "H",
    margin: 4,
    width: size,
    color: {
      dark: fg,
      light: bg,
    },
  });
}

export async function generateQrSvg(url: string, options?: QrOptions): Promise<string> {
  const { size, fg, bg } = normalizeQrOptions(options);
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "H",
    margin: 4,
    width: size,
    color: {
      dark: fg,
      light: bg,
    },
  });
}
