import type { GeneratedBill } from '@/lib/generateBill';
import type { QZPrintData } from '@/lib/qzPrint';

const ESC = '\x1B';
const GS = '\x1D';
const LF = '\x0A';

const INIT = ESC + '@';

const ALIGN_LEFT = ESC + 'a' + '\x00';
const ALIGN_CENTER = ESC + 'a' + '\x01';
const ALIGN_RIGHT = ESC + 'a' + '\x02';

const BOLD_ON = ESC + 'E' + '\x01';
const BOLD_OFF = ESC + 'E' + '\x00';

const NORMAL_SIZE = ESC + '!' + '\x00';
const DOUBLE_HEIGHT = ESC + '!' + '\x10';
const DOUBLE_SIZE = ESC + '!' + '\x30';

const FONT_NORMAL = ESC + 'M' + '\x00';
const FONT_SMALL = ESC + 'M' + '\x01';

const CUT = GS + 'V' + '\x00';

const RECEIPT_WIDTH = 48;

const SHOP_NAME = 'DS DRY FRUITS';

const SHOP_ADDRESS_LINE_1 =
  '8-9-40/1,2 Vankayalavari street';

const SHOP_ADDRESS_LINE_2 =
  'Main Road, Rajamahendravaram';

const SHOP_PHONE = 'Ph: 75697 98930';

/**
 * IMPORTANT:
 * Replace this with the actual live customer website URL.
 */
const ONLINE_ORDER_URL =
  'https://ds-dry-fruits.vercel.app';

function money(value: number): string {
  return `Rs.${Number(value || 0).toFixed(2)}`;
}

function sanitizeText(value: unknown): string {
  return String(value ?? '')
    .replace(/\r/g, ' ')
    .replace(/\n/g, ' ')
    .trim();
}

function repeatSpace(count: number): string {
  return ' '.repeat(Math.max(0, count));
}

function padRight(value: string, width: number): string {
  const text = sanitizeText(value);

  if (text.length >= width) {
    return text.substring(0, width);
  }

  return text + repeatSpace(width - text.length);
}

function padLeft(value: string, width: number): string {
  const text = sanitizeText(value);

  if (text.length >= width) {
    return text.substring(0, width);
  }

  return repeatSpace(width - text.length) + text;
}

function twoColumn(
  left: string,
  right: string
): string {
  const rightWidth = 16;
  const leftWidth = RECEIPT_WIDTH - rightWidth;

  return (
    padRight(left, leftWidth) +
    padLeft(right, rightWidth) +
    LF
  );
}

function separator(char = '-'): string {
  return char.repeat(RECEIPT_WIDTH) + LF;
}

/**
 * ESC/POS native QR code.
 *
 * Based on the standard ESC/POS QR command sequence.
 */
function qrCode(data: string): string {
  const qrData = sanitizeText(data);

  // This implementation expects an ASCII URL.
  const dataLength = qrData.length + 3;

  const pL = String.fromCharCode(dataLength % 256);
  const pH = String.fromCharCode(
    Math.floor(dataLength / 256)
  );

  const moduleSize = '\x06';

  const errorCorrection = '\x30';

  return (
    // Select QR model 2
    GS +
    '(k' +
    '\x04\x00' +
    '\x31\x41\x32\x00' +

    // Module size
    GS +
    '(k' +
    '\x03\x00' +
    '\x31\x43' +
    moduleSize +

    // Error correction
    GS +
    '(k' +
    '\x03\x00' +
    '\x31\x45' +
    errorCorrection +

    // Store QR data
    GS +
    '(k' +
    pL +
    pH +
    '\x31\x50\x30' +
    qrData +

    // Print QR
    GS +
    '(k' +
    '\x03\x00' +
    '\x31\x51\x30'
  );
}

/**
 * Converts the shop logo into a resized PNG data URL.
 *
 * This runs in the browser because it uses canvas.
 */
