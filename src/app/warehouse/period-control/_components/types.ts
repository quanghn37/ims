export type PeriodControlStatus = "Open" | "Closed";

export interface WarehousePeriodControlItem {
  key: string;
  PeriodControlId?: number | string | null;
  WarehouseId: number | string;
  WarehouseCode: string;
  WarehouseName: string;
  CostingMethod: string;
  Period: string; // YYYY-MM
  Status: PeriodControlStatus;
  StatusName?: string | null;

  // Tổng quan kỳ
  TotalMaterials: number;
  TotalClosingValue: number;

  // 3 tầng kiểm soát trước đóng kỳ (Pre-check)
  PendingDocCount: number;
  NegativeStockCount: number;
  UnpricedAvgIssueCount: number;

  // Dấu vết audit
  ClosedBy?: string | number | null;
  ClosedByName?: string | null;
  ClosedDate?: string | null;
  ReopenedBy?: string | number | null;
  ReopenedByName?: string | null;
  ReopenedDate?: string | null;
  Remarks?: string | null;
  CreatedDate?: string | null;
  UpdatedDate?: string | null;

  // 2 cờ điều khiển thao tác & kiểm tra Strict Reverse Reopen từ BE
  HasLaterClosedPeriod?: boolean;
  CanClose: boolean;
  CanReopen: boolean;
}

export interface PeriodLovOption {
  Period: string; // YYYY-MM
  TotalWarehouses: number;
  OpenCount: number;
  ClosedCount: number;
}

export interface WarehouseOption {
  WarehouseId: number | string;
  WarehouseCode: string;
  WarehouseName: string;
  CostingMethod?: string;
}

export function formatPeriodDisplay(period?: string | null): string {
  if (!period) return "---";
  const str = String(period).trim();
  if (/^\d{4}-\d{2}$/.test(str)) {
    const [y, m] = str.split("-");
    return `${m}/${y}`;
  }
  return str;
}

export function formatAuditDateTime(raw?: string | null): string {
  if (!raw) return "---";
  const str = String(raw).trim();
  if (!str || str.startsWith("1900")) return "---";
  const d = new Date(str);
  if (!isNaN(d.getTime()) && (str.includes("T") || /^\d{4}-\d{2}-\d{2}/.test(str))) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  }
  return str;
}

export function isWeightedAverageCosting(costingMethod?: string | null): boolean {
  if (!costingMethod) return true;
  const s = String(costingMethod).trim().toLowerCase();
  return (
    s.includes("bình quân") ||
    s.includes("binh quan") ||
    s.includes("avg") ||
    s.includes("average") ||
    s.includes("wac")
  );
}

export function buildCloseBlockReason(
  record: WarehousePeriodControlItem,
  isEn: boolean
): string {
  if (record.Status === "Closed") {
    return isEn ? "This period is already closed." : "Kỳ kho này đã được đóng.";
  }
  const issues: string[] = [];
  if (record.PendingDocCount > 0) {
    issues.push(
      isEn
        ? `${record.PendingDocCount} pending document(s)`
        : `${record.PendingDocCount} phiếu chờ duyệt`
    );
  }
  if (record.NegativeStockCount > 0) {
    issues.push(
      isEn
        ? `${record.NegativeStockCount} negative stock item(s)`
        : `${record.NegativeStockCount} vật tư tồn âm`
    );
  }
  if (record.UnpricedAvgIssueCount > 0) {
    issues.push(
      isEn
        ? `${record.UnpricedAvgIssueCount} unpriced average issue(s)`
        : `${record.UnpricedAvgIssueCount} phiếu xuất chưa áp giá BQ`
    );
  }
  if (issues.length > 0) {
    return isEn
      ? `Cannot close period: ${issues.join(", ")}.`
      : `Chưa thể đóng kỳ: còn ${issues.join(", ")}.`;
  }
  return isEn
    ? "Period is not eligible to close."
    : "Kỳ kho chưa đủ điều kiện đóng.";
}

export function buildReopenBlockReason(
  record: WarehousePeriodControlItem,
  laterClosedPeriod?: string | null,
  isEn = false
): string {
  if (record.Status !== "Closed") return "";
  if (laterClosedPeriod) {
    return isEn
      ? `Cannot reopen ${formatPeriodDisplay(record.Period)} because a later period (${formatPeriodDisplay(laterClosedPeriod)}) is still Closed. Reopen from the latest period backward.`
      : `Không thể mở lại kỳ ${formatPeriodDisplay(record.Period)} vì kỳ sau (${formatPeriodDisplay(laterClosedPeriod)}) đang Đã đóng. Vui lòng mở lại từ kỳ mới nhất lùi dần về trước.`;
  }
  return isEn
    ? "Cannot reopen this period because a newer period is still Closed (Strict Reverse Reopen)."
    : "Không thể mở lại kỳ này vì có kỳ sau đang ở trạng thái Đã đóng (phải mở lùi từ kỳ mới nhất).";
}
