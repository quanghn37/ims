export interface StockItemDetail {
  id: string;
  itemCode: string;
  itemName: string;
  unit: string;
  stockQty?: number; // Tồn kho hiện tại (dùng cho xuất kho)
  orderQty?: number; // SL theo PO / yêu cầu
  actualQty: number; // SL thực nhập / thực xuất
  unitPrice: number;
  totalPrice: number;
  binLocation?: string; // Vị trí kho (Kệ A1, Dãy B...)
  note?: string;

  // Raw fields from api/get-inventory-submission:
  LocalId?: number;
  ContractId?: number;
  SystemCode?: string;
  Description?: string;
  Unit?: string;
  UnitPrice?: number;
  Qnty?: number;
  Amount?: number;
  Remarks?: string | null;
  TaxRate?: number;
  TaxAmount?: number;
  SubmissionId?: number;
  ItemDate?: string;
  StageMode?: any;
  CreatedBy?: number | string;
  ApprovalStatus?: number;
  ApprovedOn?: string | null;
  ApprovalStart?: string | null;
  TaskId?: any;
  ApprovalUserId?: any;
  ApprovalAssignmentId?: any;
  StatusCode?: string;
  Editable?: number;
  Orgcode?: string;
  OrgName?: string;
  Orgname?: string;
  WBS?: string;
  BudgetDescription?: string;
  [key: string]: any;
}


export interface StockInReceipt {
  id: string;
  receiptCode: string;
  receiptDate: string;
  receiptType: "PO" | "TRANSFER" | "RETURN" | "OTHER" | string;
  poCode?: string;
  vendorName: string;
  contractCode?: string;
  warehouseId: string | number;
  warehouseName: string;
  invoiceNo?: string;
  deliverer?: string;
  receiver?: string;
  description: string;
  status: "DRAFT" | "PENDING" | "COMPLETED" | "CANCELLED" | string;
  totalQty?: number;
  totalAmount?: number;
  items?: StockItemDetail[];
  createdBy?: string;
  createdDate?: string;

  // Raw fields from API (MAT_InventoryTransaction):
  TransactionId?: number | string;
  SubType?: string;
  DocCode?: string;
  DocDate?: string;
  Description?: string;
  WarehouseId?: number | string;
  WarehouseName?: string;
  VenName?: string;
  venname?: string;
  ReferenceNo?: string;
  ReferenceId?: number | string;
  ContractCode?: string;
  ContractId?: number | string;
  SubconOf?: number | string;
  subconOf?: number | string;
  StatusCode?: string;
  Status?: string | number;
  ApprovalStatus?: string | number;
  ApprovalStatusName?: string;
  CreatedBy?: string | number;
  CreatedDate?: string;
  [key: string]: any;
}

export interface StockOutIssue {
  id: string;
  issueCode: string;
  issueDate: string;
  issueType: "CONSTRUCTION" | "TRANSFER" | "RETURN_VENDOR" | "DISPOSAL";
  projectName: string;
  workPackage?: string;
  contractorName?: string;
  warehouseId: string;
  warehouseName: string;
  requisitionNo?: string;
  MainCode?: string;
  receiver: string;
  issuer: string;
  description: string;
  status: "DRAFT" | "PENDING" | "COMPLETED" | "CANCELLED" | string;
  ApprovalStatus?: string | number;
  ApprovalStatusName?: string;
  totalQty: number;
  totalAmount: number;
  items: StockItemDetail[];
  createdBy: string;
  createdDate: string;
  [key: string]: any;
}

export interface WarehouseOption {
  id: string;
  name: string;
  code: string;
  address: string;
}

export interface InventoryStockItem {
  id: string | number;
  period: string; // Tháng / Kỳ tồn kho (VD: "10/2026")
  itemCode: string;
  itemName: string;
  category: string;
  unit: string;
  warehouseId: string | number;
  warehouseName: string;
  stockQty: number;
  minStockQty: number;
  maxStockQty: number;
  avgPrice: number;
  totalValue: number;
  status?: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "OVER_STOCK";
  lastTransactionDate: string;
}

