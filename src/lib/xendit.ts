const XENDIT_QR_API_URL = "https://api.xendit.co/qr_codes";

export interface XenditQrResponse {
  id: string;
  reference_id?: string;
  external_id?: string;
  type: string;
  currency?: string;
  amount: number;
  qr_string: string;
  status: string;
  expires_at?: string;
}

export function getXenditAuthHeader(): string {
  const secretKey = process.env.XENDIT_SECRET_KEY;
  if (!secretKey) {
    throw new Error("XENDIT_SECRET_KEY is not configured in environment variables");
  }
  const encoded = Buffer.from(`${secretKey}:`).toString("base64");
  return `Basic ${encoded}`;
}

export async function createXenditDynamicQris(params: {
  externalId: string;
  amount: number;
  expiresAtIso: string;
  callbackUrl?: string;
}): Promise<XenditQrResponse> {
  const authHeader = getXenditAuthHeader();

  // Xendit QR Codes API (api-version 2022-07-31) for dynamic QRIS
  const response = await fetch(XENDIT_QR_API_URL, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
      "api-version": "2022-07-31",
    },
    body: JSON.stringify({
      reference_id: params.externalId,
      type: "DYNAMIC",
      currency: "IDR",
      amount: Math.round(params.amount),
      expires_at: params.expiresAtIso,
      ...(params.callbackUrl ? { callback_url: params.callbackUrl } : {}),
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    const message =
      data?.message || data?.error_code || "Failed to create Xendit QRIS code";
    throw new Error(`Xendit API Error (${response.status}): ${message}`);
  }

  return data as XenditQrResponse;
}

/**
 * Simulates payment in Xendit Sandbox (for testing/demo when Xendit test simulator endpoint is used).
 * Xendit Sandbox provides POST https://api.xendit.co/qr_codes/{qr_id}/payments/simulate
 */
export async function simulateXenditQrisPayment(qrId: string, amount: number) {
  const authHeader = getXenditAuthHeader();

  const response = await fetch(`${XENDIT_QR_API_URL}/${qrId}/payments/simulate`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
      "api-version": "2022-07-31",
    },
    body: JSON.stringify({ amount: Math.round(amount) }),
  });

  const data = await response.json();
  if (!response.ok) {
    const message =
      data?.message || data?.error_code || "Failed to simulate Xendit QRIS payment";
    throw new Error(`Xendit Simulate Error (${response.status}): ${message}`);
  }

  return data;
}
