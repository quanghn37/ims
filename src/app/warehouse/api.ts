import { getFeatureData, postFeatureData, postFeatureForm } from "@/lib/feature-api";

export const warehouseApi = {
  getInventoryTransactions: <T = any>(
    params: Record<string, any>,
    options?: { skipCache?: boolean; ttlMs?: number; timeoutMs?: number }
  ) => getFeatureData<T>("api/get-inventory-transaction", params, options),

  getInventorySubmissions: <T = any>(params: Record<string, any>) =>
    getFeatureData<T>("api/get-inventory-submission", params),

  getInventorySubmissionStatus: <T = any>(params: Record<string, any>) =>
    getFeatureData<T>("api/get-inventorysubmission-status", params),

  updateSubmissionReview: <T = any>(params: Record<string, any>, mode?: string) =>
    postFeatureData<T>("api/update-submission-review", params, mode),

  getProcessingStatuses: <T = any>(
    params: Record<string, any>,
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>("api/get-processing-status-list", params, {
      ttlMs: 10 * 60 * 1000,
      ...options,
    }),

  upsertInventorySubmission: <T = any>(
    params: {
      WSId?: string;
      TransactionId: number | string;
      WorkType?: string;
      MaterialId: number | string;
      SubmissionName: string;
      Orgcode: string;
      OrgName: string;
      Qnty: number;
      Remarks?: string;
      [key: string]: any;
    },
    mode = "Create_InventorySubmission"
  ) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      {
        WSId: "",
        WorkType: "Inventory_request",
        ...params,
      },
      mode
    ),

  updateInventorySubmission: <T = any>(params: {
    SubmissionId: number | string;
    Qnty: number;
    Remarks?: string;
    Orgcode?: string;
    OrgCode?: string;
    OrgName?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      {
        ...params,
      },
      "Update_InventorySubmission"
    ),

  deleteInventoryRequestSubmission: <T = any>(submissionId: number | string) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      {
        SubmissionId: !isNaN(Number(submissionId)) ? Number(submissionId) : submissionId,
      },
      "Delete_InventorySubmission"
    ),

  upsertInventoryReceiptSubmission: <T = any>(params: Record<string, any>, mode?: string) =>
    postFeatureData<T>("api/upsert-inventory-submission", params, mode),

  updateInventoryReceiptSubmission: <T = any>(params: {
    SubmissionId: number | string;
    Qnty: number;
    UnitPrice: number;
    TaxRate?: number;
    Remarks?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      {
        ...params,
      },
      "Update_InventorySubmission"
    ),

  deleteInventorySubmission: <T = any>(submissionId: number | string) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      { SubmissionId: !isNaN(Number(submissionId)) ? Number(submissionId) : submissionId },
      "Delete_InventorySubmission"
    ),

  deleteInventoryTransaction: <T = any>(transactionId: number | string) =>
    postFeatureData<T>("api/delete-inventory-transaction", {
      TransactionId: !isNaN(Number(transactionId)) ? Number(transactionId) : transactionId,
    }),

  updateInventoryTransactionInfo: <T = any>(params: {
    TransactionId: number | string;
    DocDate?: string;
    Description?: string;
    [key: string]: any;
  }) => postFeatureData<T>("api/update-inventorytransaction-info", params),

  submitInventoryApproval: <T = any>(params: {
    TransactionId: number | string;
    LogIn?: string;
    WSId?: string;
    SessionId?: string;
    Language?: string;
    [key: string]: any;
  }, mode?: string) =>
    postFeatureData<T>("api/submit-inventory-approval", {
      WSId: "",
      ...params,
      TransactionId: !isNaN(Number(params.TransactionId)) ? Number(params.TransactionId) : params.TransactionId,
    }, mode),

  unconfirmInventoryApproval: <T = any>(params: {
    TransactionId: number | string;
    LogIn?: string;
    WSId?: string;
    SessionId?: string;
    Language?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>("api/upsert-unpostinventory-transaction", {
      WSId: "",
      ...params,
      TransactionId: !isNaN(Number(params.TransactionId)) ? Number(params.TransactionId) : params.TransactionId,
    }),

  upsertInventoryRequest: <T = any>(
    params: {
      WSId?: string;
      SubType?: string;
      SubconOf: number | string;
      WarehouseId: number | string;
      ReceiptFrom?: string;
      ClientId?: string | number | null;
      DocDate: string;
      Description: string;
      [key: string]: any;
    },
    mode = "Create_request"
  ) =>
    postFeatureData<T>(
      "api/upsert-inventory-request",
      {
        WSId: "",
        SubType: "Project",
        ReceiptFrom: "",
        ...params,
      },
      mode
    ),

  getInventoryPoReconcile: <T = any>(params: {
    ContractId: number | string;
    TransactionId: number | string;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-inventory-po", {
      UpdateMode: "Reconcile_PurchaseOrder",
      ...params,
    }),

  createInventorySubmissionFromPo: <T = any>(params: {
    TransactionId: number | string;
    ApplyDefinedAssignment?: "Yes" | "No" | string;
    Items: Array<{
      MaterialId: number | string;
      SourceSubmissionId: number | string;
      SubmissionName: string;
      Qnty: number;
      UnitPrice: number;
      TaxRate: number;
      Remarks?: string;
      [key: string]: any;
    }>;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-submission",
      {
        ApplyDefinedAssignment: "Yes",
        ...params,
      },
      "Create_InventorySubmission"
    ),

  getPendingInventoryPo: <T = any>(params: {
    WSId?: string;
    WarehouseId?: number | string | null;
    ContractId?: number | string | null;
    SearchKey?: string;
    PageNum?: number;
    PageSize?: number;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-pendinginventory-po", {
      WSId: "",
      WarehouseId: null,
      ContractId: null,
      SearchKey: "",
      PageNum: 1,
      PageSize: 20,
      ...params,
    }),

  getPendingForRequest: <T = any>(params: {
    WarehouseId?: number | string | null;
    TransactionId?: number | string | null;
    Keyword?: string;
    PageNum?: number;
    PageSize?: number;
    WSId?: string;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-pending-forrequest", {
      WSId: "",
      WarehouseId: null,
      TransactionId: null,
      Keyword: "",
      PageNum: 1,
      PageSize: 50,
      ...params,
    }),

  getApprovedBudgetList: <T = any>(
    params: {
      ContractId: number | string;
      WSId?: string;
      PageNum?: number;
      PageSize?: number;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-approvedbudget-list",
      {
        WSId: "",
        PageNum: 1,
        PageSize: 50,
        ...params,
      },
      { ttlMs: 5 * 60 * 1000, ...options }
    ),

  createInventoryReceiptFromPoItems: <T = any>(params: {
    ContractId: number | string;
    WSId?: string;
    Items: Array<{
      MaterialId: number | string;
      SourceSubmissionId: number | string;
      SubmissionName: string;
      Qnty: number;
      Remarks?: string;
      [key: string]: any;
    }>;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/create-inventory-receipt",
      {
        WSId: "",
        ...params,
      },
      "create_from_selected_po_items"
    ),

  getInventoryBalance: <T = any>(params?: {
    WarehouseId?: number | string | null;
    MaterialId?: number | string | null;
    Keyword?: string;
    OnlyAvailable?: number;
    PageNum?: number;
    PageSize?: number;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-inventory-balance", {
      WSId: "",
      WarehouseId: null,
      MaterialId: null,
      Keyword: "",
      OnlyAvailable: 1,
      PageNum: 1,
      PageSize: 50,
      ...params,
    }),

  getInventoryPeriodReport: <T = any>(params?: {
    Period?: string;
    WarehouseId?: number | string | null;
    MaterialId?: number | string | null;
    Keyword?: string;
    OnlyHasMovement?: number;
    PageNum?: number;
    PageSize?: number;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-inventory-periodreport", {
      WSId: "",
      Period: "2026-10",
      WarehouseId: null,
      MaterialId: null,
      Keyword: "",
      OnlyHasMovement: 1,
      PageNum: 1,
      PageSize: 50,
      ...params,
    }),

  getInventoryPeriodControl: <T = any>(
    params?: {
      WSId?: string;
      WarehouseId?: number | string | null;
      WarehouseIds?: (number | string)[];
      Year?: number | string | null;
      Period?: string | null;
      FromPeriod?: string | null;
      ToPeriod?: string | null;
      Status?: "All" | "Open" | "Closed" | string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-period-control",
      {
        WSId: "",
        Status: "All",
        Keyword: "",
        PageNum: 1,
        PageSize: 50,
        ...params,
      },
      options
    ),

  upsertInventoryPeriod: <T = any>(
    params: {
      WSId?: string;
      Period: string;
      WarehouseIds: (number | string)[];
      Remarks?: string;
      [key: string]: any;
    },
    mode: "CLOSE" | "REOPEN"
  ) =>
    postFeatureData<T>(
      "api/upser-inventory-period",
      {
        WSId: "",
        Remarks: "",
        ...params,
        WarehouseIds: (params.WarehouseIds || []).map((id) =>
          !isNaN(Number(id)) ? Number(id) : id
        ),
      },
      mode
    ),

  getInventoryStocktake: <T = any>(
    params?: {
      DisplayMode?: string;
      WarehouseId?: number | string | null;
      WarehouseIds?: (number | string)[] | null;
      Status?: number | string | null;
      PostingStatus?: number | string | null;
      FromDate?: string | null;
      ToDate?: string | null;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-stocktake",
      {
        DisplayMode: "stocktake_list",
        WarehouseId: null,
        WarehouseIds: null,
        Status: null,
        PostingStatus: null,
        FromDate: null,
        ToDate: null,
        Keyword: "",
        PageNum: 1,
        PageSize: 50,
        WSId: "",
        ...params,
      },
      options
    ),

  createInventoryStocktake: <T = any>(params: {
    WarehouseId: number | string;
    StocktakeDate: string;
    Description: string;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        ...params,
        WarehouseId: !isNaN(Number(params.WarehouseId))
          ? Number(params.WarehouseId)
          : params.WarehouseId,
      },
      "create"
    ),

  updateInventoryStocktakeHeader: <T = any>(params: {
    StocktakeId: number | string;
    StocktakeDate: string;
    Description: string;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      "update_header"
    ),

  getStocktakeAvailableItems: <T = any>(
    params: {
      StocktakeId: number | string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-stocktake",
      {
        DisplayMode: "available_items",
        Keyword: "",
        PageNum: 1,
        PageSize: 50,
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      options
    ),

  addStocktakeItems: <T = any>(params: {
    StocktakeId: number | string;
    Items: Array<{ MaterialId: number | string; Qnty?: number }>;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
        Items: (params.Items || []).map((it) => ({
          MaterialId: !isNaN(Number(it.MaterialId)) ? Number(it.MaterialId) : it.MaterialId,
          ...(it.Qnty !== undefined && it.Qnty !== null ? { Qnty: Number(it.Qnty) } : {}),
        })),
      },
      "ADD_ITEM"
    ),

  getStocktakeDetail: <T = any>(
    params: {
      StocktakeId: number | string;
      FilterDiff?: string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-stocktake",
      {
        DisplayMode: "stocktake_detail",
        FilterDiff: "ALL",
        Keyword: "",
        PageNum: 1,
        PageSize: 50,
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      options
    ),

  getStocktakeAdjustmentDocs: <T = any>(
    params: {
      StocktakeId: number | string;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-stocktake",
      {
        DisplayMode: "adjustment_docs",
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      options
    ),

  saveStocktakeCounts: <T = any>(params: {
    StocktakeId: number | string;
    Items: Array<{
      SubmissionId: number | string;
      Qnty: number;
      Remarks?: string;
    }>;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
        Items: (params.Items || []).map((it) => ({
          SubmissionId: !isNaN(Number(it.SubmissionId))
            ? Number(it.SubmissionId)
            : it.SubmissionId,
          Qnty: Number(it.Qnty),
          Remarks: it.Remarks ?? "",
        })),
      },
      "SAVE_COUNTS"
    ),

  deleteStocktakeItem: <T = any>(params: {
    StocktakeId: number | string;
    SubmissionId: number | string;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
        SubmissionId: !isNaN(Number(params.SubmissionId))
          ? Number(params.SubmissionId)
          : params.SubmissionId,
      },
      "DELETE_ITEM"
    ),

  refreshStocktakeSnapshot: <T = any>(params: {
    StocktakeId: number | string;
    IncludeNewItems?: number;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>(
      "api/upsert-inventory-stocktake",
      {
        WSId: "",
        IncludeNewItems: 1,
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      "REFRESH_SNAPSHOT"
    ),

  submitStocktakeApproval: <T = any>(
    params: {
      StocktakeId: number | string;
      WSId?: string;
      [key: string]: any;
    },
    mode: "submit" | "cancel_approval" = "submit"
  ) =>
    postFeatureData<T>(
      "api/submit-stocktake-approval",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      mode
    ),

  getStocktakeApprovalStatus: <T = any>(
    params: {
      StocktakeId: number | string;
      PageNum?: number;
      PageSize?: number;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-inventory-stocktake",
      {
        DisplayMode: "approval_status",
        PageNum: 1,
        PageSize: 50,
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      options
    ),

  processStocktakeAdjustment: <T = any>(
    params: {
      StocktakeId: number | string;
      WSId?: string;
      [key: string]: any;
    },
    mode: "create" | "reverse"
  ) =>
    postFeatureData<T>(
      "api/process-stocktake-adjustment",
      {
        WSId: "",
        ...params,
        StocktakeId: !isNaN(Number(params.StocktakeId))
          ? Number(params.StocktakeId)
          : params.StocktakeId,
      },
      mode
    ),

  uploadImportData: <T = any>(formData: FormData) =>
    postFeatureForm<T>("api/import-data", formData),

  importStocktakePreview: <T = any>(params: {
    CacheId: string;
    StocktakeId: number | string;
    Mode?: string;
    Rows?: Array<{
      LocalId: number;
      ItemCode?: string;
      Qnty?: number | null;
      Remarks?: string;
      IsDeleted?: boolean;
    }>;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>("api/stocktake/import-preview", {
      Mode: "VALIDATE",
      WSId: "",
      Rows: [],
      ...params,
      StocktakeId: !isNaN(Number(params.StocktakeId))
        ? Number(params.StocktakeId)
        : params.StocktakeId,
    }),

  importStocktakeExecute: <T = any>(params: {
    CacheId: string;
    StocktakeId: number | string;
    Mode?: string;
    Rows?: Array<{
      LocalId: number;
      ItemCode?: string;
      Qnty?: number | null;
      Remarks?: string;
      IsDeleted?: boolean;
    }>;
    WSId?: string;
    [key: string]: any;
  }) =>
    postFeatureData<T>("api/stocktake/import-execute", {
      Mode: "EXECUTE",
      WSId: "",
      ...params,
      StocktakeId: !isNaN(Number(params.StocktakeId))
        ? Number(params.StocktakeId)
        : params.StocktakeId,
    }),

  getInventoryStockCardReport: <T = any>(params: {
    WarehouseId: number | string;
    MaterialId: number | string;
    FromDate?: string;
    ToDate?: string;
    PageNum?: number;
    PageSize?: number;
    [key: string]: any;
  }) =>
    getFeatureData<T>("api/get-inventory-stockcardreport", {
      WSId: "",
      FromDate: "2026-10-01",
      ToDate: "2026-10-31",
      PageNum: 1,
      PageSize: 50,
      ...params,
    }),

  getMainContracts: <T = any>(
    params?: {
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-contract-list",
      {
        DisplayMode: "brief_contracts_by_user",
        QueryByAgent: "no",
        Keyword: "",
        ContractType: "main_contract",
        ContractFormat: "",
        PageNum: 1,
        PageSize: 20,
        ...params,
      },
      { ttlMs: 5 * 60 * 1000, ...options }
    ),

  getClients: <T = any>(
    params?: {
      Keyword?: string;
      Page?: number;
      PageSize?: number;
      InMain?: any;
      DisplayMode?: string;
      ContractId?: string | number;
      WSId?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-client-list",
      {
        Keyword: "",
        Page: 1,
        PageSize: 50,
        InMain: null,
        DisplayMode: "full_list",
        ContractId: "",
        WSId: "",
        ...params,
      },
      { ttlMs: 5 * 60 * 1000, ...options }
    ),

  getWarehouseList: <T = any>(
    params?: {
      WSId?: string;
      PageNum?: number;
      PageSize?: number;
      Keyword?: string;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-warehouse-list",
      {
        WSId: "",
        PageNum: 1,
        PageSize: 100,
        Keyword: "",
        ...params,
      },
      { ttlMs: 10 * 60 * 1000, ...options }
    ),

  getItems: <T = any>(
    params?: {
      WSId?: string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
      [key: string]: any;
    },
    options?: { skipCache?: boolean; ttlMs?: number }
  ) =>
    getFeatureData<T>(
      "api/get-item",
      {
        WSId: "",
        Keyword: "",
        PageNum: 1,
        PageSize: 50,
        ...params,
      },
      options
    ),
};


