import { getFeatureData, postFeatureData } from "@/lib/feature-api";

export interface VcontractHistoryItem {
  LocalId: string;
  ContractId: string;
  WorkType: string;
  RequestCode: string;
  Status: number;
  ContractStatus: string;
  DownloadStatus: number;
  Count: number;
  UrlDownloadFile: string | null;
  LastSyncAt: string | null;
  LastError: string | null;
  CreateDate: string | null;
  ModifinedDate: string | null;
}

export interface VcontractApiLogItem {
  id: number;
  endpoint: string;
  method: string;
  requestCode: string;
  statusCode: number;
  success: boolean;
  durationMs: number;
  errorMessage: string | null;
  createdAt: string | null;
  RequestPayload: string | null;
  ResponsePayload: string | null;
}

export interface VcontractHistoryResponse<T> {
  Success?: string | boolean;
  success?: boolean;
  ok?: boolean;
  type?: string;
  page?: number;
  PageNum?: number;
  pageSize?: number;
  PageSize?: number;
  total?: number;
  TotalRows?: number;
  data?: T[];
  Data?: T[];
  Message?: string;
  message?: string;
}

export const vcontractHistoryApi = {
  getContracts: (params?: {
    WorkType?: string;
    ContractStatus?: string;
    Page?: number;
    PageSize?: number;
  }) =>
    getFeatureData<VcontractHistoryResponse<VcontractHistoryItem>>(
      "api/vcontract/history",
      {
        WorkType: params?.WorkType ?? "sub_contract",
        ContractStatus: params?.ContractStatus ?? "",
        Page: params?.Page ?? 1,
        PageSize: params?.PageSize ?? 20,
      },
      { skipCache: true }
    ),

  getApiLogs: (params: {
    RequestCode: string;
    Page?: number;
    PageSize?: number;
  }) =>
    getFeatureData<VcontractHistoryResponse<VcontractApiLogItem>>(
      "api/vcontract/history",
      {
        Type: "api_logs",
        RequestCode: params.RequestCode,
        ...(params.Page ? { Page: params.Page } : {}),
        ...(params.PageSize ? { PageSize: params.PageSize } : {}),
      },
      { skipCache: true }
    ),

  cancelContract: (params: {
    RequestCode: string;
    Reason: string;
  }) =>
    postFeatureData<{
      Success?: string | boolean;
      success?: boolean;
      ok?: boolean;
      requestCode?: string;
      message?: string;
      Message?: string;
      data?: any;
      Data?: any;
    }>("api/vcontract/cancel-contract", {
      RequestCode: params.RequestCode,
      Reason: params.Reason,
    }),

  postContract: (params: { RequestCode: string }) =>
    postFeatureData<{
      Success?: string | boolean;
      success?: boolean;
      ok?: boolean;
      step?: string;
      requestCode?: string;
      message?: string;
      Message?: string;
      data?: any;
      Data?: any;
    }>("api/vcontract/post-contract", {
      RequestCode: params.RequestCode,
    }),

  syncContract: (params: { RequestCode: string }) =>
    postFeatureData<{
      Success?: string | boolean;
      success?: boolean;
      ok?: boolean;
      requestCode?: string;
      message?: string;
      Message?: string;
      data?: any;
      Data?: any;
    }>("api/vcontract/sync-contract", {
      RequestCode: params.RequestCode,
    }),

  resubmitContract: (params: {
    RequestCode: string;
    Reason: string;
  }) =>
    postFeatureData<{
      Success?: string | boolean;
      success?: boolean;
      ok?: boolean;
      step?: string;
      requestCode?: string;
      previousRequestCode?: string;
      newRequestCode?: string;
      message?: string;
      Message?: string;
      data?: any;
      Data?: any;
    }>("api/vcontract/resubmit-contract", {
      RequestCode: params.RequestCode,
      Reason: params.Reason,
    }),
};