async function prepareLogo(): Promise<string | null> {
  try {
    const response = await fetch('/dsdryfruits.png', {
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    const blob = await response.blob();

    const imageUrl = URL.createObjectURL(blob);

    try {
      const image = await new Promise<HTMLImageElement>(
        (resolve, reject) => {
          const img = new Image();

          img.onload = () => resolve(img);
          img.onerror = reject;

          img.src = imageUrl;
        }
      );

      const maxWidth = 280;

      const scale = Math.min(
        1,
        maxWidth / image.naturalWidth
      );

      const width = Math.max(
        1,
        Math.round(image.naturalWidth * scale)
      );

      const height = Math.max(
        1,
        Math.round(image.naturalHeight * scale)
      );

      const canvas = document.createElement('canvas');

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');

      if (!context) {
        return null;
      }

      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, width, height);

      context.drawImage(
        image,
        0,
        0,
        width,
        height
      );

      return canvas.toDataURL(
        'image/png'
      );
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  } catch (error) {
    console.warn(
      'Thermal logo preparation failed:',
      error
    );

    return null;
  }
}

/**
 * Generates QZ Tray ESC/POS data for the TVS RP 3230.
 */
export async function generateThermalReceipt(
  bill: GeneratedBill
): Promise<QZPrintData[]> {
  const data: QZPrintData[] = [];

  /*
   * ----------------------------------------------------
   * INIT
   * ----------------------------------------------------
   */

  data.push({
    type: 'raw',
    format: 'command',
    flavor: 'plain',
    data: INIT,
  });

  /*
   * ----------------------------------------------------
   * LOGO
   * ----------------------------------------------------
   */

  const logo = await prepareLogo();

  if (logo) {
    data.push({
      type: 'raw',
      format: 'image',
      flavor: 'base64',
      data: logo,
      options: {
        language: 'ESCPOS',
        dotDensity: 'double',
      },
    });

    data.push({
      type: 'raw',
      format: 'command',
      flavor: 'plain',
      data: LF,
    });
  }

  /*
   * ----------------------------------------------------
   * SHOP HEADER
   * ----------------------------------------------------
   */

  let header = '';

  header += ALIGN_CENTER;
  header += BOLD_ON;
  header += DOUBLE_SIZE;
  header += SHOP_NAME + LF;

  header += NORMAL_SIZE;
  header += BOLD_OFF;

  header += SHOP_ADDRESS_LINE_1 + LF;
  header += SHOP_ADDRESS_LINE_2 + LF;

  header += LF;

  header += `Bill: ${sanitizeText(bill.billId)}` + LF;
  header += sanitizeText(bill.date) + LF;

  header += separator('=');

  /*
   * ----------------------------------------------------
   * CUSTOMER
   * ----------------------------------------------------
   */

  header += ALIGN_LEFT;

  if (bill.customer) {
    header += BOLD_ON;
    header += 'Customer' + LF;
    header += BOLD_OFF;

    header +=
      `Name: ${sanitizeText(bill.customer.name)}` +
      LF;

    if (bill.customer.mobile) {
      header +=
        `Mobile: ${sanitizeText(
          bill.customer.mobile
        )}` +
        LF;
    }

    header += separator();
  }

  /*
   * ----------------------------------------------------
   * ITEMS HEADER
   * ----------------------------------------------------
   */

  header += BOLD_ON;

  header +=
    padRight('ITEM', 25) +
    padLeft('QTY', 5) +
    padLeft('S.P', 8) +
    padLeft('TOTAL', 10) +
    LF;

  header += BOLD_OFF;

  data.push({
    type: 'raw',
    format: 'command',
    flavor: 'plain',
    data: header,
  });

  /*
   * ----------------------------------------------------
   * ITEMS
   * ----------------------------------------------------
   */

  for (const item of bill.items) {
    const name = sanitizeText(item.name);

    const firstLine =
      padRight(name, 25) +
      padLeft(
        String(item.quantity),
        5
      ) +
      padLeft(
        Number(item.selling_price).toFixed(2),
        8
      ) +
      padLeft(
        Number(item.row_total).toFixed(2),
        10
      ) +
      LF;

    data.push({
      type: 'raw',
      format: 'command',
      flavor: 'plain',
      data: firstLine,
    });

    /*
     * MRP line
     *
     * We keep MRP underneath the item so the main
     * receipt columns remain readable.
     */
    const mrpLine =
      `  MRP: ${Number(item.mrp).toFixed(2)}` +
      LF;

    data.push({
      type: 'raw',
      format: 'command',
      flavor: 'plain',
      data: mrpLine,
    });
  }

  /*
   * ----------------------------------------------------
   * SUMMARY
   * ----------------------------------------------------
   */

  let summary = '';

  summary += separator();

  summary += twoColumn(
    'Subtotal',
    money(bill.subtotal)
  );

  if (bill.discount > 0) {
    summary += twoColumn(
      'Discount',
      `-${money(bill.discount)}`
    );
  }

  summary += separator();

  summary += BOLD_ON;
  summary += DOUBLE_HEIGHT;

  summary += twoColumn(
    'TOTAL',
    money(bill.total)
  );

  summary += NORMAL_SIZE;
  summary += BOLD_OFF;

  /*
   * ----------------------------------------------------
   * SAVINGS
   * ----------------------------------------------------
   */

  const savedAmount =
    bill.items.reduce(
      (sum, item) =>
        sum +
        (Number(item.mrp) -
          Number(item.selling_price)) *
          Number(item.quantity),
      0
    ) +
    Number(bill.discount || 0);

  summary += LF;

  summary += twoColumn(
    'You have saved',
    money(savedAmount)
  );

  /*
   * ----------------------------------------------------
   * PAYMENT
   * ----------------------------------------------------
   */

  summary += LF;
  summary += BOLD_ON;
  summary += 'Payment' + LF;
  summary += BOLD_OFF;

  for (const payment of bill.payments) {
    const label =
      payment.mode === 'cash'
        ? 'Cash'
        : payment.mode === 'upi'
          ? 'UPI'
          : payment.mode === 'credit'
            ? 'Credit'
            : payment.mode;

    summary += twoColumn(
      label,
      money(payment.amount)
    );
  }

  summary += separator();

  /*
   * ----------------------------------------------------
   * FOOTER
   * ----------------------------------------------------
   */

  summary += ALIGN_CENTER;

  summary += SHOP_PHONE + LF;

  summary += LF;

  summary += BOLD_ON;
  summary += 'Online Order' + LF;
  summary += BOLD_OFF;

  summary += LF;

  data.push({
    type: 'raw',
    format: 'command',
    flavor: 'plain',
    data: summary,
  });

  /*
   * ----------------------------------------------------
   * QR CODE
   * ----------------------------------------------------
   */

  data.push({
    type: 'raw',
    format: 'command',
    flavor: 'plain',
    data: qrCode(ONLINE_ORDER_URL) + LF + LF,
  });

  /*
   * ----------------------------------------------------
   * FINAL FOOTER
   * ----------------------------------------------------
   */

  data.push({
    type: 'raw',
    format: 'command',
    flavor: 'plain',
    data:
      ALIGN_CENTER +
      BOLD_ON +
      'Thank You! Visit Again' +
      LF +
      BOLD_OFF +
      LF +
      LF +
      LF +
      LF +
      CUT,
  });

  return data;
}