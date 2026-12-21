import { getFeatureData, postFeatureData } from "@/lib/feature-api";
import {
  BaseApiParams,
  GetClientListParams,
  GetContractListParams,
  GetSubmissionsParams,
  UpdateContractInfoParams,
  UpsertMatequipSubmissionParams,
  UpdateSubmissionReviewParams,
} from "@/types/api";

export const contractsApi = {
  getClients: <T = any>(params: GetClientListParams) => getFeatureData<T>("api/get-client-list", params),
  getContracts: <T = any>(params: GetContractListParams, options?: { skipCache?: boolean; ttlMs?: number; timeoutMs?: number }) =>
    getFeatureData<T>("api/get-contract-list", params, options),
  getQuotations: <T = any>(params: GetContractListParams) => getFeatureData<T>("api/get-quotation-list", params),
  getSubmissions: <T = any>(params: GetSubmissionsParams) => getFeatureData<T>("api/get-quotationsubmission", params),
  getMatequipSubmissions: <T = any>(params: BaseApiParams) => getFeatureData<T>("api/get-matequipsubmission", params),
  updateContractInfo: <T = any>(params: UpdateContractInfoParams, mode?: string) => postFeatureData<T>("api/update-contract-info", params, mode),
  updateQuotationInfo: <T = any>(params: UpdateContractInfoParams, mode?: string) => postFeatureData<T>("api/update-quotation-info", params, mode),
  upsertMatequipSubmission: <T = any>(params: UpsertMatequipSubmissionParams | any, mode = "Create_MatequipSubmission") =>
    postFeatureData<T>("api/upsert-matequipsubmission", params, mode),
  deleteMatequipSubmission: <T = any>(submissionId: number | string) =>
    postFeatureData<T>(
      "api/upsert-matequipsubmission",
      {
        SubmissionId: !isNaN(Number(submissionId)) ? Number(submissionId) : submissionId,
        WSId: "",
      },
      "Delete_MatequipSubmission"
    ),
  submitContractApproval: <T = any>(contractId: number | string, params?: Record<string, any>, mode?: string) =>
    postFeatureData<T>("api/submit-contract-approval", {
      ContractId: !isNaN(Number(contractId)) ? Number(contractId) : contractId,
      WorkType: "mat_equip",
      WSId: "",
      ...params,
    }, mode),
  getContractStatus: <T = any>(params: { ContractId: number | string; WorkType?: string; WSId?: string }) => {
    const workType = params.WorkType || "mat_equip";
    const contractId = !isNaN(Number(params.ContractId)) ? Number(params.ContractId) : params.ContractId;
    return getFeatureData<T>(
      "api/get-contract-status",
      {
        WSId: params.WSId ?? "",
        ContractId: contractId,
        WorkType: workType,
      },
      { skipCache: true }
    );
  },
  getProcessingStatuses: <T = any>(params: BaseApiParams) =>
    getFeatureData<T>("api/get-processing-status-list", params),
  updateSubmissionReview: <T = any>(params: UpdateSubmissionReviewParams | any, mode = "update_detail_all_work_type") =>
    postFeatureData<T>("api/update-submission-review", params, mode),
  getContractualTypes: <T = any>(params?: BaseApiParams & { Type?: string }) =>
    getFeatureData<T>(
      "api/get-contractual-type",
      {
        WSId: "",
        Type: "payment_adjustment",
        ...params,
      },
      { skipCache: true }
    ),
  getTypicalUnits: <T = any>(params?: BaseApiParams & { Type?: string }) =>
    getFeatureData<T>(
      "api/get-typical-unit",
      {
        WSId: "",
        Type: "payment_adjustment",
        ...params,
      },
      { skipCache: true }
    ),
  getApprovedBudgetList: <T = any>(params?: BaseApiParams) =>
    getFeatureData<T>(
      "api/get-approvedbudget-list",
      {
        WSId: "",
        PageNum: 1,
        PageSize: 1000,
        ...params,
      },
      { skipCache: true }
    ),
  getDeductionList: <T = any>(params: BaseApiParams & { ContractId: number | string; DisplayMode?: string }) =>
    getFeatureData<T>(
      "api/get-deduction-list",
      {
        WSId: "",
        DisplayMode: "deduction_by_contract",
        ...params,
        ContractId: !isNaN(Number(params.ContractId)) ? Number(params.ContractId) : params.ContractId,
      },
      { skipCache: true }
    ),
  upsertDeduction: <T = any>(
    params: {
      ContractId: number | string;
      AssignmentType?: string;
      Deductions: Array<{
        Code?: string;
        SubmissionId?: number | string;
        OrgCode: string;
        OrgName: string;
        DeductionDate: string;
        Description: string;
        WorkCat: string;
        Unit: string;
        UnitPrice: number;
        Qnty: number;
        TaxRate?: number;
        Remarks?: string;
        ProceedIt: "Yes" | "No";
      }>;
      [key: string]: any;
    },
    mode = "update_deduction"
  ) =>
    postFeatureData<T>(
      "api/upsert-deduction",
      {
        AssignmentType: "typical",
        ...params,
        ContractId: !isNaN(Number(params.ContractId)) ? Number(params.ContractId) : params.ContractId,
      },
      mode
    ),
  deleteDeduction: <T = any>(submissionId: number | string) =>
    postFeatureData<T>(
      "api/upsert-deduction",
      {
        WSId: "",
        Deductions: [
          {
            SubmissionId: !isNaN(Number(submissionId)) ? Number(submissionId) : submissionId,
          },
        ],
      },
      "delete_deduction"
    ),
  getSubmissionStatus: <T = any>(params: {
    SubmissionId: number | string;
    DisplayMode?: string;
    ApprovalStatus?: string;
    WorkType?: string;
    Type?: string;
    [key: string]: any;
  }) =>
    getFeatureData<T>(
      "api/get-submission-status",
      {
        WSId: "",
        DisplayMode: "get_submission_status_all",
        ApprovalStatus: "All",
        WorkType: "deduction",
        Type: "assigned",
        ...params,
        SubmissionId: !isNaN(Number(params.SubmissionId))
          ? Number(params.SubmissionId)
          : params.SubmissionId,
      },
      { skipCache: true }
    ),
  getVcontractContractLogs: <T = any>(requestCode: string) =>
    getFeatureData<T>(
      "api/vcontract/contract-logs",
      {
        RequestCode: requestCode,
      },
      { skipCache: true }
    ),
  syncVcontractContract: <T = any>(requestCode: string) =>
    postFeatureData<T>("api/vcontract/sync-contract", {
      RequestCode: requestCode,
    }),
};
