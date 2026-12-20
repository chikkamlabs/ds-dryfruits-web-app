
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function GET(request: NextRequest) {
  try {
    const toSign = request.nextUrl.searchParams.get("request");

    if (!toSign) {
      return new NextResponse("Missing request parameter", {
        status: 400,
      });
    }

    // Read encrypted private key directly from environment
    const encryptedPrivateKey = process.env.QZ_SIGNING_KEY;

    const passphrase = process.env.QZ_SIGNING_KEY_PASSPHRASE;

    if (!encryptedPrivateKey) {
      throw new Error("QZ_SIGNING_KEY is not configured.");
    }

    if (!passphrase) {
      throw new Error("QZ_SIGNING_KEY_PASSPHRASE is not configured.");
    }

    // Support both actual multiline PEM and escaped newline format
    const normalizedPrivateKey = encryptedPrivateKey.replace(/\\n/g, "\n").trim();

    console.log("QZ key exists:", !!encryptedPrivateKey);
console.log("QZ key length:", encryptedPrivateKey?.length);
console.log("QZ key starts correctly:",
  encryptedPrivateKey?.startsWith("-----BEGIN ENCRYPTED PRIVATE KEY-----")
);
console.log("QZ passphrase exists:", !!passphrase);

    // Decrypt the private key using its passphrase
    const privateKey = crypto.createPrivateKey({
      key: normalizedPrivateKey,
      format: "pem",
      passphrase,
    });

    // Sign QZ Tray request
    const signature = crypto.sign(
      "RSA-SHA512",
      Buffer.from(toSign, "utf8"),
      privateKey
    );

    return new NextResponse(signature.toString("base64"), {
      status: 200,
      headers: {
        "Content-Type": "text/plain",
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    console.error(
      "QZ signing error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return new NextResponse("Signing failed", {
      status: 500,
    });
  }
}
