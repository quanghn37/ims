"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  Modal,
  Button,
  Input,
  Table,
  Space,
  Typography,
  Popconfirm,
  Spin,
  Tooltip,
  App,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  IconCoins,
  IconPlus,
  IconSearch,
  IconPaperclip,
  IconRefresh,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import ErpAttachmentsModal, {
  AttachmentFile,
  AttachmentFolderKey,
} from "@/components/common/ErpAttachmentsModal";
import { extractApiList } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { useAuth } from "@/lib/auth-context";
import { contractsApi } from "../api";
import ContractCostFormModal, {
  ContractCostItem,
  ContractualWorkType,
  OrgBudgetItem,
  TypicalUnitItem,
} from "./ContractCostFormModal";
import ContractCostWorkflowDrawer, {
  CostWorkflowMeta,
} from "./ContractCostWorkflowDrawer";

const { Text } = Typography;

interface ContractCostModalProps {
  open: boolean;
  onCancel: () => void;
  contract?: any | null;
  mainContractId?: number | string | null;
  costItems: ContractCostItem[];
  onChangeCostItems: React.Dispatch<React.SetStateAction<ContractCostItem[]>>;
}

export default function ContractCostModal({
  open,
  onCancel,
  contract,
  mainContractId,
  costItems,
  onChangeCostItems,
}: ContractCostModalProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const { user } = useAuth();
  const { message } = App.useApp();

  // Dữ liệu danh mục lấy từ API thật
  const [workTypes, setWorkTypes] = useState<ContractualWorkType[]>([]);
  const [loadingWorkTypes, setLoadingWorkTypes] = useState(false);

  const [units, setUnits] = useState<TypicalUnitItem[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);

  const [orgOptions, setOrgOptions] = useState<OrgBudgetItem[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);

  const [loadingDeductions, setLoadingDeductions] = useState(false);
  const [savingDeduction, setSavingDeduction] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // State điều hướng & bộ lọc trong popup 2 cột
  const [selectedWorkTypeId, setSelectedWorkTypeId] = useState<number | null>(null);
  const [wtSearch, setWtSearch] = useState("");
  const [wtTypeFilter, setWtTypeFilter] = useState<"all" | "add" | "deduction">("all");
  const [recordSearch, setRecordSearch] = useState("");

  // State Form Tạo mới / Cập nhật chi phí
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContractCostItem | null>(null);

  // State xem/quản lý tệp đính kèm trực tiếp cho 1 dòng chi phí
  const [attachingRowId, setAttachingRowId] = useState<string | null>(null);

  // State xem quy trình phê duyệt khi click ô Trạng thái (chỉ xem)
  const [isWorkflowOpen, setIsWorkflowOpen] = useState(false);
  const [workflowItem, setWorkflowItem] = useState<ContractCostItem | null>(null);
  const [workflowMeta, setWorkflowMeta] = useState<CostWorkflowMeta | null>(null);
  const [workflowData, setWorkflowData] = useState<any[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);

  // ContractId của chính hợp đồng hiện tại (dùng cho api/get-deduction-list)
  const currentContractId = useMemo(() => {
    const candidates = [
      contract?.ContractId,
      contract?.ContractID,
      contract?.Id,
      contract?.id,
    ];
    for (const c of candidates) {
      if (c !== undefined && c !== null && c !== "") {
        const n = Number(c);
        if (!isNaN(n) && n > 0) return n;
      }
    }
    return undefined;
  }, [contract]);

  // Xác định ContractId ngân sách hợp lệ (ưu tiên MainContractId/SubconOf giống màn hình tạo chi tiết đơn hàng)
  const budgetContractId = useMemo(() => {
    const candidates = [
      mainContractId,
      contract?.SubconOf,
      contract?.subconof,
      contract?.SubConOf,
      contract?.MainContractId,
      contract?.MaincontractId,
      contract?.ParentContractId,
      contract?.ParentId,
      currentContractId,
    ];
    for (const c of candidates) {
      if (c !== undefined && c !== null && c !== "") {
        const n = Number(c);
        if (!isNaN(n) && n > 0) return n;
      }
    }
    return undefined;
  }, [mainContractId, contract, currentContractId]);

  const fetchMetadata = useCallback(async () => {
    setLoadingWorkTypes(true);
    setLoadingUnits(true);
    setLoadingOrgs(true);
    setLoadingDeductions(true);

    try {
      const [wtRes, unitRes, orgRes, dedRes] = await Promise.all([
        contractsApi
          .getContractualTypes({ Type: "payment_adjustment" })
          .catch((err) => {
            console.warn("Lỗi tải danh sách Work type:", err?.message || err);
            return null;
          }),
        contractsApi
          .getTypicalUnits({ Type: "payment_adjustment" })
          .catch((err) => {
            console.warn("Lỗi tải danh sách Đơn vị tính:", err?.message || err);
            return null;
          }),
        budgetContractId
          ? contractsApi
              .getApprovedBudgetList({
                ContractId: budgetContractId,
                WSId: "",
                PageNum: 1,
                PageSize: 1000,
              })
              .catch((err) => {
                console.warn("Lỗi tải danh sách OrgCode:", err?.message || err);
                return null;
              })
          : Promise.resolve(null),
        currentContractId
          ? contractsApi
              .getDeductionList({
                ContractId: currentContractId,
                DisplayMode: "deduction_by_contract",
              })
              .catch((err) => {
                console.warn("Lỗi tải danh sách chi phí điều chỉnh hợp đồng:", err?.message || err);
                return null;
              })
          : Promise.resolve(null),
      ]);

      let mappedWts: ContractualWorkType[] = [];
      if (wtRes) {
        const rawWts = extractApiList<any>(wtRes);
        mappedWts = rawWts
          .filter((w) => w && w.TypeId !== undefined && w.TypeId !== null)
          .map((w) => ({
            TypeId: Number(w.TypeId),
            Alias: String(w.Alias || "").trim(),
            Description: String(w.Description || w.Alias || "").trim(),
            Type: String(w.Type || "add").trim().toLowerCase() === "deduction" ? "deduction" : "add",
          }));
        setWorkTypes(mappedWts);
      }

      if (unitRes) {
        const rawUnits = extractApiList<any>(unitRes);
        const mappedUnits: TypicalUnitItem[] = rawUnits
          .filter((u) => u && u.Id !== undefined && u.Id !== null)
          .map((u) => ({
            Id: Number(u.Id),
            Unit: String(u.Unit ?? "-").trim() || "-",
          }));
        setUnits(mappedUnits);
      }

      if (orgRes) {
        const rawOrgs = extractApiList<any>(orgRes);
        const seen = new Set<string>();
        const mappedOrgs: OrgBudgetItem[] = [];
        rawOrgs.forEach((o) => {
          const code = String(o?.OrgCode || o?.Orgcode || o?.WBS || "").trim();
          const name = String(o?.Description || o?.OrgName || o?.Orgname || o?.BudgetDescription || "").trim();
          if (code && !seen.has(code)) {
            seen.add(code);
            mappedOrgs.push({ OrgCode: code, OrgName: name });
          }
        });
        setOrgOptions(mappedOrgs);
      } else if (!budgetContractId) {
        setOrgOptions([]);
      }

      let mappedDeductions: ContractCostItem[] = [];
      if (dedRes) {
        const rawDeds = extractApiList<any>(dedRes);
        mappedDeductions = rawDeds.map((d: any, idx: number) => {
          const matchedWt =
            mappedWts.find((w) => w.TypeId === Number(d.SubmissionTypeId)) ||
            mappedWts.find(
              (w) =>
                d.WorkCat &&
                w.Alias.toLowerCase() === String(d.WorkCat).trim().toLowerCase()
            );

          const resolvedWtId =
            d.SubmissionTypeId !== undefined && d.SubmissionTypeId !== null
              ? Number(d.SubmissionTypeId)
              : matchedWt?.TypeId ?? 0;

          const isDed =
            String(d.CostType || d.WorkType || matchedWt?.Type || "")
              .trim()
              .toLowerCase() === "deduction" || Number(d.Multiplier) < 0;

          const qty = Number(d.Qnty ?? 0);
          const unitPrice = Number(d.UnitPrice ?? 0);
          const amount =
            d.Amount !== undefined && d.Amount !== null
              ? Number(d.Amount)
              : qty * unitPrice;

          // Giữ nguyên giá trị TaxRate trả ra từ API get-deduction-list
          const rawTaxRate =
            d.TaxRate !== undefined && d.TaxRate !== null && String(d.TaxRate).trim() !== ""
              ? d.TaxRate
              : null;
          const numericTax =
            rawTaxRate !== null ? Number(String(rawTaxRate).replace("%", "").trim()) : 0;
          const safeTaxNum = isNaN(numericTax) ? 0 : numericTax;
          const taxAmount =
            d.TaxAmount !== undefined && d.TaxAmount !== null
              ? Number(d.TaxAmount)
              : safeTaxNum === 0
              ? 0
              : safeTaxNum > 0 && safeTaxNum <= 1
              ? Math.round(amount * safeTaxNum)
              : Math.round((amount * safeTaxNum) / 100);

          const statusText =
            typeof d.StatusCode === "string" && d.StatusCode.trim() !== ""
              ? d.StatusCode.trim()
              : typeof d.StatusName === "string" && d.StatusName.trim() !== ""
              ? d.StatusName.trim()
              : "";

          return {
            id: String(d.DeductionId ?? d.SubmissionId ?? `ded_${idx}`),
            deductionId: d.DeductionId !== undefined ? Number(d.DeductionId) : undefined,
            submissionId: d.SubmissionId !== undefined ? Number(d.SubmissionId) : undefined,
            contractId: d.ContractId !== undefined ? Number(d.ContractId) : currentContractId,
            date:
              d.DeductionDate && dayjs(d.DeductionDate).isValid()
                ? dayjs(d.DeductionDate).format("YYYY-MM-DD")
                : "",
            workTypeId: resolvedWtId,
            workTypeAlias: String(d.WorkCat || matchedWt?.Alias || "").trim(),
            workTypeName: matchedWt?.Description || String(d.WorkCat || "").trim(),
            adjustmentType: isDed ? "deduction" : "add",
            multiplier:
              d.Multiplier !== undefined && d.Multiplier !== null
                ? Number(d.Multiplier)
                : isDed
                ? -1
                : 1,
            orgCode: String(d.OrgCode || "").trim(),
            orgName: String(d.OrgName || "").trim(),
            description: String(d.Description || "").trim(),
            unit: String(d.Unit || "-").trim() || "-",
            qty,
            unitPrice,
            amount,
            taxRate: rawTaxRate,
            taxAmount,
            totalAmountWithVat: amount + taxAmount,
            notes: String(d.Remarks || "").trim(),
            submitApproval:
              d.ProceedIt !== undefined && d.ProceedIt !== null
                ? d.ProceedIt === true || String(d.ProceedIt).trim().toLowerCase() === "yes"
                : d.Proceed !== undefined && d.Proceed !== null
                ? d.Proceed === true || String(d.Proceed).trim().toLowerCase() === "yes"
                : String(d.IsAssigned || "").trim().toLowerCase() === "yes",
            statusCode: d.StatusCode ?? d.ApprovalStatus ?? 0,
            statusName: statusText,
            approvalStatus:
              d.ApprovalStatus !== undefined && d.ApprovalStatus !== null
                ? Number(d.ApprovalStatus)
                : undefined,
            nDocs: Number(d.NDocs ?? 0),
            isDisabled: Boolean(d.IsDisabled),
            attachments: [],
          };
        });
        onChangeCostItems(mappedDeductions);
      } else if (!currentContractId) {
        onChangeCostItems([]);
      }

      if (mappedWts.length > 0) {
        setSelectedWorkTypeId((prev) => {
          if (prev !== null && mappedWts.some((w) => w.TypeId === prev)) {
            return prev;
          }
          return null;
        });
      }
    } finally {
      setLoadingWorkTypes(false);
      setLoadingUnits(false);
      setLoadingOrgs(false);
      setLoadingDeductions(false);
    }
  }, [budgetContractId, currentContractId, onChangeCostItems]);

  useEffect(() => {
    if (open) {
      fetchMetadata();
    }
  }, [open, fetchMetadata]);

  const selectedWorkType = useMemo(
    () => workTypes.find((w) => w.TypeId === selectedWorkTypeId) || null,
    [workTypes, selectedWorkTypeId]
  );

  // Đếm số lượng bản ghi theo từng WorkTypeId
  const countByWorkType = useMemo(() => {
    const counts: Record<number, number> = {};
    costItems.forEach((it) => {
      counts[it.workTypeId] = (counts[it.workTypeId] || 0) + 1;
    });
    return counts;
  }, [costItems]);

  // Lọc danh sách Work type bên trái
  const filteredWorkTypes = useMemo(() => {
    const kw = wtSearch.trim().toLowerCase();
    return workTypes.filter((w) => {
      if (wtTypeFilter !== "all" && w.Type !== wtTypeFilter) return false;
      if (kw) {
        return (
          w.Description.toLowerCase().includes(kw) ||
          w.Alias.toLowerCase().includes(kw) ||
          String(w.TypeId).includes(kw)
        );
      }
      return true;
    });
  }, [workTypes, wtTypeFilter, wtSearch]);

  const addWorkTypes = useMemo(
    () => filteredWorkTypes.filter((w) => w.Type === "add"),
    [filteredWorkTypes]
  );
  const dedWorkTypes = useMemo(
    () => filteredWorkTypes.filter((w) => w.Type === "deduction"),
    [filteredWorkTypes]
  );

  const totalAddWtCount = useMemo(
    () => workTypes.filter((w) => w.Type === "add").length,
    [workTypes]
  );
  const totalDedWtCount = useMemo(
    () => workTypes.filter((w) => w.Type === "deduction").length,
    [workTypes]
  );

  // Dữ liệu bảng bên phải theo Work type đang chọn
  const filteredRecords = useMemo(() => {
    const kw = recordSearch.trim().toLowerCase();
    return costItems.filter((r) => {
      if (selectedWorkTypeId !== null && r.workTypeId !== selectedWorkTypeId) return false;
      if (kw) {
        return (
          r.orgCode.toLowerCase().includes(kw) ||
          r.orgName.toLowerCase().includes(kw) ||
          r.description.toLowerCase().includes(kw) ||
          r.notes.toLowerCase().includes(kw) ||
          r.unit.toLowerCase().includes(kw)
        );
      }
      return true;
    });
  }, [costItems, selectedWorkTypeId, recordSearch]);

  // Tổng hợp giá trị toàn hợp đồng cho Footer
  const globalTotals = useMemo(() => {
    let totalAdd = 0;
    let totalDed = 0;
    costItems.forEach((it) => {
      const val = Number(it.totalAmountWithVat ?? it.amount + it.taxAmount);
      if (it.adjustmentType === "deduction") totalDed += val;
      else totalAdd += val;
    });
    return {
      totalAdd,
      totalDed,
      net: totalAdd - totalDed,
    };
  }, [costItems]);

  const mapDeductionsFromApi = useCallback(
    (rawDeds: any[], wtList: ContractualWorkType[]): ContractCostItem[] => {
      return rawDeds.map((d: any, idx: number) => {
        const matchedWt =
          wtList.find((w) => w.TypeId === Number(d.SubmissionTypeId)) ||
          wtList.find(
            (w) =>
              d.WorkCat &&
              w.Alias.toLowerCase() === String(d.WorkCat).trim().toLowerCase()
          );

        const resolvedWtId =
          d.SubmissionTypeId !== undefined && d.SubmissionTypeId !== null
            ? Number(d.SubmissionTypeId)
            : matchedWt?.TypeId ?? 0;

        const isDed =
          String(d.CostType || d.WorkType || matchedWt?.Type || "")
            .trim()
            .toLowerCase() === "deduction" || Number(d.Multiplier) < 0;

        const qty = Number(d.Qnty ?? 0);
        const unitPrice = Number(d.UnitPrice ?? 0);
        const amount =
          d.Amount !== undefined && d.Amount !== null
            ? Number(d.Amount)
            : qty * unitPrice;

        // Giữ nguyên giá trị TaxRate trả ra từ API get-deduction-list
        const rawTaxRate =
          d.TaxRate !== undefined && d.TaxRate !== null && String(d.TaxRate).trim() !== ""
            ? d.TaxRate
            : null;
        const numericTax =
          rawTaxRate !== null ? Number(String(rawTaxRate).replace("%", "").trim()) : 0;
        const safeTaxNum = isNaN(numericTax) ? 0 : numericTax;
        const taxAmount =
          d.TaxAmount !== undefined && d.TaxAmount !== null
            ? Number(d.TaxAmount)
            : safeTaxNum === 0
            ? 0
            : safeTaxNum > 0 && safeTaxNum <= 1
            ? Math.round(amount * safeTaxNum)
            : Math.round((amount * safeTaxNum) / 100);

        const statusText =
          typeof d.StatusCode === "string" && d.StatusCode.trim() !== ""
            ? d.StatusCode.trim()
            : typeof d.StatusName === "string" && d.StatusName.trim() !== ""
            ? d.StatusName.trim()
            : "";

        return {
          id: String(d.DeductionId ?? d.SubmissionId ?? `ded_${idx}`),
          deductionId: d.DeductionId !== undefined ? Number(d.DeductionId) : undefined,
          submissionId: d.SubmissionId !== undefined ? Number(d.SubmissionId) : undefined,
          contractId: d.ContractId !== undefined ? Number(d.ContractId) : currentContractId,
          date:
            d.DeductionDate && dayjs(d.DeductionDate).isValid()
              ? dayjs(d.DeductionDate).format("YYYY-MM-DD")
              : "",
          workTypeId: resolvedWtId,
          workTypeAlias: String(d.WorkCat || matchedWt?.Alias || "").trim(),
          workTypeName: matchedWt?.Description || String(d.WorkCat || "").trim(),
          adjustmentType: isDed ? "deduction" : "add",
          multiplier:
            d.Multiplier !== undefined && d.Multiplier !== null
              ? Number(d.Multiplier)
              : isDed
              ? -1
              : 1,
          orgCode: String(d.OrgCode || "").trim(),
          orgName: String(d.OrgName || "").trim(),
          description: String(d.Description || "").trim(),
          unit: String(d.Unit || "-").trim() || "-",
          qty,
          unitPrice,
          amount,
          taxRate: rawTaxRate,
          taxAmount,
          totalAmountWithVat: amount + taxAmount,
          notes: String(d.Remarks || "").trim(),
          submitApproval:
            d.ProceedIt !== undefined && d.ProceedIt !== null
              ? d.ProceedIt === true || String(d.ProceedIt).trim().toLowerCase() === "yes"
              : d.Proceed !== undefined && d.Proceed !== null
              ? d.Proceed === true || String(d.Proceed).trim().toLowerCase() === "yes"
              : String(d.IsAssigned || "").trim().toLowerCase() === "yes",
          statusCode: d.StatusCode ?? d.ApprovalStatus ?? 0,
          statusName: statusText,
          approvalStatus:
            d.ApprovalStatus !== undefined && d.ApprovalStatus !== null
              ? Number(d.ApprovalStatus)
              : undefined,
          nDocs: Number(d.NDocs ?? 0),
          isDisabled: Boolean(d.IsDisabled),
          attachments: [],
        };
      });
    },
    [currentContractId]
  );

  const reloadDeductionList = useCallback(async () => {
    if (!currentContractId) return;
    setLoadingDeductions(true);
    try {
      const dedRes = await contractsApi.getDeductionList({
        ContractId: currentContractId,
        DisplayMode: "deduction_by_contract",
      });
      const rawDeds = extractApiList<any>(dedRes);
      onChangeCostItems(mapDeductionsFromApi(rawDeds, workTypes));
    } catch (err) {
      console.warn("Lỗi tải lại danh sách chi phí điều chỉnh:", (err as { message?: unknown })?.message || err);
    } finally {
      setLoadingDeductions(false);
    }
  }, [currentContractId, mapDeductionsFromApi, onChangeCostItems, workTypes]);

  const handleSaveItem = async (saved: ContractCostItem) => {
    if (!currentContractId) {
      message.error(
        isEn
          ? "Missing ContractId to save cost adjustment."
          : "Không tìm thấy mã Hợp đồng (ContractId) để lưu chi phí."
      );
      return;
    }

    const matchedWt = workTypes.find((w) => w.TypeId === saved.workTypeId);
    const workCatAlias = saved.workTypeAlias || matchedWt?.Alias || "";
    if (!workCatAlias) {
      message.error(
        isEn
          ? "Missing WorkCat alias for selected work type."
          : "Không xác định được mã nhóm công việc (WorkCat)."
      );
      return;
    }

    setSavingDeduction(true);
    try {
      const deductionPayload: {
        Code: string;
        SubmissionId?: number;
        OrgCode: string;
        OrgName: string;
        DeductionDate: string;
        Description: string;
        WorkCat: string;
        Unit: string;
        UnitPrice: number;
        Qnty: number;
        TaxRate: number;
        Remarks: string;
        ProceedIt: "Yes" | "No";
      } = {
        Code: "",
        OrgCode: saved.orgCode,
        OrgName: saved.orgName,
        DeductionDate: saved.date,
        Description: saved.description,
        WorkCat: workCatAlias,
        Unit: saved.unit,
        UnitPrice: Number(saved.unitPrice || 0),
        Qnty: Number(saved.qty || 0),
        TaxRate:
          saved.taxRate !== null && saved.taxRate !== undefined && saved.taxRate !== ""
            ? Number(saved.taxRate) > 1
              ? Number(saved.taxRate) / 100
              : Number(saved.taxRate)
            : 0,
        Remarks: saved.notes || "",
        ProceedIt: saved.submitApproval ? "Yes" : "No",
      };

      const existingSubId = saved.submissionId ?? saved.deductionId;
      if (existingSubId !== undefined && existingSubId !== null && !isNaN(Number(existingSubId))) {
        deductionPayload.SubmissionId = Number(existingSubId);
      }

      const res: any = await contractsApi.upsertDeduction(
        {
          ContractId: currentContractId,
          AssignmentType: "typical",
          Deductions: [deductionPayload],
        },
        "update_deduction"
      );

      if (res?.Success === "false" || res?.Success === false || res?.success === false) {
        throw new Error(
          res?.Message ||
            res?.message ||
            (isEn ? "Failed to save cost adjustment." : "Lưu khoản chi phí thất bại.")
        );
      }

      setSelectedWorkTypeId(saved.workTypeId);
      setIsFormOpen(false);
      setEditingItem(null);

      message.success(
        editingItem
          ? isEn
            ? "Updated cost item successfully."
            : "Đã cập nhật khoản chi phí thành công."
          : saved.submitApproval
          ? isEn
            ? "Created and submitted cost item for approval."
            : "Đã tạo mới và trình duyệt khoản chi phí thành công."
          : isEn
          ? "Created cost item successfully."
          : "Đã tạo mới khoản chi phí thành công."
      );

      await reloadDeductionList();
    } catch (err: any) {
      message.error(
        err?.message ||
          (isEn ? "Error saving cost adjustment." : "Có lỗi xảy ra khi lưu khoản chi phí.")
      );
    } finally {
      setSavingDeduction(false);
    }
  };

  const handleDeleteItem = useCallback(
    async (record: ContractCostItem) => {
      const subId = record.submissionId ?? record.deductionId;
      if (subId === undefined || subId === null) {
        onChangeCostItems((prev) => prev.filter((it) => it.id !== record.id));
        message.success(isEn ? "Deleted cost item." : "Đã xóa khoản chi phí.");
        return;
      }

      setDeletingId(record.id);
      try {
        const res: any = await contractsApi.deleteDeduction(subId);
        if (res?.Success === "false" || res?.Success === false || res?.success === false) {
          throw new Error(
            res?.Message ||
              res?.message ||
              (isEn ? "Failed to delete cost item." : "Xóa khoản chi phí thất bại.")
          );
        }
        message.success(
          isEn ? "Deleted cost item successfully." : "Đã xóa khoản chi phí thành công."
        );
        await reloadDeductionList();
      } catch (err: any) {
        message.error(
          err?.message ||
            (isEn ? "Error deleting cost item." : "Có lỗi xảy ra khi xóa khoản chi phí.")
        );
      } finally {
        setDeletingId(null);
      }
    },
    [isEn, message, onChangeCostItems, reloadDeductionList]
  );

  const fetchCostWorkflowStatus = useCallback(async (submissionId: number | string) => {
    setLoadingWorkflow(true);
    try {
      const res: any = await contractsApi.getSubmissionStatus({
        SubmissionId: submissionId,
        DisplayMode: "get_submission_status_all",
        ApprovalStatus: "All",
        WorkType: "deduction",
        Type: "assigned",
      });
      const list = extractApiList<any>(res);
      // Cột Thời gian thực hiện (ActualStart / ActualFinish) để null theo yêu cầu
      const normalized = list.map((row: any, idx: number) => ({
        ...row,
        RowNum: row.RowNum ?? idx + 1,
        ActualStart: null,
        ActualFinish: null,
      }));
      setWorkflowData(normalized);
      setWorkflowMeta({
        SubmissionId: res?.SubmissionId ?? submissionId,
        SubmissionName: res?.SubmissionName,
        Unit: res?.Unit,
        OverallApprovalStatus: res?.OverallApprovalStatus,
      });
    } catch (err: any) {
      console.warn("Lỗi tải quy trình phê duyệt chi phí:", err?.message || err);
      setWorkflowData([]);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to load approval workflow."
            : "Không thể tải quy trình phê duyệt chi phí.")
      );
    } finally {
      setLoadingWorkflow(false);
    }
  }, [isEn, message]);

  const handleOpenWorkflow = useCallback(
    (record: ContractCostItem) => {
      const subId = record.submissionId ?? record.deductionId;
      if (subId === undefined || subId === null) return;
      setWorkflowItem(record);
      setWorkflowMeta(null);
      setWorkflowData([]);
      setIsWorkflowOpen(true);
      fetchCostWorkflowStatus(subId);
    },
    [fetchCostWorkflowStatus]
  );

  const attachingRow = useMemo(
    () => costItems.find((it) => it.id === attachingRowId) || null,
    [costItems, attachingRowId]
  );

  const handleRowUploadAttachment = (options: any, folder?: AttachmentFolderKey) => {
    if (!attachingRowId) return;
    const file = options?.file;
    if (!file) return;
    const newFile: AttachmentFile = {
      id: `cost_att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name || "document",
      fileUrl: URL.createObjectURL(file),
      uploadedBy: user?.LogIn || "User",
      uploadingDate: dayjs().format("DD/MM/YYYY HH:mm"),
      folder: folder || "project_docs",
      hasSign: folder === "signed_docs",
    };
    onChangeCostItems((prev) =>
      prev.map((it) =>
        it.id === attachingRowId
          ? { ...it, attachments: [newFile, ...(it.attachments || [])] }
          : it
      )
    );
    options?.onSuccess?.("ok");
    message.success(
      isEn ? `Attached "${newFile.fileName}"` : `Đã đính kèm "${newFile.fileName}"`
    );
  };

  const handleRowDeleteAttachment = (attId: string) => {
    if (!attachingRowId) return;
    onChangeCostItems((prev) =>
      prev.map((it) =>
        it.id === attachingRowId
          ? { ...it, attachments: (it.attachments || []).filter((f) => f.id !== attId) }
          : it
      )
    );
  };

  // Định nghĩa cột bảng chuẩn GEMINI.md (resize + persisted localStorage + ApprovalBadge)
  const rawColumns: ColumnsType<ContractCostItem> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 46,
        align: "center",
        render: (_v, _r, idx) => (
          <span style={{ color: "#64748b", fontSize: 12.5 }}>{idx + 1}</span>
        ),
      },
      {
        title: isEn ? "Date" : "Ngày",
        dataIndex: "date",
        key: "date",
        width: 96,
        align: "center",
        render: (val: string) => (
          <span style={{ color: "#123443" }}>
            {val && dayjs(val).isValid() ? dayjs(val).format("DD/MM/YYYY") : "---"}
          </span>
        ),
      },
      {
        title: "OrgCode",
        dataIndex: "orgCode",
        key: "orgCode",
        width: 110,
        align: "left",
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#1e293b" : "#94a3b8",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: "OrgName",
        dataIndex: "orgName",
        key: "orgName",
        width: 150,
        align: "left",
        render: (val: string) => (
          <span style={{ color: val ? "#123443" : "#94a3b8" }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Description" : "Mô tả",
        dataIndex: "description",
        key: "description",
        width: 210,
        align: "left",
        render: (val: string) => (
          <span style={{ color: "#123443", wordBreak: "break-word" }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Unit" : "ĐVT",
        dataIndex: "unit",
        key: "unit",
        width: 68,
        align: "center",
        render: (val: string) => <span style={{ color: "#123443" }}>{val || "-"}</span>,
      },
      {
        title: isEn ? "Quantity" : "Khối lượng",
        dataIndex: "qty",
        key: "qty",
        width: 95,
        align: "right",
        render: (val: number) => (
          <span style={{ color: "#123443" }}>{Number(val || 0).toLocaleString("vi-VN")}</span>
        ),
      },
      {
        title: isEn ? "Unit Price" : "Đơn giá",
        dataIndex: "unitPrice",
        key: "unitPrice",
        width: 115,
        align: "right",
        render: (val: number) => (
          <span style={{ color: "#123443" }}>{Number(val || 0).toLocaleString("vi-VN")}</span>
        ),
      },
      {
        title: isEn ? "Amount" : "Thành tiền",
        dataIndex: "amount",
        key: "amount",
        width: 125,
        align: "right",
        render: (val: number) => (
          <span style={{ color: "#123443" }}>{Number(val || 0).toLocaleString("vi-VN")}</span>
        ),
      },
      {
        title: isEn ? "VAT" : "Thuế suất",
        dataIndex: "taxRate",
        key: "taxRate",
        width: 78,
        align: "center",
        render: (val: number | string | null) => {
          if (val === null || val === undefined || val === "") {
            return <span style={{ color: "#94a3b8" }}>---</span>;
          }
          const num = Number(val);
          const pct = Number.isFinite(num)
            ? num > 0 && num <= 1
              ? Number((num * 100).toFixed(2))
              : num
            : null;
          return (
            <span style={{ color: "#475569" }}>
              {pct !== null ? `${pct}%` : String(val)}
            </span>
          );
        },
      },
      {
        title: isEn ? "Tax Amount" : "Tiền thuế",
        dataIndex: "taxAmount",
        key: "taxAmount",
        width: 112,
        align: "right",
        render: (val: number) => (
          <span style={{ color: "#475569" }}>{Number(val || 0).toLocaleString("vi-VN")}</span>
        ),
      },
      {
        title: isEn ? "Total (VAT)" : "Thành tiền VAT",
        dataIndex: "totalAmountWithVat",
        key: "totalAmountWithVat",
        width: 132,
        align: "right",
        render: (val: number, record) => (
          <span
            style={{
              color: record.adjustmentType === "deduction" ? "#dc2626" : "#047857",
              fontWeight: 500,
            }}
          >
            {Number(val || 0).toLocaleString("vi-VN")}
          </span>
        ),
      },
      {
        title: isEn ? "Notes" : "Ghi chú",
        dataIndex: "notes",
        key: "notes",
        width: 150,
        align: "left",
        render: (val: string) => (
          <span style={{ color: "#475569", wordBreak: "break-word" }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Files" : "Tệp",
        key: "attachments",
        width: 68,
        align: "center",
        render: (_v, record) => {
          const count = Math.max(record.nDocs || 0, record.attachments?.length || 0);
          return (
            <Tooltip
              title={
                record.attachments?.length > 0
                  ? record.attachments.map((f) => f.fileName).join(", ")
                  : count > 0
                  ? isEn
                    ? `${count} attached document(s)`
                    : `${count} tệp đính kèm`
                  : isEn
                  ? "Attach files"
                  : "Đính kèm tệp"
              }
            >
              <Button
                type="text"
                size="small"
                onClick={() => setAttachingRowId(record.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "0 6px",
                  color: count > 0 ? "#008f89" : "#94a3b8",
                }}
              >
                <IconPaperclip size={14} strokeWidth={1.8} />
                <span style={{ fontSize: 12 }}>{count}</span>
              </Button>
            </Tooltip>
          );
        },
      },
      {
        title: isEn ? "Status" : "Trạng thái",
        dataIndex: "statusCode",
        key: "statusCode",
        width: 130,
        align: "left",
        render: (val: number | string, record) => {
          const subId = record.submissionId ?? record.deductionId;
          return (
            <Tooltip
              title={
                subId
                  ? isEn
                    ? `View approval workflow (#${subId})`
                    : `Xem quy trình phê duyệt (#${subId})`
                  : isEn
                  ? "No workflow"
                  : "Chưa có quy trình duyệt"
              }
            >
              <span
                onClick={() => handleOpenWorkflow(record)}
                style={{
                  cursor: subId ? "pointer" : "default",
                  display: "inline-block",
                }}
              >
                <ApprovalBadge
                  val={record.statusName || val}
                  record={record}
                  customLabel={record.statusName || (typeof val === "string" ? val : undefined)}
                />
              </span>
            </Tooltip>
          );
        },
      },
      {
        title: isEn ? "Action" : "Thao tác",
        key: "action",
        width: 82,
        align: "center",
        fixed: "right" as const,
        render: (_v, record) => (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <ActionIconButton
              action="edit"
              tooltip={t.common.edit}
              size="small"
              disabled={Boolean(record.isDisabled)}
              onClick={() => {
                setEditingItem(record);
                setIsFormOpen(true);
              }}
            />
            <Popconfirm
              title={
                isEn
                  ? "Delete this cost item?"
                  : "Bạn chắc chắn muốn xóa khoản chi phí này?"
              }
              disabled={Boolean(record.isDisabled)}
              onConfirm={() => handleDeleteItem(record)}
              okText={t.common.delete}
              cancelText={t.common.cancel}
              okButtonProps={{ danger: true, loading: deletingId === record.id }}
            >
              <ActionIconButton
                action="delete"
                tooltip={t.common.delete}
                size="small"
                disabled={Boolean(record.isDisabled) || deletingId === record.id}
              />
            </Popconfirm>
          </div>
        ),
      },
    ],
    [isEn, t.common.edit, t.common.delete, t.common.cancel, deletingId, handleDeleteItem, handleOpenWorkflow]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<ContractCostItem>({
    tableKey: "contract_cost_adjustment_table_v1",
    columns: rawColumns,
    defaultScrollX: 1620,
  });

  const renderWorkTypeGroup = (
    title: string,
    dotColor: string,
    list: ContractualWorkType[]
  ) => {
    if (list.length === 0) return null;
    return (
      <div style={{ marginBottom: 10 }}>
        <div
          style={{
            padding: "4px 8px",
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            color: "#64748b",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              backgroundColor: dotColor,
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span>
            {title} ({list.length})
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {list.map((w) => {
            const isActive = w.TypeId === selectedWorkTypeId;
            const recCount = countByWorkType[w.TypeId] || 0;
            return (
              <div
                key={w.TypeId}
                onClick={() => setSelectedWorkTypeId(w.TypeId)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "7px 10px",
                  borderRadius: 6,
                  cursor: "pointer",
                  borderLeft: isActive ? "3px solid #008f89" : "3px solid transparent",
                  background: isActive ? "#eef8f6" : "transparent",
                  color: isActive ? "#007772" : "#334155",
                  fontWeight: isActive ? 600 : 400,
                  fontSize: 12.5,
                  transition: "all 0.12s ease",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      backgroundColor: dotColor,
                      display: "inline-block",
                      flexShrink: 0,
                    }}
                  />
                  <span
                    title={`${w.Description} (${w.Alias})`}
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {w.Description}
                  </span>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    borderRadius: 10,
                    padding: "0 7px",
                    background:
                      recCount > 0
                        ? isActive
                          ? "#008f89"
                          : "#e2e8f0"
                        : "transparent",
                    color:
                      recCount > 0
                        ? isActive
                          ? "#ffffff"
                          : "#123443"
                        : "#94a3b8",
                  }}
                >
                  {recCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const contractCode = contract?.ContractCode || contract?.Contractcode || "";

  return (
    <>
      <Modal
        open={open}
        onCancel={onCancel}
        width={1280}
        centered
        style={{ maxWidth: "calc(100vw - 100px)" }}
        styles={{
          wrapper: { paddingLeft: 60, boxSizing: "border-box" },
          body: { padding: 0 },
        }}
        title={
          <Space size={8}>
            <IconCoins size={18} strokeWidth={1.8} style={{ color: "#008f89" }} />
            <Text strong style={{ fontSize: 15, color: "#123443" }}>
              {isEn ? "Contract Cost Adjustments" : "Chi phí điều chỉnh Hợp đồng"}
            </Text>
            {contractCode && (
              <span
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: 12.5,
                  color: "#008f89",
                  fontWeight: 500,
                }}
              >
                {contractCode}
              </span>
            )}
          </Space>
        }
        footer={
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              width: "100%",
            }}
          >
            {/* Trái: Tổng hợp điều chỉnh toàn hợp đồng */}
            <Space size={16} wrap style={{ fontSize: 12.5 }}>
              <span style={{ color: "#64748b" }}>
                {isEn ? "Contract Totals:" : "Tổng toàn Hợp đồng:"}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: "#10b981",
                    display: "inline-block",
                  }}
                />
                <span>{isEn ? "Addition:" : "Cộng thêm:"}</span>
                <strong style={{ color: "#047857" }}>
                  {globalTotals.totalAdd.toLocaleString("vi-VN")}
                </strong>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    backgroundColor: "#ef4444",
                    display: "inline-block",
                  }}
                />
                <span>{isEn ? "Deduction:" : "Giảm trừ:"}</span>
                <strong style={{ color: "#dc2626" }}>
                  {globalTotals.totalDed.toLocaleString("vi-VN")}
                </strong>
              </span>
              <span style={{ color: "#334155" }}>
                {isEn ? "Net:" : "Điều chỉnh ròng:"}{" "}
                <strong style={{ color: globalTotals.net >= 0 ? "#008f89" : "#dc2626" }}>
                  {globalTotals.net > 0 ? "+" : ""}
                  {globalTotals.net.toLocaleString("vi-VN")}
                </strong>
              </span>
            </Space>

            {/* Phải: Nút Đóng */}
            <Button
              onClick={onCancel}
              style={{
                borderRadius: 6,
                height: 32,
                fontSize: 13,
                borderColor: "#dce5e6",
                color: "#334155",
              }}
            >
              {t.common.close}
            </Button>
          </div>
        }
      >
        {/* KHUNG CHIA 2 MẢNG CHUẨN ErpAttachmentsModal */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "270px 1fr",
            borderTop: "1px solid #e2e8f0",
            borderBottom: "1px solid #e2e8f0",
            height: 520,
            overflow: "hidden",
          }}
        >
          {/* ======================================================== */}
          {/* MẢNG 1 (CỘT TRÁI): DANH SÁCH WORK TYPE TỪ API            */}
          {/* ======================================================== */}
          <div
            style={{
              borderRight: "1px solid #e2e8f0",
              background: "#f8fafc",
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "10px 10px 8px 10px",
                borderBottom: "1px solid #e2e8f0",
                background: "#ffffff",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    color: "#008f89",
                  }}
                >
                  {isEn ? "Cost Groups" : "Nhóm chi phí"}
                </span>
                <Tooltip title={isEn ? "Reload lists" : "Tải lại danh mục"}>
                  <Button
                    type="text"
                    size="small"
                    icon={<IconRefresh size={14} strokeWidth={1.8} style={{ color: "#64748b" }} />}
                    loading={loadingWorkTypes}
                    onClick={fetchMetadata}
                  />
                </Tooltip>
              </div>

              <Input
                size="small"
                allowClear
                value={wtSearch}
                onChange={(e) => setWtSearch(e.target.value)}
                prefix={<IconSearch size={14} style={{ color: "#94a3b8" }} />}
                placeholder={isEn ? "Search work type..." : "Tìm nhóm công việc..."}
                style={{ borderRadius: 6, height: 30 }}
              />

              {/* Bộ lọc nhanh dạng Pills chuẩn dự án */}
              <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                {(
                  [
                    {
                      key: "all",
                      label: isEn ? "All" : "Tất cả",
                      count: workTypes.length,
                      dot: null,
                    },
                    {
                      key: "add",
                      label: isEn ? "Add" : "Cộng thêm",
                      count: totalAddWtCount,
                      dot: "#10b981",
                    },
                    {
                      key: "deduction",
                      label: isEn ? "Deduct" : "Giảm trừ",
                      count: totalDedWtCount,
                      dot: "#ef4444",
                    },
                  ] as const
                ).map((pill) => {
                  const active = wtTypeFilter === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setWtTypeFilter(pill.key)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        cursor: "pointer",
                        border: active ? "1px solid #008f89" : "1px solid #dce5e6",
                        background: active ? "#eef8f6" : "#ffffff",
                        color: active ? "#007772" : "#475569",
                        fontWeight: active ? 600 : 400,
                      }}
                    >
                      {pill.dot && (
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            backgroundColor: pill.dot,
                            display: "inline-block",
                          }}
                        />
                      )}
                      <span>{pill.label}</span>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          padding: "0 5px",
                          borderRadius: 10,
                          background: active ? "#ccebe6" : "#f1f5f9",
                          color: active ? "#007772" : "#475569",
                        }}
                      >
                        {pill.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "8px 6px" }}>
              {loadingWorkTypes && workTypes.length === 0 ? (
                <div style={{ display: "flex", justifyContent: "center", padding: "32px 0" }}>
                  <Spin size="small" />
                </div>
              ) : filteredWorkTypes.length === 0 ? (
                <div style={{ textAlign: "center", padding: "24px 8px", color: "#94a3b8", fontSize: 12 }}>
                  {isEn ? "No matching cost groups" : "Không tìm thấy nhóm chi phí phù hợp"}
                </div>
              ) : (
                <>
                  {/* Mục Tất cả ở đầu danh sách */}
                  <div
                    onClick={() => setSelectedWorkTypeId(null)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "7px 10px",
                      marginBottom: 8,
                      borderRadius: 6,
                      cursor: "pointer",
                      background: selectedWorkTypeId === null ? "#eef8f6" : "transparent",
                      border:
                        selectedWorkTypeId === null
                          ? "1px solid #b2ded9"
                          : "1px solid transparent",
                      color: selectedWorkTypeId === null ? "#007772" : "#334155",
                      fontWeight: selectedWorkTypeId === null ? 600 : 500,
                      fontSize: 12.5,
                    }}
                  >
                    <span>{isEn ? "All Cost Adjustments" : "Tất cả"}</span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: "0 6px",
                        borderRadius: 10,
                        background: selectedWorkTypeId === null ? "#ccebe6" : "#f1f5f9",
                        color: selectedWorkTypeId === null ? "#007772" : "#475569",
                      }}
                    >
                      {costItems.length}
                    </span>
                  </div>

                  {(wtTypeFilter === "all" || wtTypeFilter === "add") &&
                    renderWorkTypeGroup(
                      isEn ? "Addition" : "Cộng thêm",
                      "#10b981",
                      addWorkTypes
                    )}
                  {(wtTypeFilter === "all" || wtTypeFilter === "deduction") &&
                    renderWorkTypeGroup(
                      isEn ? "Deduction" : "Giảm trừ",
                      "#ef4444",
                      dedWorkTypes
                    )}
                </>
              )}
            </div>
          </div>

          {/* ======================================================== */}
          {/* MẢNG 2 (CỘT PHẢI): BẢNG DỮ LIỆU & NÚT TẠO MỚI            */}
          {/* ======================================================== */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              minHeight: 0,
              background: "#ffffff",
            }}
          >
            {/* Thanh tiêu đề & công cụ bên phải */}
            <div
              style={{
                padding: "10px 14px",
                borderBottom: "1px solid #e2e8f0",
                background: "#fbfdfd",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <Text strong style={{ fontSize: 14, color: "#123443" }}>
                  {selectedWorkType?.Description ||
                    (isEn ? "All Cost Adjustments" : "Tất cả chi phí điều chỉnh")}
                </Text>
                {selectedWorkType && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12.5,
                      color: "#1e293b",
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        backgroundColor:
                          selectedWorkType.Type === "add" ? "#10b981" : "#ef4444",
                        display: "inline-block",
                      }}
                    />
                    <span>
                      {selectedWorkType.Type === "add"
                        ? isEn
                          ? "Addition"
                          : "Cộng thêm"
                        : isEn
                        ? "Deduction"
                        : "Giảm trừ"}
                    </span>
                  </span>
                )}
              </div>

              <Space size={8}>
                <Input
                  size="small"
                  allowClear
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  prefix={<IconSearch size={14} style={{ color: "#94a3b8" }} />}
                  placeholder={
                    isEn ? "Search budget code, description..." : "Tìm mã ngân sách, mô tả, ghi chú..."
                  }
                  style={{ width: 220, height: 32, borderRadius: 6 }}
                />
                <Button
                  type="primary"
                  icon={<IconPlus size={15} strokeWidth={2} />}
                  onClick={() => {
                    setEditingItem(null);
                    setIsFormOpen(true);
                  }}
                  style={{
                    background: "#008f89",
                    borderColor: "#008f89",
                    height: 32,
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 500,
                    color: "#FFFFFF",
                  }}
                >
                  {isEn ? "Create New" : "Tạo mới"}
                </Button>
              </Space>
            </div>

            {/* Bảng dữ liệu chuẩn .erp-detail-table */}
            <div style={{ flex: 1, padding: "10px 14px", overflow: "hidden" }}>
              <Table<ContractCostItem>
                className="erp-detail-table"
                components={{ header: { cell: ResizableTitle } }}
                bordered
                size="small"
                rowKey="id"
                columns={tableColumns}
                dataSource={filteredRecords}
                loading={loadingDeductions}
                pagination={false}
                scroll={{ x: scrollX, y: 365 }}
                summary={() => {
                  if (filteredRecords.length === 0) return null;
                  const sumQty = filteredRecords.reduce((s, r) => s + Number(r.qty || 0), 0);
                  const sumAmount = filteredRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
                  const sumTax = filteredRecords.reduce((s, r) => s + Number(r.taxAmount || 0), 0);
                  const sumVat = filteredRecords.reduce(
                    (s, r) => s + Number(r.totalAmountWithVat || 0),
                    0
                  );
                  const isDed = selectedWorkType?.Type === "deduction";
                  const numLocale = isEn ? "en-US" : "vi-VN";
                  const summaryValueKeys = new Set([
                    "qty",
                    "amount",
                    "taxAmount",
                    "totalAmountWithVat",
                  ]);
                  const firstSummaryIdx = tableColumns.findIndex((col: any) =>
                    summaryValueKeys.has(String(col.key ?? col.dataIndex ?? ""))
                  );
                  const leadingSpan = firstSummaryIdx > 0 ? firstSummaryIdx : 1;
                  const remainingCols = tableColumns.slice(leadingSpan);

                  return (
                    <Table.Summary fixed>
                      <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                        <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                          <span style={{ color: "#123443", fontWeight: 700, fontSize: 12.5 }}>
                            {isEn ? "Σ Total" : "Σ Tổng cộng"}
                          </span>
                        </Table.Summary.Cell>
                        {remainingCols.map((col: any, idx: number) => {
                          const index = leadingSpan + idx;
                          const key = String(col.key ?? col.dataIndex ?? index);
                          const fixedProps = col.fixed ? { fixed: col.fixed } : {};
                          if (key === "qty") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                {sumQty.toLocaleString(numLocale)}
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "amount") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                {sumAmount.toLocaleString(numLocale)}
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "taxAmount") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                {sumTax.toLocaleString(numLocale)}
                              </Table.Summary.Cell>
                            );
                          }
                          if (key === "totalAmountWithVat") {
                            return (
                              <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                                <span style={{ color: isDed ? "#dc2626" : "#047857" }}>
                                  {sumVat.toLocaleString(numLocale)}
                                </span>
                              </Table.Summary.Cell>
                            );
                          }
                          return (
                            <Table.Summary.Cell key={key} index={index} {...fixedProps} />
                          );
                        })}
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* FORM TẠO MỚI / CẬP NHẬT CHI PHÍ CHUẨN ERP */}
      <ContractCostFormModal
        open={isFormOpen}
        onCancel={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
        submitting={savingDeduction}
        editingItem={editingItem}
        defaultWorkTypeId={selectedWorkTypeId}
        workTypes={workTypes}
        loadingWorkTypes={loadingWorkTypes}
        units={units}
        loadingUnits={loadingUnits}
        orgOptions={orgOptions}
        loadingOrgs={loadingOrgs}
      />

      {/* CỬA SỔ TỆP ĐÍNH KÈM DÙNG CHUNG KHI NHẤN VÀO CỘT TỆP TRÊN DÒNG */}
      <ErpAttachmentsModal
        open={Boolean(attachingRowId)}
        onCancel={() => setAttachingRowId(null)}
        title={
          attachingRow
            ? `${isEn ? "Attachments" : "Tệp đính kèm"} - ${attachingRow.description}`
            : isEn
            ? "Attachments"
            : "Tệp đính kèm"
        }
        attachments={attachingRow?.attachments || []}
        onUploadAttachment={handleRowUploadAttachment}
        onDeleteAttachment={handleRowDeleteAttachment}
        maxSizeMB={50}
      />
      {/* DRAWER XEM QUY TRÌNH PHÊ DUYỆT CHI PHÍ (CHỈ XEM) */}
      <ContractCostWorkflowDrawer
        open={isWorkflowOpen}
        onClose={() => setIsWorkflowOpen(false)}
        item={workflowItem}
        meta={workflowMeta}
        workflowData={workflowData}
        loading={loadingWorkflow}
        onRefresh={() => {
          const subId = workflowItem?.submissionId ?? workflowItem?.deductionId;
          if (subId !== undefined && subId !== null) {
            fetchCostWorkflowStatus(subId);
          }
        }}
      />
    </>
  );
}
