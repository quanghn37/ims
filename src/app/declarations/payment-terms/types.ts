export interface PaymentTermRecord {
  Id: number;
  PteId?: number | null;
  PteCode: string;
  PteName: string;
  CreatedBy?: number | string | null;
  CreatedByName?: string | null;
  CreatedDate?: string | null;
  ModifiedBy?: number | string | null;
  ModifiedByName?: string | null;
  ModifiedDate?: string | null;
  [key: string]: unknown;
}

export interface PaymentTermFormPayload {
  Id?: number;
  PteCode: string;
  PteName: string;
}

function cleanString(value: unknown): string {
  if (value === undefined || value === null) return "";
  const str = String(value).trim();
  return str.toUpperCase() === "NULL" ? "" : str;
}

export function normalizePaymentTermRecord(
  raw: Record<string, any>,
  fallbackIndex = 0
): PaymentTermRecord {
  const idRaw = raw?.Id ?? raw?.id;
  const id =
    idRaw !== undefined && idRaw !== null && !Number.isNaN(Number(idRaw))
      ? Number(idRaw)
      : fallbackIndex + 1;

  const pteIdRaw = raw?.PteId ?? raw?.pteId;
  const pteId =
    pteIdRaw !== undefined && pteIdRaw !== null && !Number.isNaN(Number(pteIdRaw))
      ? Number(pteIdRaw)
      : null;

  return {
    ...raw,
    Id: id,
    PteId: pteId,
    PteCode: cleanString(raw?.PteCode ?? raw?.pteCode),
    PteName: cleanString(raw?.PteName ?? raw?.pteName),
    CreatedBy: raw?.CreatedBy ?? null,
    CreatedByName: cleanString(raw?.CreatedByName) || null,
    CreatedDate: cleanString(raw?.CreatedDate) || null,
    ModifiedBy: raw?.ModifiedBy ?? null,
    ModifiedByName: cleanString(raw?.ModifiedByName) || null,
    ModifiedDate: cleanString(raw?.ModifiedDate) || null,
  };
}

export function formatDateTimeDisplay(value?: string | null): string {
  if (!value) return "---";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}
