export type ParsedTableQrResult =
  | {
      valid: true;
      outlet: string;
      table: number;
      token: string;
      path: string;
    }
  | {
      valid: false;
      error: string;
    };

const INVALID_QR_MESSAGE =
  "QR Code tidak dikenali. Pastikan Anda memindai QR Code resmi di meja Mie Dower.";

function buildValidResult(
  outlet: string,
  tableRaw: unknown,
  token: string
): ParsedTableQrResult {
  const cleanOutlet = outlet.trim();
  const cleanToken = token.trim();
  const tableNum = Number(tableRaw);

  if (
    !cleanOutlet ||
    !cleanToken ||
    !Number.isInteger(tableNum) ||
    tableNum <= 0
  ) {
    return { valid: false, error: INVALID_QR_MESSAGE };
  }

  const path = `/order?outlet=${encodeURIComponent(
    cleanOutlet
  )}&table=${tableNum}&token=${encodeURIComponent(cleanToken)}`;

  return {
    valid: true,
    outlet: cleanOutlet,
    table: tableNum,
    token: cleanToken,
    path,
  };
}

/**
 * Parses QR payloads from Mie Dower table stickers in multiple formats:
 * 1. Full or relative URL:
 *    https://domain.vercel.app/order?outlet=janti&table=1&token=xxx
 *    /order?outlet=janti&table=1&token=xxx
 * 2. JSON string:
 *    {"outlet":"janti","table":1,"token":"xxx"}
 * 3. Pipe-delimited string:
 *    MIEDOWER|JANTI|1|xxx
 */
export function parseTableQrPayload(rawValue: string): ParsedTableQrResult {
  const raw = rawValue.trim();
  if (!raw) {
    return { valid: false, error: INVALID_QR_MESSAGE };
  }

  // Format 1: URL (http/https or relative /order?...)
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("/order")
  ) {
    try {
      const url = raw.startsWith("/")
        ? new URL(raw, "https://miedower.local")
        : new URL(raw);

      if (!url.pathname.endsWith("/order")) {
        return { valid: false, error: INVALID_QR_MESSAGE };
      }

      const outlet = url.searchParams.get("outlet") ?? "";
      const table = url.searchParams.get("table");
      const token = url.searchParams.get("token") ?? "";

      return buildValidResult(outlet, table, token);
    } catch {
      return { valid: false, error: INVALID_QR_MESSAGE };
    }
  }

  // Format 2: JSON payload
  if (raw.startsWith("{") && raw.endsWith("}")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const outlet = String(
        parsed.outlet ?? parsed.outlet_slug ?? parsed.outletId ?? ""
      );
      const table = parsed.table ?? parsed.table_number ?? parsed.tableNumber;
      const token = String(
        parsed.token ?? parsed.qr_token ?? parsed.qrToken ?? ""
      );

      return buildValidResult(outlet, table, token);
    } catch {
      return { valid: false, error: INVALID_QR_MESSAGE };
    }
  }

  // Format 3: Delimited string `MIEDOWER|JANTI|1|xxx`
  if (raw.toUpperCase().startsWith("MIEDOWER|")) {
    const parts = raw.split("|");
    if (parts.length >= 4) {
      const outlet = parts[1].toLowerCase();
      const table = parts[2];
      const token = parts.slice(3).join("|");
      return buildValidResult(outlet, table, token);
    }
  }

  return { valid: false, error: INVALID_QR_MESSAGE };
}
