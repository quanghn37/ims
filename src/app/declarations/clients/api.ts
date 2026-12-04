import { getFeatureData } from "@/lib/feature-api";
import { GetClientListParams } from "@/types/api";

export const clientsDeclarationApi = {
  getClientList: <T = any>(params?: Partial<GetClientListParams>) =>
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
      { skipCache: true }
    ),
  getClientContacts: <T = any>(params: { ClientId: number | string; [key: string]: any }) =>
    getFeatureData<T>(
      "api/get-client-contacts",
      {
        WSId: "",
        ...params,
        ClientId: !isNaN(Number(params.ClientId)) ? Number(params.ClientId) : params.ClientId,
      },
      { skipCache: true }
    ),
};
