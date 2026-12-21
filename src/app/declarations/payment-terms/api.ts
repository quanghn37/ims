import { getFeatureData, postFeatureData } from "@/lib/feature-api";

export interface GetPayTermsParams {
  WSId?: string;
  Keyword?: string;
  Id?: number | null;
  PageIndex?: number;
  PageSize?: number;
}

export const paymentTermsApi = {
  getList: <T = any>(params?: GetPayTermsParams) =>
    getFeatureData<T>(
      "api/get-pay-terms",
      {
        WSId: "",
        Keyword: "",
        Id: null,
        PageIndex: 1,
        PageSize: 50,
        ...params,
      },
      { skipCache: true }
    ),

  create: <T = any>(payload: { PteCode: string; PteName: string; WSId?: string }) =>
    postFeatureData<T>(
      "api/upsert-pay-tems",
      {
        WSId: payload.WSId ?? "",
        PteCode: payload.PteCode,
        PteName: payload.PteName,
      },
      "create"
    ),

  update: <T = any>(payload: { Id: number; PteCode: string; PteName: string; WSId?: string }) =>
    postFeatureData<T>(
      "api/upsert-pay-tems",
      {
        WSId: payload.WSId ?? "",
        Id: payload.Id,
        PteCode: payload.PteCode,
        PteName: payload.PteName,
      },
      "update"
    ),

  delete: <T = any>(id: number) =>
    postFeatureData<T>(
      "api/upsert-pay-tems",
      {
        WSId: "",
        Id: id,
      },
      "delete"
    ),
};
