import dayjs from "dayjs";

export interface StocktakeItem {
  key: string;
  StocktakeId: number;
  DocCode: string;
  WarehouseId: number;
  WarehouseCode: string;
  WarehouseName: string;
  CostingMethod?: string | null;
  StocktakeDate: string;
  Description?: string | null;
  Status: number;
  StatusName?: string | null;
  PostingStatus: number;
  CreatedBy?: number | string | null;
  CreatedByName?: string | null;
  CreatedDate?: string | null;
  ModifiedBy?: number | string | null;
  ModifiedByName?: string | null;
  ModifiedDate?: string | null;
  TotalCountedValue: number;
  TotalSurplusValue: number;
  TotalShortageValue: number;
  ActiveAssignees?: string | null;
}

export interface StocktakeAvailableItem {
  key: string;
  MaterialId: number;
  ItemCode: string;
  ItemName: string;
  Unit: string;
  SystemQty: number;
  ReservedQty: number;
  UnitPrice: number;
}

export interface StocktakeDetailLine {
  key: string;
  SubmissionId: number;
  StocktakeId: number;
  MaterialId: number;
  SubmissionName?: string | null;
  SubmissionTypeId?: number | null;
  ItemCode: string;
  ItemName: string;
  Unit: string;
  SystemQty: number;
  HasDrift?: boolean;
  Qnty: number | null;
  DiffQty: number | null;
  UnitPrice: number;
  Amount: number | null;
  DiffValue: number | null;
  PostingStatus: number;
  Remarks?: string | null;
  ModifiedDate?: string | null;
}

export function formatStocktakeDate(raw?: string | null): string {
  if (!raw) return "---";
  const d = dayjs(raw);
  return d.isValid() ? d.format("DD/MM/YYYY") : String(raw);
}

export function getStocktakeStatusLabel(
  status?: number | null,
  statusName?: string | null,
  isEn = false
): string {
  if (statusName && String(statusName).trim()) return String(statusName).trim();
  const n = Number(status);
  if (n === 0) return isEn ? "Draft" : "Đang lập";
  if (n === 2) return isEn ? "Pending Approval" : "Chờ duyệt";
  if (n === 1 || n === 3) return isEn ? "Approved" : "Đã duyệt";
  if (n === -1 || n === 5) return isEn ? "Rejected" : "Từ chối";
  return "---";
}
