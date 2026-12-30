import dayjs from "dayjs";
import { contractsApi } from "@/app/contracts/api";
import { extractApiList, getStoredSession, API_BASE_URL } from "@/lib/api-client";
import { getFeatureData, postFeatureData } from "@/lib/feature-api";
import { IpcRecord, IpcPendingItemsResponse, PaymentPrepItem } from "./types";

function isUnauthorizedApiError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("response" in error)) return false;
  const response = error.response;
  return Boolean(response && typeof response === "object" && "status" in response && response.status === 401);
}

export const invoicesApi = {
  getContracts: async () => {
    try {
      const session = getStoredSession();
      const params = {
        Language: session?.Language || "en",
        LogIn: session?.LogIn || "",
        SessionId: session?.SessionId || "",
        DisplayMode: "subcontracts",
        Keyword: "",
        ClientId: session?.ClientId || "",
        WSId: (session as any)?.WSId || "",
        PageNum: 1,
        PageSize: 100,
      };

      const res = await contractsApi.getContracts(params, { skipCache: true });
      const list = extractApiList(res);
      if (list && list.length > 0) {
        return list.map((item: any) => ({
          ...item,
          ContractId: item.ContractId,
          ContractCode: item.ContractCode,
          ContractType: item.ContractType || item.Type || "",
          VenName: item.Venname || item.VenName || "",
          Venname: item.Venname || item.VenName || "",
          MainCode: item.MainCode || item.OwnerContractCode || "",
          OwnerContractCode: item.MainCode || item.OwnerContractCode || "",
          Contractdate: item.Contractdate || item.ContractDate || item.StartDate || "",
          ContractDate: item.Contractdate || item.ContractDate || item.StartDate || "",
          Description: item.Description,
          ContractedAmount: item.ContractedAmount,
          StatusCode: item.StatusCode,
          StatusName: item.StatusName,
          CurrentAssignee: item.CurrentAssignee,
          PayTerms: item.PayTerms,
        }));
      }
    } catch (e) {
      console.warn("Lỗi khi tải danh sách hợp đồng:", e);
    }
    return [];
  },

  getIpcListPaged: async (filterParams?: {
    ContractId?: string | number;
    ApprovalStatus?: string;
    FromDate?: string;
    ToDate?: string;
    Keyword?: string;
    PageNum?: number;
    PageSize?: number;
    CreatedBy?: string;
    Language?: string;
  }): Promise<{ items: IpcRecord[]; totalRows: number; pageNum: number; pageSize: number }> => {
    const session = getStoredSession();
    const activeLang =
      filterParams?.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";

    const pageNum = filterParams?.PageNum || 1;
    const pageSize = filterParams?.PageSize || 50;

    const params = {
      WSId: (session as any)?.WSId || "",
      LogIn: session?.LogIn || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      ApprovalStatus: filterParams?.ApprovalStatus || "All",
      ContractId: filterParams?.ContractId && filterParams.ContractId !== "ALL" ? String(filterParams.ContractId) : "",
      FromDate: filterParams?.FromDate || "",
      ToDate: filterParams?.ToDate || "",
      PageNum: pageNum,
      PageSize: pageSize,
      Keyword: filterParams?.Keyword || "",
      CreatedBy: filterParams?.CreatedBy || "All",
      DisplayMode: "po_list_by_web",
    };

    try {
      let res: any = await getFeatureData("api/get-ipc-list", params, { skipCache: true });
      let list = extractApiList(res);

      // Nếu proxy / axios chưa nhận được mảng, thử gọi trực tiếp qua fetch nội bộ
      if (!Array.isArray(list) || list.length === 0) {
        if (typeof window !== "undefined") {
          try {
            const queryStr = `params=${encodeURIComponent(JSON.stringify(params))}`;
            const fetchRes = await fetch(`${API_BASE_URL}/api/get-ipc-list?${queryStr}`);
            if (fetchRes.ok) {
              const json = await fetchRes.json();
              const directList = extractApiList(json);
              if (Array.isArray(directList) && directList.length > 0) {
                res = json;
                list = directList;
              }
            }
          } catch (e) {
            console.warn("Direct fetch error:", e);
          }
        }
      }

      if (Array.isArray(list) && list.length > 0) {
        const mappedList: IpcRecord[] = list.map((item: any) => {
          // Chuẩn hóa trạng thái duyệt (ưu tiên StatusCode / StatusName từ API)
          const rawStatus = item.StatusName || item.ApprovalStatus || "Chưa làm";
          const lowerStatus = String(rawStatus).toLowerCase();
          let statusCode: number | string = item.StatusCode !== undefined && item.StatusCode !== null ? item.StatusCode : 0;
          let statusName = rawStatus;

          if (item.StatusCode !== undefined && item.StatusCode !== null) {
            statusCode = Number(item.StatusCode);
            statusName = item.StatusName || rawStatus;
          } else if (lowerStatus.includes("chờ") || lowerStatus.includes("review") || lowerStatus.includes("in-review")) {
            statusCode = 2;
            statusName = activeLang === "en" ? "In-Review" : "Chờ duyệt";
          } else if (lowerStatus.includes("đã duyệt") || lowerStatus.includes("approved")) {
            statusCode = 1;
            statusName = activeLang === "en" ? "Approved" : "Đã duyệt";
          } else if (lowerStatus.includes("từ chối") || lowerStatus.includes("rejected")) {
            statusCode = -1;
            statusName = activeLang === "en" ? "Rejected" : "Từ chối";
          } else {
            statusCode = 0;
            statusName = activeLang === "en" ? "Draft" : (rawStatus === "Chưa làm" ? "Chưa làm" : "Đang lập");
          }

          // Ngày lập / Ngày thanh toán
          let docDate = "";
          if (item.PaymentDate) {
            docDate = dayjs(item.PaymentDate).isValid()
              ? dayjs(item.PaymentDate).format("YYYY-MM-DD")
              : String(item.PaymentDate).split("T")[0];
          } else if (item.CreatedDate) {
            docDate = dayjs(item.CreatedDate).isValid()
              ? dayjs(item.CreatedDate).format("YYYY-MM-DD")
              : String(item.CreatedDate).split("T")[0];
          }

          const ipcId = item.POCode ? String(item.POCode) : "";
          const vendorName = item.VendorName || item.VenName || item.ContractName || "---";
          const description = item.POName || item.RemarksOnPOApproval || item.Description || "---";

          return {
            IpcId: ipcId,
            PaymentId: item.PaymentId,
            ContractId: item.ContractId,
            ContractCode: item.ContractCode || "---",
            OwnerContractCode: item.OwnerContractCode || item.MainCode || "",
            VendorName: vendorName,
            DocDate: docDate,
            PaymentDate: item.PaymentDate ? String(item.PaymentDate).split("T")[0] : docDate,
            PaymentTerms: item.PaymentTerms || item.PayTerms || "",
            IsEContract: item.IsEContract === true || item.IsVContract === true,
            Description: description,
            ProposedAmount: Number(item.ProposedAmount ?? item.TotalAmount ?? item.Amount ?? item.SubTotal ?? 0),
            ApprovedAmount: item.ApprovedAmount != null ? Number(item.ApprovedAmount) : null,
            Status: statusCode,
            StatusCode: statusCode,
            StatusName: statusName,
            CurrentAssignee: item.CreatedBy || item.CurrentAssignee || "---",
            POCode: item.POCode,
            POName: item.POName,
            PONo: item.PONo || "",
            IsAssigned: item.IsAssigned || "",
            IsVContract: item.IsVContract ?? null,
            VContractStatus: item.VContractStatus || "",
            RemarksOnPOApproval: item.RemarksOnPOApproval || "",
            CreatedBy: item.CreatedBy,
            CreatedDate: item.CreatedDate,
            ContractName: item.ContractName,
            ApprovalStatus: item.ApprovalStatus,
            Type: item.Type,
            raw: item,
          };
        });

        const totalRows = Number(res?.TotalRows ?? res?.NRows ?? mappedList.length);
        return {
          items: mappedList,
          totalRows,
          pageNum,
          pageSize,
        };
      }
    } catch (err) {
      console.warn("Lỗi gọi API get-ipc-list:", (err as { message?: unknown })?.message || err);
    }

    return { items: [], totalRows: 0, pageNum, pageSize };
  },

  getIpcList: async (filterParams?: {
    ContractId?: string | number;
    ApprovalStatus?: string;
    FromDate?: string;
    ToDate?: string;
    Keyword?: string;
    PageNum?: number;
    PageSize?: number;
    CreatedBy?: string;
    Language?: string;
  }): Promise<IpcRecord[]> => {
    const res = await invoicesApi.getIpcListPaged(filterParams);
    return res.items;
  },

  getIpcById: async (ipcId: string): Promise<IpcRecord | null> => {
    const list = await invoicesApi.getIpcList();
    return list.find((it) => it.IpcId === ipcId || String(it.PaymentId) === ipcId) || null;
  },

  getItemsForIpc: async (
    contractId?: number | string | null,
    options?: {
      DisplayMode?: string;
      PaymentId?: number | string;
      WorkGroup?: string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      Language?: string;
    }
  ): Promise<IpcPendingItemsResponse> => {
    const emptyResult: IpcPendingItemsResponse = {
      items: [],
      totalRows: 0,
      pageNum: options?.PageNum || 1,
      pageSize: options?.PageSize || 50,
      totalPages: 0,
    };
    if (!contractId) return emptyResult;

    const targetContractId = Number(contractId) || contractId;
    const session = getStoredSession();
    const activeLang =
      options?.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";

    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      DisplayMode: options?.DisplayMode || "available_for_create",
      ContractId: targetContractId,
      ...(options?.PaymentId ? { PaymentId: Number(options.PaymentId) || options.PaymentId } : {}),
      WorkGroup: options?.WorkGroup || "ALL",
      Keyword: options?.Keyword || "",
      PageNum: options?.PageNum || 1,
      PageSize: options?.PageSize || 50,
      Language: activeLang,
    };

    try {
      const res: any = await getFeatureData("api/get-item-for-ipc", params, { skipCache: true });
      const list = extractApiList(res);

      if (Array.isArray(list)) {
        const items: PaymentPrepItem[] = list.map((item: any, index: number) => {
          const approvedQnty = Number(item.ApprovedQnty ?? 0);
          const invoicedQnty = Number(item.InvoicedQnty ?? 0);
          const remainingQnty =
            item.RemainingQnty !== undefined && item.RemainingQnty !== null
              ? Number(item.RemainingQnty)
              : Math.max(0, Number((approvedQnty - invoicedQnty).toFixed(4)));
          const unitPrice = Number(item.UnitPrice ?? 0);
          const remainingAmount =
            item.RemainingAmount !== undefined && item.RemainingAmount !== null
              ? Number(item.RemainingAmount)
              : Number((remainingQnty * unitPrice).toFixed(2));

          const workType = item.WorkType ? String(item.WorkType).trim() : "construction_work";
          const costType = item.CostType
            ? String(item.CostType).trim()
            : Number(item.Multiplier) < 0
              ? "deduction"
              : "add";
          const multiplier =
            item.Multiplier !== undefined && item.Multiplier !== null
              ? Number(item.Multiplier)
              : costType.toLowerCase() === "deduction"
                ? -1
                : 1;

          const docNo = item.DocNo ? String(item.DocNo).trim() : "";
          const orderCode = item.OrderCode ? String(item.OrderCode).trim() : "";
          const receiptCode = docNo || orderCode || "---";

          let submissionDate = "---";
          if (item.SubmissionDate) {
            submissionDate = dayjs(item.SubmissionDate).isValid()
              ? dayjs(item.SubmissionDate).format("YYYY-MM-DD")
              : String(item.SubmissionDate).split("T")[0];
          }

          const orgCode = item.OrgCode ? String(item.OrgCode).trim() : "";
          const orgName = item.OrgName ? String(item.OrgName).trim() : "";
          const itemCode = item.ItemCode ? String(item.ItemCode).trim() : "";
          const submissionName = item.SubmissionName ? String(item.SubmissionName).trim() : "";
          const unit = item.Unit ? String(item.Unit).trim() : "---";
          const remarks = item.Remarks ? String(item.Remarks).trim() : "";

          const hasKeyParts =
            item.SubmissionId !== null && item.SubmissionId !== undefined ||
            item.TransactionId !== null && item.TransactionId !== undefined ||
            item.MaterialId !== null && item.MaterialId !== undefined;
          const uniqueId = hasKeyParts
            ? `${workType}_${item.SubmissionId ?? ""}_${item.TransactionId ?? ""}_${item.MaterialId ?? ""}`
            : `${workType}_row_${params.PageNum}_${index}`;

          return {
            id: uniqueId,
            ContractId: targetContractId,
            ContractCode: item.ContractCode ? String(item.ContractCode).trim() : "",
            DocNo: docNo,
            OrderCode: orderCode,
            OrgCode: orgCode || "---",
            OrgName: orgName || "---",
            ReceiptDate: submissionDate,
            ReceiptCode: receiptCode,
            MaterialCode: itemCode || "---",
            MaterialName: submissionName || "---",
            Unit: unit || "---",
            ProposedQty: approvedQnty,
            ApprovedQty: invoicedQnty,
            UnitPrice: unitPrice,
            InvoiceQty: remainingQnty,
            Amount: remainingAmount,
            ReceiptStatus: "Đã duyệt",
            ReceiptStatusCode: 1,
            WorkType: workType,
            CostType: costType,
            Multiplier: multiplier,
            WBS: orgCode,
            Code: orgCode,
            SubmissionDate: submissionDate,
            ItemCode: itemCode,
            WorkName: orgName,
            SubmissionName: submissionName,
            SubmissionId: item.SubmissionId ?? null,
            TransactionId: item.TransactionId ?? null,
            MaterialId: item.MaterialId ?? null,
            InvoicedQnty: invoicedQnty,
            RemainingQnty: remainingQnty,
            RemainingAmount: remainingAmount,
            ApprovedQnty: approvedQnty,
            ApprovedUnitPrice: unitPrice,
            ApprovedAmount: remainingAmount,
            Remarks: remarks,
            RemarksOnApproval: remarks,
            ApprovedWorkCat: workType,
            BillQnty: remainingQnty,
          };
        });

        const totalRows = Number(res?.TotalRows ?? res?.NRows ?? items.length);
        const pageNum = Number(res?.PageNum ?? params.PageNum);
        const pageSize = Number(res?.PageSize ?? params.PageSize);
        const totalPages = Number(res?.TotalPages ?? (pageSize > 0 ? Math.ceil(totalRows / pageSize) : 1));

        return {
          items,
          totalRows,
          pageNum,
          pageSize,
          totalPages,
        };
      }
      return emptyResult;
    } catch (e: any) {
      console.warn("Lỗi khi tải danh sách hạng mục lập IPC:", e?.message || e);
      return emptyResult;
    }
  },

  getWorkTypes: async (lang?: string): Promise<Array<{ Id: number | string; Alias: string; Description: string }>> => {
    const session = getStoredSession();
    const activeLang =
      lang ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    try {
      const res: any = await getFeatureData(
        "api/get-work-type",
        {
          UpdateMode: "create_submission",
          DisplayMode: "reviewing",
          Language: activeLang,
          LogIn: session?.LogIn || "",
          SessionId: session?.SessionId || "",
          WSId: (session as any)?.WSId || "",
        },
        { skipCache: true }
      );
      const list = extractApiList<{ Id: number | string; Alias: string; Description: string }>(res);
      return Array.isArray(list) ? list : [];
    } catch (e: any) {
      console.warn("Lỗi gọi API get-work-type:", e?.message || e);
      return [];
    }
  },

  getPendingReceiptItems: async (contractId?: number | string | null): Promise<PaymentPrepItem[]> => {
    const res = await invoicesApi.getItemsForIpc(contractId, { PageNum: 1, PageSize: 50, WorkGroup: "ALL" });
    return res.items;
  },

  createIpc: async (payload: {
    ContractId: number | string;
    POName?: string;
    PaymentDate?: string;
    Remarks?: string;
    PerformedAmount?: number;
    AddedAmount?: number;
    DeductedAmount?: number;
    AdvPaymentDeduction?: number;
    RetentionAmount?: number;
    OtherDeduct?: number;
    TotalAmount?: number;
    IsVContract?: number;
    Language?: string;
    SelectedItems: Array<{
      WorkType: string;
      SubmissionId: number | string;
      TransactionId?: number | string | null;
      MaterialId?: number | string | null;
      InvoicedQnty?: number;
      UnitPrice?: number;
      Amount: number;
      TaxRate?: number;
      TaxAmount?: number;
      Remarks?: string;
    }>;
    [key: string]: any;
  }) => {
    const session = getStoredSession();
    const activeLang =
      payload.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const { ContractId, SelectedItems, ...rest } = payload;
    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      ContractId: Number(ContractId) || ContractId,
      POName: payload.POName || "",
      PaymentDate: payload.PaymentDate || dayjs().format("YYYY-MM-DD"),
      Remarks: payload.Remarks || "",
      PerformedAmount: payload.PerformedAmount ?? 0,
      AddedAmount: payload.AddedAmount ?? 0,
      DeductedAmount: payload.DeductedAmount ?? 0,
      AdvPaymentDeduction: payload.AdvPaymentDeduction ?? 0,
      RetentionAmount: payload.RetentionAmount ?? 0,
      OtherDeduct: payload.OtherDeduct ?? 0,
      TotalAmount: payload.TotalAmount ?? 0,
      IsVContract: payload.IsVContract ?? 0,
      SelectedItems,
      ...rest,
    };

    return await postFeatureData("api/create-ipc-direct", params);
  },

  manageIpcItems: async (payload: {
    PaymentId: number | string;
    UpdateMode: string;
    SelectedItems: Array<{ WorkType: string; SubmissionId: number | string }>;
    Language?: string;
  }) => {
    const session = getStoredSession();
    const activeLang =
      payload.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      PaymentId: Number(payload.PaymentId) || payload.PaymentId,
      UpdateMode: payload.UpdateMode,
      Language: activeLang,
      SelectedItems: payload.SelectedItems,
    };
    return await postFeatureData("api/manage-ipc-items", params, payload.UpdateMode);
  },

  updateIpcInfo: async (payload: {
    PaymentId: number | string;
    POName: string;
    PaymentDate: string;
    Remarks: string;
    IsVContract: number;
    PaymentTerms?: string;
    Language?: string;
  }) => {
    const session = getStoredSession();
    const activeLang =
      payload.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      PaymentId: Number(payload.PaymentId) || payload.PaymentId,
      UpdateMode: "update_ipc",
      POName: payload.POName,
      PaymentDate: payload.PaymentDate,
      Remarks: payload.Remarks,
      IsVContract: payload.IsVContract,
      ...(payload.PaymentTerms ? { PaymentTerms: payload.PaymentTerms } : {}),
    };
    return await postFeatureData("api/manage-ipc-items", params, "update_ipc");
  },

  deleteIpc: async (paymentId: number | string, lang?: string) => {
    const session = getStoredSession();
    const activeLang =
      lang ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      PaymentId: Number(paymentId) || paymentId,
      UpdateMode: "delete_ipc",
    };
    return await postFeatureData("api/manage-ipc-items", params, "delete_ipc");
  },

  addIpcItems: async (payload: {
    PaymentId: number | string;
    SelectedItems: Array<{
      WorkType: string;
      SubmissionId: number | string;
      TransactionId?: number | string | null;
      MaterialId?: number | string | null;
      InvoicedQnty?: number;
      UnitPrice?: number;
      Amount: number;
      Remarks?: string;
    }>;
    Language?: string;
  }) => {
    const session = getStoredSession();
    const activeLang =
      payload.Language ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const params = {
      LogIn: session?.LogIn || "",
      WSId: (session as any)?.WSId || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      PaymentId: Number(payload.PaymentId) || payload.PaymentId,
      UpdateMode: "add_items",
      SelectedItems: payload.SelectedItems,
    };
    return await postFeatureData("api/manage-ipc-items", params, "add_items");
  },

  upsertVatInvoice: async (payload: {
    PaymentId: number | string;
    UseTempoVATInvoiceNum?: string;
    Invoices: Array<{
      Type: string;
      SubmissionId: number | string;
      TaxRate: number;
      InvoiceNo: string;
    }>;
  }) => {
    const session = getStoredSession();
    const params = {
      WSId: (session as any)?.WSId || "",
      LogIn: session?.LogIn || "",
      SessionId: session?.SessionId || "",
      UseTempoVATInvoiceNum: payload.UseTempoVATInvoiceNum || "No",
      PaymentId: Number(payload.PaymentId) || payload.PaymentId,
      UpdateMode: "update_vat_invoice",
      Invoices: payload.Invoices,
    };
    return await postFeatureData("api/upsert-vat-invoice", params, "update_vat_invoice");
  },

  getIpcDetail: async (paymentId: number | string, lang?: string) => {
    const session = getStoredSession();
    const activeLang =
      lang ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "vi";
    const targetPaymentId = !isNaN(Number(paymentId)) ? Number(paymentId) : paymentId;
    const params = {
      WSId: (session as any)?.WSId || "",
      LogIn: session?.LogIn || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      DisplayMode: "print_ipc_detail_round",
      PaymentId: targetPaymentId,
      DisplayTempoNum: "No",
      PageSize: 1000,
    };

    try {
      // 1. Gọi qua getFeatureData (qua API_BASE_URL)
      const res = await getFeatureData("api/get-ipc-detail", params, {
        skipCache: true,
        preserveSessionOnUnauthorized: true,
      });
      if (res && (Array.isArray(res.Data) || Array.isArray(res.data) || Array.isArray(res))) {
        return res;
      }

      // 2. Dự phòng gọi trực tiếp fetch nội bộ nếu axios chưa lấy được
      if (typeof window !== "undefined") {
        try {
          const queryStr = `params=${encodeURIComponent(JSON.stringify(params))}`;
          const fetchRes = await fetch(`${API_BASE_URL}/api/get-ipc-detail?${queryStr}`);
          if (fetchRes.ok) {
            const json = await fetchRes.json();
            if (json && (Array.isArray(json.Data) || Array.isArray(json.data) || Array.isArray(json))) {
              return json;
            }
          }
        } catch (fetchErr) {
          console.warn("Direct fetch get-ipc-detail error:", fetchErr);
        }
      }
      if (res) return res;
    } catch (err) {
      if (isUnauthorizedApiError(err)) throw err;
      console.warn("Lỗi gọi API get-ipc-detail:", err);
    }

    // Không fallback sang dữ liệu mẫu: Trả về kết quả rỗng khi không có dữ liệu từ máy chủ
    return {
      Success: "true",
      Message: "No data",
      TotalRows: 0,
      Data: [],
    };
  },

  getIpcFileList: async (paymentId: string | number, lang?: string) => {
    const session = getStoredSession();
    const activeLang =
      lang ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "en";
    const targetPaymentId = !isNaN(Number(paymentId)) ? Number(paymentId) : paymentId;
    const params = {
      WSId: (session as any)?.WSId || "",
      LogIn: session?.LogIn || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      DisplayMode: "by_ipc",
      PageSize: 1000,
      Keyword: "",
      PaymentId: targetPaymentId,
    };

    try {
      // 1. Gọi qua getFeatureData (qua API_BASE_URL)
      const res = await getFeatureData("api/get-file-list", params, {
        skipCache: true,
        preserveSessionOnUnauthorized: true,
      });
      if (res && (Array.isArray(res.Data) || Array.isArray(res.data) || Array.isArray(res))) {
        return res;
      }

      // 2. Dự phòng gọi trực tiếp fetch nội bộ nếu axios chưa lấy được
      if (typeof window !== "undefined") {
        try {
          const queryStr = `params=${encodeURIComponent(JSON.stringify(params))}`;
          const fetchRes = await fetch(`${API_BASE_URL}/api/get-file-list?${queryStr}`);
          if (fetchRes.ok) {
            const json = await fetchRes.json();
            if (json && (Array.isArray(json.Data) || Array.isArray(json.data) || Array.isArray(json))) {
              return json;
            }
          }
        } catch (fetchErr) {
          console.warn("Direct fetch get-file-list error:", fetchErr);
        }
      }
      if (res) return res;
    } catch (err) {
      if (isUnauthorizedApiError(err)) throw err;
      console.warn("Lỗi gọi API get-file-list:", err);
    }

    // Không fallback sang dữ liệu mẫu: Trả về kết quả rỗng khi không có dữ liệu từ máy chủ
    return {
      Success: "true",
      Message: "No data",
      TotalRows: 0,
      Data: [],
    };
  },

  getIpcVatInvoice: async (paymentId: string | number, lang?: string) => {
    const session = getStoredSession();
    const activeLang =
      lang ||
      (typeof window !== "undefined" ? localStorage.getItem("consims_lang") : null) ||
      session?.Language ||
      "en";
    const targetPaymentId = !isNaN(Number(paymentId)) ? Number(paymentId) : paymentId;
    const params = {
      WSId: (session as any)?.WSId || "",
      LogIn: session?.LogIn || "",
      SessionId: session?.SessionId || "",
      Language: activeLang,
      DisplayMode: "vat_list_from_sheet",
      PaymentId: targetPaymentId,
      PageSize: 1000,
    };

    try {
      // 1. Gọi qua getFeatureData (qua API_BASE_URL)
      const res = await getFeatureData("api/get-vat-invoice", params, {
        skipCache: true,
        preserveSessionOnUnauthorized: true,
      });
      if (res && (Array.isArray(res.Data) || Array.isArray(res.data) || Array.isArray(res))) {
        return res;
      }

      // 2. Dự phòng gọi trực tiếp fetch nội bộ nếu axios chưa lấy được
      if (typeof window !== "undefined") {
        try {
          const queryStr = `params=${encodeURIComponent(JSON.stringify(params))}`;
          const fetchRes = await fetch(`${API_BASE_URL}/api/get-vat-invoice?${queryStr}`);
          if (fetchRes.ok) {
            const json = await fetchRes.json();
            if (json && (Array.isArray(json.Data) || Array.isArray(json.data) || Array.isArray(json))) {
              return json;
            }
          }
        } catch (fetchErr) {
          console.warn("Direct fetch get-vat-invoice error:", fetchErr);
        }
      }
      if (res) return res;
    } catch (err) {
      if (isUnauthorizedApiError(err)) throw err;
      console.warn("Lỗi gọi API get-vat-invoice:", err);
    }

    // Không fallback sang dữ liệu mẫu: Trả về kết quả rỗng khi không có dữ liệu từ máy chủ
    return {
      Success: "true",
      Message: "No data",
      TotalRows: 0,
      Data: [],
    };
  },
};
