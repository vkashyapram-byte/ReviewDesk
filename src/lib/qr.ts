import QRCode from "qrcode";

/**
 * Generates a high-error-correction QR code (Level H with a 4-module quiet zone)
 * encoding the tag's public URL. Both printed QR codes and NFC tags share this exact URL.
 */
export async function generateQrPng(url: string, size = 512): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    errorCorrectionLevel: "H",
    margin: 4,
    width: size,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

export async function generateQrSvg(url: string, size = 512): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "H",
    margin: 4,
    width: size,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}
