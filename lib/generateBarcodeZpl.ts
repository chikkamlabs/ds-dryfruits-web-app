export interface BarcodeLabelData {
  name: string;
  mrp: number | string;
  barcode: string;
  copies?: number;
}

export function generateBarcodeZpl({
  name,
  mrp,
  barcode,
  copies = 1,
}: BarcodeLabelData): string {
  const safeName = String(name)
    .replace(/[\^~\\]/g, ' ')
    .trim();

  const safeMrp = String(mrp)
    .replace(/[\^~\\]/g, ' ')
    .trim();

  const safeBarcode = String(barcode)
    .replace(/[\^~\\]/g, '')
    .trim();

  return `
^XA
^CI28

^FO40,30
^A0N,35,35
^FD${safeName}^FS

^FO40,75
^A0N,30,30
^FDMRP: Rs. ${safeMrp}^FS

^FO40,120
^BY2,2,60
^BCN,60,Y,N,N
^FD${safeBarcode}^FS

^PQ${Math.max(1, copies)},0,1,N

^XZ
`.trim();
}