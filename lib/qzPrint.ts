// lib/qzPrint.ts

'use client';

declare global {
  interface Window {
    qz: any;
  }
}

/**
 * QZ Tray helper for DS Dry Fruits.
 *
 * Responsibilities:
 * - Load the public QZ certificate
 * - Ask Next.js /api/qz/sign to sign QZ requests
 * - Connect to QZ Tray
 * - Find/select a printer
 * - Send raw ZPL to the Zebra printer
 */

let qzConfigured = false;

/**
 * Configure QZ Tray security.
 *
 * This only needs to be configured once per browser session.
 */
function configureQZSecurity() {
  if (qzConfigured) return;

  if (typeof window === 'undefined' || !window.qz) {
    throw new Error('QZ Tray library is not loaded.');
  }

  const qz = window.qz;

  // Load our public DS Dry Fruits certificate.
  qz.security.setCertificatePromise(
    (
      resolve: (certificate: string) => void,
      reject: (error: unknown) => void
    ) => {
      fetch('/qz/digital-certificate.txt', {
        cache: 'no-store',
        headers: {
          'Content-Type': 'text/plain',
        },
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error(
              'Failed to load QZ digital certificate.'
            );
          }

          return response.text();
        })
        .then((certificate) => {
          resolve(certificate);
        })
        .catch((error) => {
          console.error(
            'QZ certificate error:',
            error
          );

          reject(error);
        });
    }
  );

  // QZ will use SHA-512 for signing.
  qz.security.setSignatureAlgorithm('SHA512');

  // Ask our Next.js API to sign QZ requests.
  qz.security.setSignaturePromise(
    (toSign: string) => {
      return (
        resolve: (signature: string) => void,
        reject: (error: unknown) => void
      ) => {
        fetch(
          `/api/qz/sign?request=${encodeURIComponent(toSign)}`,
          {
            cache: 'no-store',
            headers: {
              'Content-Type': 'text/plain',
            },
          }
        )
          .then((response) => {
            if (!response.ok) {
              throw new Error(
                'QZ signing API failed.'
              );
            }

            return response.text();
          })
          .then((signature) => {
            resolve(signature);
          })
          .catch((error) => {
            console.error(
              'QZ signature error:',
              error
            );

            reject(error);
          });
      };
    }
  );

  qzConfigured = true;
}

/**
 * Connect to QZ Tray.
 */
export async function connectQZ(): Promise<void> {
  if (typeof window === 'undefined' || !window.qz) {
    throw new Error('QZ Tray library is not loaded.');
  }

  configureQZSecurity();

  const qz = window.qz;

  if (qz.websocket.isActive()) {
    return;
  }

  await qz.websocket.connect();
}

/**
 * Disconnect from QZ Tray.
 *
 * Usually you don't need to call this after every print.
 */
export async function disconnectQZ(): Promise<void> {
  if (typeof window === 'undefined' || !window.qz) {
    return;
  }

  const qz = window.qz;

  if (qz.websocket.isActive()) {
    await qz.websocket.disconnect();
  }
}

/**
 * Find available printers.
 */
export async function findPrinters(): Promise<string[]> {
  await connectQZ();

  const printers = await window.qz.printers.find();

  if (!Array.isArray(printers)) {
    return printers ? [printers] : [];
  }

  return printers;
}

/**
 * Find a specific printer by name.
 *
 * Example:
 *
 * await findPrinter('ZDesigner ZD230-203dpi ZPL');
 */
export async function findPrinter(
  printerName: string
): Promise<string> {
  await connectQZ();

  const printer = await window.qz.printers.find(printerName);

  if (!printer) {
    throw new Error(`Printer "${printerName}" was not found.`);
  }

  return printer;
}

/**
 * Print raw ZPL to a Zebra printer.
 *
 * `zpl` should contain the complete ZPL command.
 */
export async function printZPL(
  printerName: string,
  zpl: string
): Promise<void> {
  await connectQZ();

  const qz = window.qz;

  const printer = await qz.printers.find(printerName);

  if (!printer) {
    throw new Error(`Printer "${printerName}" was not found.`);
  }

  const config = qz.configs.create(printer, {
    copies: 1,
  });

  await qz.print(config, [
    {
      type: 'raw',
      format: 'command',
      data: zpl,
    },
  ]);
}

/**
 * Print ZPL to a selected printer.
 *
 * This version accepts the already-created QZ configuration.
 * Useful when you want to reuse the same configuration.
 */
export async function printZPLWithConfig(
  config: any,
  zpl: string
): Promise<void> {
  if (typeof window === 'undefined' || !window.qz) {
    throw new Error('QZ Tray library is not loaded.');
  }

  await connectQZ();

  await window.qz.print(config, [
    {
      type: 'raw',
      format: 'command',
      data: zpl,
    },
  ]);
}

/**
 * Create a QZ printer configuration.
 *
 * This is useful when the application needs to print
 * multiple labels to the same printer.
 */
export async function createPrinterConfig(
  printerName: string
): Promise<any> {
  await connectQZ();

  const printer = await window.qz.printers.find(printerName);

  if (!printer) {
    throw new Error(`Printer "${printerName}" was not found.`);
  }

  return window.qz.configs.create(printer);
}









export type QZPrintData = {
  type?: 'raw';
  format?: 'command' | 'image';
  flavor?: 'plain' | 'base64' | 'hex' | 'file';
  data: string;
  options?: Record<string, unknown>;
};

export async function printThermalReceipt(
  printerName: string,
  data: QZPrintData[]
): Promise<void> {
  await connectQZ();

  const qz = window.qz;

  const printer = await qz.printers.find(printerName);

  if (!printer) {
    throw new Error(`Printer "${printerName}" was not found.`);
  }

  const config = qz.configs.create(printer, {
    copies: 1,
    encoding: 'ISO-8859-1',
  });

  await qz.print(config, data);
}