export interface StockCardTransaction {
  id: string | number;
  date: string;
  docCode: string;
  type: "RECEIPT" | "ISSUE";
  typeLabel: string;
  partnerName: string;
  inQty: number;
  outQty: number;
  balanceQty: number;
  unitPrice: number;
  notes: string;
}

export interface InventoryBalanceItem {
  BalanceId: number;
  WarehouseId: number;
  WarehouseCode?: string;
  WarehouseName: string;
  MaterialId: number;
  ItemCode: string;
  ItemName: string;
  UomCode: string;
  OnHandQty: number;
  ReservedQty: number;
  AvailableQty: number;
  TotalCost: number;
  AvgUnitCost: number;
  LastReceiptDate?: string | null;
  LastIssueDate?: string | null;
  UpdatedDate?: string;
  [key: string]: any;
}

export interface InventoryPeriodReportItem {
  PeriodId: number;
  Period: string;
  WarehouseId: number;
  WarehouseCode?: string;
  WarehouseName: string;
  MaterialId: number;
  ItemCode: string;
  ItemName: string;
  UomCode: string;
  OpeningQty: number;
  OpeningValue: number;
  ReceiptQty: number;
  ReceiptValue: number;
  IssueQty: number;
  IssueValue: number;
  ClosingQty: number;
  ClosingValue: number;
  AverageCost: number;
  Status?: string;
  CreatedDate?: string;
  UpdatedDate?: string;
  [key: string]: any;
}

export interface StockCardTransactionItem {
  RowNum: number;
  DocDate: string;
  DocCode: string;
  TransType: "Receipt" | "Issue" | string;
  SubType?: string;
  Description?: string;
  ReferenceNo?: string;
  ReceiptQty: number;
  ReceiptUnitPrice: number;
  ReceiptAmount: number;
  IssueQty: number;
  IssueUnitPrice: number;
  IssueAmount: number;
  RunningQty: number;
  RunningValue: number;
  [key: string]: any;
}

export interface StockCardReportData {
  WarehouseId: number;
  WarehouseCode?: string;
  WarehouseName: string;
  MaterialId: number;
  ItemCode: string;
  ItemName: string;
  UomCode: string;
  FromDate: string;
  ToDate: string;
  OpeningQty: number;
  OpeningValue: number;
  TotalReceiptQty: number;
  TotalReceiptValue: number;
  TotalIssueQty: number;
  TotalIssueValue: number;
  ClosingQty: number;
  ClosingValue: number;
  Transactions: StockCardTransactionItem[];
  [key: string]: any;
}

export interface MaterialRequisitionItem {
  id: string;
  itemCode: string;
  itemName: string;
  unit: string;
  availableQty: number; // Tồn khả dụng
  requestedQty: number; // SL yêu cầu
  approvedQty?: number; // SL duyệt
  issuedQty?: number;   // SL đã xuất
  unitPrice?: number;
  totalPrice?: number;
  workLocation?: string; // Vị trí thi công
  note?: string;
  orgCode?: string;     // Mã hạng mục / Orgcode
  status?: string;      // Trạng thái từng dòng
  Qnty?: number;
  ApprovedQnty?: number | null;
  [key: string]: any;
}

export interface MaterialRequisition {
  id: string;
  requisitionCode: string; // VD: MR-2026-10/001
  requisitionDate: string;
  expectedDate: string; // Ngày cần có vật tư
  priority: "NORMAL" | "HIGH" | "URGENT";
  projectName: string;
  workPackage?: string;
  contractorName: string;
  requesterName: string;
  requesterPhone?: string;
  warehouseId: string;
  warehouseName: string;
  status: "DRAFT" | "PENDING" | "APPROVED" | "PARTIAL_ISSUED" | "COMPLETED" | "REJECTED" | string;
  ApprovalStatus?: string | number;
  ApprovalStatusName?: string;
  description: string;
  approverName?: string;
  approvedDate?: string;
  rejectReason?: string;
  totalRequestedQty: number;
  totalApprovedQty: number;
  itemCount: number;
  totalEstimatedAmount?: number;
  items: MaterialRequisitionItem[];
  createdBy?: string;
  createdDate?: string;
  contractCode?: string;
  issueType?: string;
  targetName?: string;
  [key: string]: any;
}
