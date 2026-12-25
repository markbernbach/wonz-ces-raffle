import QRCode from "qrcode";

export async function renderQr(
  canvas: HTMLCanvasElement,
  text: string,
  width = 196,
): Promise<void> {
  await QRCode.toCanvas(canvas, text || "WONZ", {
    width,
    margin: 1,
    color: {
      dark: "#1A1D21",
      light: "#F2EBE0",
    },
    errorCorrectionLevel: "M",
  });
  canvas.style.removeProperty("width");
  canvas.style.removeProperty("height");
}

export function downloadQr(canvas: HTMLCanvasElement, filename: string): void {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = filename;
  link.click();
}
