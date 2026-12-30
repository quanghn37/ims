"use client";

import { useCallback, useEffect, useState } from "react";
import { getFeatureData } from "@/lib/feature-api";
import { extractApiList } from "@/lib/api-client";

export interface PaymentTermItem {
  id: number;
  PteCode: string;
  Description: string;
}

export interface ResolvedPaymentTermPayload {
  paytermId?: number;
  pteCode?: string;
  description?: string;
  displayLabel?: string;
}

let cachedPaymentTerms: PaymentTermItem[] | null = null;
let inFlightRequest: Promise<PaymentTermItem[]> | null = null;

export function normalizePaymentTermSearch(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function normalizePaymentTermRow(raw: any): PaymentTermItem | null {
  if (!raw || typeof raw !== "object") return null;
  const rawId = raw.id ?? raw.Id ?? raw.ID ?? raw.PayTermsId ?? raw.PaytermId ?? raw.PayTermId;
  const parsedId = Number(rawId);
  const pteCode = String(raw.PteCode ?? raw.Code ?? raw.PayTermCode ?? "").trim();
  const description = String(raw.Description ?? raw.Name ?? raw.PayTermName ?? "").trim();

  if (!Number.isFinite(parsedId) || parsedId <= 0) {
    return null;
  }

  return {
    id: parsedId,
    PteCode: pteCode,
    Description: description,
  };
}

export async function fetchPaymentTerms(forceRefresh = false): Promise<PaymentTermItem[]> {
  if (!forceRefresh && cachedPaymentTerms && cachedPaymentTerms.length > 0) {
    return cachedPaymentTerms;
  }

  if (!forceRefresh && inFlightRequest) {
    return inFlightRequest;
  }

  inFlightRequest = getFeatureData(
    "api/get-payment-terms",
    {
      WSId: "",
      Keyword: "",
    },
    {
      skipCache: forceRefresh,
      ttlMs: 10 * 60 * 1000,
    }
  )
    .then((res) => {
      const rows = extractApiList<any>(res)
        .map(normalizePaymentTermRow)
        .filter((item): item is PaymentTermItem => item !== null);
      cachedPaymentTerms = rows;
      return rows;
    })
    .finally(() => {
      inFlightRequest = null;
    });

  return inFlightRequest;
}

export function getCachedPaymentTerms(): PaymentTermItem[] {
  return cachedPaymentTerms ?? [];
}

export function formatPaymentTermLabel(item: PaymentTermItem): string {
  if (item.PteCode && item.Description) {
    return `${item.PteCode} - ${item.Description}`;
  }
  return item.Description || item.PteCode || String(item.id);
}

export function findPaymentTerm(
  value: unknown,
  list: PaymentTermItem[] = getCachedPaymentTerms()
): PaymentTermItem | undefined {
  if (value === undefined || value === null) return undefined;
  const rawStr = String(value).trim();
  if (!rawStr) return undefined;

  if (list.length === 0) return undefined;

  // 1. Khớp theo id (số)
  if (/^\d+$/.test(rawStr)) {
    const numId = Number(rawStr);
    const byId = list.find((item) => item.id === numId);
    if (byId) return byId;
  }

  const lower = rawStr.toLowerCase();

  // 2. Khớp chính xác theo PteCode
  const byCode = list.find((item) => item.PteCode.toLowerCase() === lower);
  if (byCode) return byCode;

  // 3. Khớp chính xác theo Description
  const byDesc = list.find((item) => item.Description.toLowerCase() === lower);
  if (byDesc) return byDesc;

  // 4. Khớp theo chuỗi gộp "PteCode - Description" hoặc tiền tố PteCode
  const byFullLabel = list.find(
    (item) => formatPaymentTermLabel(item).toLowerCase() === lower
  );
  if (byFullLabel) return byFullLabel;

  const dashIdx = rawStr.indexOf(" - ");
  if (dashIdx > 0) {
    const prefixCode = rawStr.slice(0, dashIdx).trim().toLowerCase();
    const byPrefix = list.find((item) => item.PteCode.toLowerCase() === prefixCode);
    if (byPrefix) return byPrefix;
  }

  return undefined;
}

export function extractRecordPaymentTermValue(record: any): number | string | undefined {
  if (!record || typeof record !== "object") return undefined;

  const rawId =
    record.PayTermsId ??
    record.PaytermId ??
    record.PayTermId ??
    record.PaymentTermId ??
    record.PaytermID;

  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== "") {
    const numId = Number(rawId);
    if (Number.isFinite(numId) && numId > 0) {
      return numId;
    }
    return String(rawId).trim();
  }

  const rawCodeOrDesc =
    record.PayTerms ??
    record.PaymentTerm ??
    record.PteCode ??
    record.PayTerm;

  if (rawCodeOrDesc !== undefined && rawCodeOrDesc !== null && String(rawCodeOrDesc).trim() !== "") {
    const strVal = String(rawCodeOrDesc).trim();
    if (/^\d+$/.test(strVal)) {
      const numVal = Number(strVal);
      if (numVal > 0) return numVal;
    }
    return strVal;
  }

  return undefined;
}

export function resolvePaymentTermPayload(
  value: unknown,
  list: PaymentTermItem[] = getCachedPaymentTerms()
): ResolvedPaymentTermPayload {
  if (value === undefined || value === null || String(value).trim() === "") {
    return {};
  }

  const matched = findPaymentTerm(value, list);
  if (matched) {
    return {
      paytermId: matched.id,
      pteCode: matched.PteCode || undefined,
      description: matched.Description || undefined,
      displayLabel: formatPaymentTermLabel(matched),
    };
  }

  const rawStr = String(value).trim();
  if (/^\d+$/.test(rawStr)) {
    const numId = Number(rawStr);
    return {
      paytermId: numId > 0 ? numId : undefined,
      displayLabel: rawStr,
    };
  }

  return {
    pteCode: rawStr,
    displayLabel: rawStr,
  };
}

export function formatPaymentTermDisplay(
  value: unknown,
  list: PaymentTermItem[] = getCachedPaymentTerms()
): string {
  if (value === undefined || value === null) return "";
  const rawStr = String(value).trim();
  if (!rawStr) return "";

  const matched = findPaymentTerm(value, list);
  if (matched) return formatPaymentTermLabel(matched);
  return rawStr;
}

export function usePaymentTerms(enabled = true) {
  const [paymentTerms, setPaymentTerms] = useState<PaymentTermItem[]>(() => getCachedPaymentTerms());
  const [loading, setLoading] = useState<boolean>(
    () => enabled && (!cachedPaymentTerms || cachedPaymentTerms.length === 0)
  );

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const rows = await fetchPaymentTerms(forceRefresh);
      setPaymentTerms(rows);
    } catch (error) {
      console.warn("Failed to fetch payment terms:", (error as { message?: unknown })?.message || error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (cachedPaymentTerms && cachedPaymentTerms.length > 0) {
      setPaymentTerms(cachedPaymentTerms);
      setLoading(false);
      return;
    }
    load(false);
  }, [enabled, load]);

  const findTerm = useCallback(
    (value: unknown) => findPaymentTerm(value, paymentTerms),
    [paymentTerms]
  );

  const formatTerm = useCallback(
    (value: unknown) => formatPaymentTermDisplay(value, paymentTerms),
    [paymentTerms]
  );

  return {
    paymentTerms,
    loading,
    refresh: () => load(true),
    findTerm,
    formatTerm,
  };
}
