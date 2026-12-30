"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  App,
  Form,
  ConfigProvider,
  Button,
  Select,
  DatePicker,
  Input,
  InputNumber,
  Space,
  Typography,
  Row,
  Col,
  Checkbox,
  Popconfirm,
} from "antd";
import type { FormInstance } from "antd";
import {
  IconCircleX,
  IconX,
  IconPaperclip,
  IconDeviceFloppy,
  IconSend,
  IconGitBranch,
  IconTrash,
  IconArrowBackUp,
  IconCoins,
  IconSignature,
  IconChevronDown,
} from "@tabler/icons-react";
import { AttachmentFile, PriceListItem } from "../types";
import ContractPriceListsSection from "./ContractPriceListsSection";
import ContractAttachmentsModal from "./ContractAttachmentsModal";
import ContractWorkflowDrawer from "./ContractWorkflowDrawer";
import ContractVcontractInfoModal from "./ContractVcontractInfoModal";
import ContractCostModal from "./ContractCostModal";
import type { ContractCostItem } from "./ContractCostFormModal";
import { useContractMaterialsAndPriceLists } from "../_hooks/useContractMaterialsAndPriceLists";
import { useTranslation } from "@/locales/LanguageContext";
import { contractsApi } from "../api";
import { extractApiList } from "@/lib/api-client";
import { ApprovalBadge } from "@/components/common/ApprovalBadge";
import PaymentTermSelect from "@/components/common/PaymentTermSelect";

const { Text } = Typography;

export type { PriceListItem };

interface ContractFormDrawerProps {
  open: boolean;
  onClose: () => void;
  editingContract?: any | null;
  formInitialValues: Record<string, any> | null;
  form: FormInstance;
  submitting: boolean;
  selectedClientDisplay: string;
  onOpenClientLov: () => void;
  onClearClient: () => void;
  selectedMainContractDisplay: string;
  onOpenMainContractLov: () => void;
  onClearMainContract: () => void;
  attachments: AttachmentFile[];
  onUploadAttachment: (options: any) => void;
  onDeleteAttachment: (id: string) => void;
  onToggleClientDoc: (id: string, checked: boolean) => void;
  onFinish: (values: any) => void;
  onRefreshContracts?: () => void;
  onUpdateEditingContract?: (updated: any) => void;
}

export default function ContractFormDrawer({
  open,
  onClose,
  editingContract,
  formInitialValues,
  form,
  submitting,
  selectedClientDisplay,
  onOpenClientLov,
  onClearClient,
  selectedMainContractDisplay,
  onOpenMainContractLov,
  onClearMainContract,
  attachments,
  onUploadAttachment,
  onDeleteAttachment,
  onToggleClientDoc,
  onFinish,
  onRefreshContracts,
  onUpdateEditingContract,
}: ContractFormDrawerProps) {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const watchedContractAmount = Form.useWatch("Amount", form);
  const watchedContractDescription = Form.useWatch("Description", form);
  const watchedParentContractId = Form.useWatch("ParentContractId", form);

  useEffect(() => {
    if (!open || !formInitialValues) return;
    form.resetFields();
    form.setFieldsValue(formInitialValues);
  }, [form, formInitialValues, open]);

  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [isCostModalOpen, setIsCostModalOpen] = useState(false);
  const [isVcontractModalOpen, setIsVcontractModalOpen] = useState(false);
  const [costItems, setCostItems] = useState<ContractCostItem[]>([]);
  const [costCount, setCostCount] = useState<number>(0);
  const [costItemsLoaded, setCostItemsLoaded] = useState(false);
  const [contractAdjustmentFromApi, setContractAdjustmentFromApi] = useState<number | null>(null);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [cancellingApproval, setCancellingApproval] = useState(false);
  const [isWorkflowDrawerOpen, setIsWorkflowDrawerOpen] = useState(false);
  const [workflowData, setWorkflowData] = useState<any[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);
  const [currentStatusCode, setCurrentStatusCode] = useState<number | string | null>(null);
  const [currentStatusName, setCurrentStatusName] = useState<string | null>(null);

  const handleChangeCostItems = useCallback(
    (next: React.SetStateAction<ContractCostItem[]>) => {
      setCostItems(next);
      setCostItemsLoaded(true);
    },
    []
  );

  useEffect(() => {
    setCurrentStatusCode(editingContract?.StatusCode ?? null);
    setCurrentStatusName(editingContract?.StatusName ?? null);
  }, [editingContract]);

  const isEditing = Boolean(editingContract);
  const updateEditingContract = useCallback(
    (updates: Record<string, unknown>) => {
      if (editingContract) {
        onUpdateEditingContract?.({ ...editingContract, ...updates });
      }
    },
    [editingContract, onUpdateEditingContract]
  );
  const rawContractId =
    editingContract?.ContractId ??
    editingContract?.ContractID ??
    editingContract?.Id ??
    editingContract?.ID;
  const hasContractId = Boolean(rawContractId);

  useEffect(() => {
    setCostItems([]);
    setCostCount(0);
    setCostItemsLoaded(false);
    setContractAdjustmentFromApi(null);
  }, [rawContractId]);

  const activeStatusCode = currentStatusCode ?? editingContract?.StatusCode;
  const isDraft =
    activeStatusCode !== undefined && activeStatusCode !== null && String(activeStatusCode).trim() !== ""
      ? Number(activeStatusCode) === 0
      : (
          String(currentStatusName ?? editingContract?.StatusName ?? "").toLowerCase().includes("draft") ||
          String(currentStatusName ?? editingContract?.StatusName ?? "").toLowerCase().includes("nháp") ||
          !isEditing
        );

  // StatusCode === 0 là bản nháp -> hiển thị nút "Trình duyệt" (!isTaskAssigned)
  // StatusCode !== 0 là đã trình duyệt/đang duyệt/đã duyệt -> hiển thị nút "Xem quy trình duyệt" (isTaskAssigned)
  const isTaskAssigned = isEditing && !isDraft;

  // Nạp sẵn số lượng Chi phí điều chỉnh khi mở hợp đồng để hiển thị đúng badge
  useEffect(() => {
    if (!open || !rawContractId) return;
    let cancelled = false;
    Promise.all([
      contractsApi.getDeductionList({ ContractId: rawContractId }),
      contractsApi.getContractualTypes({ Type: "payment_adjustment" }),
    ])
      .then(([deductionRes, workTypeRes]) => {
        if (cancelled) return;
        const list = extractApiList<any>(deductionRes);
        const workTypes = extractApiList<any>(workTypeRes);
        setCostCount(list.length);

        const adjustmentTotal = list.reduce((sum, item) => {
          const workType =
            workTypes.find((work: any) => Number(work.TypeId) === Number(item.SubmissionTypeId)) ||
            workTypes.find(
              (work: any) =>
                item.WorkCat &&
                String(work.Alias || "").trim().toLowerCase() ===
                  String(item.WorkCat).trim().toLowerCase()
            );
          const isDeduction =
            String(item.CostType || item.WorkType || workType?.Type || "")
              .trim()
              .toLowerCase() === "deduction" || Number(item.Multiplier) < 0;
          const amount = Number(
            item.Amount !== undefined && item.Amount !== null
              ? item.Amount
              : Number(item.Qnty ?? 0) * Number(item.UnitPrice ?? 0)
          );
          const rawTaxRate =
            item.TaxRate !== undefined && item.TaxRate !== null
              ? Number(String(item.TaxRate).replace("%", "").trim())
              : 0;
          const taxRate = Number.isFinite(rawTaxRate) ? rawTaxRate : 0;
          const taxAmount =
            item.TaxAmount !== undefined && item.TaxAmount !== null
              ? Number(item.TaxAmount)
              : taxRate === 0
              ? 0
              : taxRate <= 1
              ? Math.round(amount * taxRate)
              : Math.round((amount * taxRate) / 100);
          const total = amount + taxAmount;
          return sum + (isDeduction ? -total : total);
        }, 0);

        setContractAdjustmentFromApi(adjustmentTotal);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("Không thể tải giá trị điều chỉnh hợp đồng:", err?.message || err);
        setContractAdjustmentFromApi(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, rawContractId]);

  const handleSubmitApproval = async () => {
    const rawContractId =
      editingContract?.ContractId ??
      editingContract?.ContractID ??
      editingContract?.Id ??
      editingContract?.ID ??
      form.getFieldValue("ContractId");

    const contractId = rawContractId && !isNaN(Number(rawContractId)) ? Number(rawContractId) : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy thông tin mã hợp đồng để trình duyệt.");
      return;
    }

    if (!materialItems || materialItems.length === 0) {
      message.warning("Hợp đồng chưa có chi tiết vật tư để trình duyệt.");
      return;
    }

    try {
      setSubmittingApproval(true);
      const res: any = await contractsApi.submitContractApproval(contractId);
      message.success(res?.Message || res?.message || t.contract.submitApprovalSuccess);
      setCurrentStatusCode(2);
      setCurrentStatusName("Chờ duyệt");
      updateEditingContract({ StatusCode: 2, StatusName: "Chờ duyệt", TaskAssign: "Y" });

      // Tự động refetch dữ liệu hợp đồng mới nhất để cập nhật lại Giá trị hợp đồng (Amount)
      const directAmount =
        res?.Data?.Amount ??
        res?.Data?.[0]?.Amount ??
        res?.Amount ??
        res?.ContractedAmount;

      try {
        const updatedData = await contractsApi.getContracts(
          {
            DisplayMode: "mat_equip",
            ContractId: contractId,
          },
          { skipCache: true }
        );
        const list = extractApiList(updatedData);
        const updatedContract =
          list.find((c: any) => Number(c.ContractId) === Number(contractId)) ||
          list[0];

        if (updatedContract) {
          const newAmount = Number(
            updatedContract.Amount ??
            updatedContract.ContractedAmount ??
            directAmount ??
            0
          );
          form.setFieldsValue({ Amount: newAmount });
          if (updatedContract.StatusCode !== undefined && updatedContract.StatusCode !== null) {
            setCurrentStatusCode(updatedContract.StatusCode);
          }
          if (updatedContract.StatusName) {
            setCurrentStatusName(updatedContract.StatusName);
          }
          updateEditingContract({
            Amount: newAmount,
            ContractedAmount: newAmount,
            ...(updatedContract.StatusCode !== undefined && updatedContract.StatusCode !== null
              ? { StatusCode: updatedContract.StatusCode }
              : {}),
            ...(updatedContract.StatusName ? { StatusName: updatedContract.StatusName } : {}),
            TaskAssign: "Y",
          });
        } else if (directAmount !== undefined && directAmount !== null) {
          const newAmount = Number(directAmount);
          form.setFieldsValue({ Amount: newAmount });
          updateEditingContract({ Amount: newAmount, ContractedAmount: newAmount });
        }
      } catch (errFetch) {
        if (directAmount !== undefined && directAmount !== null) {
          const newAmount = Number(directAmount);
          form.setFieldsValue({ Amount: newAmount });
          updateEditingContract({ Amount: newAmount, ContractedAmount: newAmount });
        }
      }

      // Đồng bộ làm mới danh sách hợp đồng bên ngoài
      onRefreshContracts?.();
    } catch (err: any) {
      const errMsg = err?.message || err?.Message || "Trình duyệt hợp đồng không thành công.";
      message.warning(errMsg);
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleCancelApproval = async () => {
    const rawContractId =
      editingContract?.ContractId ??
      editingContract?.ContractID ??
      editingContract?.Id ??
      editingContract?.ID ??
      form.getFieldValue("ContractId");

    const contractId = rawContractId && !isNaN(Number(rawContractId)) ? Number(rawContractId) : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy thông tin mã hợp đồng để gỡ trình duyệt.");
      return;
    }

    try {
      setCancellingApproval(true);
      const res: any = await contractsApi.submitContractApproval(contractId, {}, "cancel_approval");
      message.success(res?.Message || res?.message || t.contract.cancelApprovalSuccess);

      const nextStatus = res?.Data?.Status ?? 0;
      const nextStatusName = res?.Data?.StatusName || "Đang lập";
      setCurrentStatusCode(nextStatus);
      setCurrentStatusName(nextStatusName);
      updateEditingContract({
        StatusCode: nextStatus,
        StatusName: nextStatusName,
        TaskAssign: "N",
      });

      try {
        localStorage.setItem("consims_contract_updated", String(Date.now()));
      } catch (e) {}

      onRefreshContracts?.();
    } catch (err: any) {
      const errMsg = err?.message || err?.Message || "Gỡ trình duyệt hợp đồng không thành công.";
      message.warning(errMsg);
    } finally {
      setCancellingApproval(false);
    }
  };

  const [deletingContract, setDeletingContract] = useState(false);

  const handleDeleteCurrentContract = async () => {
    const rawContractId =
      editingContract?.ContractId ??
      editingContract?.ContractID ??
      editingContract?.Id ??
      editingContract?.ID ??
      form.getFieldValue("ContractId");

    const contractId = rawContractId && !isNaN(Number(rawContractId)) ? Number(rawContractId) : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy thông tin mã hợp đồng để xóa.");
      return;
    }

    setDeletingContract(true);
    try {
      await contractsApi.updateContractInfo(
        {
          ContractId: String(contractId),
          ContractType: "mat_equip",
          WSId: "",
        },
        "delete_contract"
      );
      message.success("Đã xóa hợp đồng thành công!");
      try {
        localStorage.setItem("consims_contract_updated", String(Date.now()));
      } catch (e) {}

      onRefreshContracts?.();

      if (typeof window !== "undefined" && window.opener) {
        window.close();
      } else {
        onClose();
      }
    } catch (e: any) {
      message.error(e?.message || "Xóa hợp đồng thất bại.");
    } finally {
      setDeletingContract(false);
    }
  };

  const refreshWorkflowAndContractData = async () => {
    const rawContractId =
      editingContract?.ContractId ??
      editingContract?.ContractID ??
      editingContract?.Id ??
      editingContract?.ID ??
      form.getFieldValue("ContractId");

    const contractId = rawContractId && !isNaN(Number(rawContractId)) ? Number(rawContractId) : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy thông tin mã hợp đồng để tải quy trình duyệt.");
      return;
    }

    setLoadingWorkflow(true);
    try {
      const workType =
        editingContract?.ContractType ??
        form.getFieldValue("ContractType") ??
        "mat_equip";

      // Gọi song song cả API trạng thái quy trình RACI và API thông tin hợp đồng mới nhất (skipCache: true)
      const [resWorkflow, updatedData]: [any, any] = await Promise.all([
        contractsApi
          .getContractStatus({
            ContractId: contractId,
            WorkType: workType,
          })
          .catch((err) => {
            console.warn("Lỗi tải quy trình duyệt hợp đồng:", err?.message || err);
            return null;
          }),
        contractsApi
          .getContracts(
            {
              DisplayMode: workType,
              ContractId: contractId,
            },
            { skipCache: true }
          )
          .catch((err) => {
            console.warn("Lỗi tải thông tin trạng thái hợp đồng mới nhất:", err?.message || err);
            return null;
          }),
      ]);

      if (resWorkflow) {
        const list = extractApiList(resWorkflow) || resWorkflow?.Data || resWorkflow?.data || [];
        setWorkflowData(Array.isArray(list) ? list : []);
      }

      if (updatedData) {
        const list = extractApiList(updatedData);
        const updatedContract =
          list.find((c: any) => Number(c.ContractId) === Number(contractId)) ||
          list[0];

        if (updatedContract) {
          if (updatedContract.StatusCode !== undefined && updatedContract.StatusCode !== null) {
            setCurrentStatusCode(updatedContract.StatusCode);
          }
          if (updatedContract.StatusName) {
            setCurrentStatusName(updatedContract.StatusName);
          }
          const updatedAmount =
            updatedContract.Amount !== undefined && updatedContract.Amount !== null
              ? Number(updatedContract.Amount)
              : undefined;
          if (updatedAmount !== undefined) {
            form.setFieldsValue({ Amount: updatedAmount });
          }
          onUpdateEditingContract?.({
            ...editingContract,
            ...updatedContract,
            ...(updatedAmount !== undefined
              ? { Amount: updatedAmount, ContractedAmount: updatedAmount }
              : {}),
          });
        }
      }

      // Tự động đồng bộ làm mới bảng danh sách bên ngoài
      onRefreshContracts?.();
    } catch (err: any) {
      console.warn("Lỗi cập nhật quy trình duyệt và trạng thái hợp đồng:", err?.message || err);
    } finally {
      setLoadingWorkflow(false);
    }
  };

  const handleOpenWorkflow = () => {
    setIsWorkflowDrawerOpen(true);
    refreshWorkflowAndContractData();
  };

  const {
    isPriceListSectionExpanded,
    setIsPriceListSectionExpanded,
    assignedPriceLists,
    availablePriceLists,
    loadingAvailable,
    searchAssigned,
    setSearchAssigned,
    filteredAssignedPriceLists,
    viewingPriceList,
    setViewingPriceList,
    materialItems,
    loadingMaterials,
    effectiveClientId,
    effectiveSubconOf,
    effectiveContractId,
    fetchAvailableQuotations,
    handleReconcileItems,
    handleDeleteMaterialItem,
    handleUpdateMaterialItem,
    handleRemoveSingleFromContract,
    handleRefreshMaterials,
  } = useContractMaterialsAndPriceLists(open, editingContract, form);

  // Tự động đồng bộ Contract Value (Amount) bằng tổng thành tiền có VAT của chi tiết vật tư khi chưa trình duyệt
  useEffect(() => {
    if (!open || isTaskAssigned) return;
    if (materialItems && materialItems.length > 0) {
      const sumTotalVat = materialItems.reduce((acc, it) => {
        const q = Number(it.Qnty ?? 0);
        const p = Number(it.UnitPrice ?? 0);
        const amt = Number(it.Amount ?? q * p);
        const rawTaxRate = Number(it.TaxRate) || 0;
        const normalizedTaxRate = rawTaxRate > 1 ? rawTaxRate / 100 : rawTaxRate;
        const taxVal =
          it.TaxAmount !== undefined && it.TaxAmount !== null
            ? Number(it.TaxAmount)
            : amt * normalizedTaxRate;
        return acc + amt + taxVal;
      }, 0);

      const roundedTotal = Math.round(sumTotalVat);
      const currentFormAmount = form.getFieldValue("Amount");
      if (currentFormAmount !== roundedTotal) {
        form.setFieldsValue({ Amount: roundedTotal });
        updateEditingContract({ Amount: roundedTotal, ContractedAmount: roundedTotal });
      }
    }
  }, [materialItems, isTaskAssigned, open, form, updateEditingContract]);

  if (!open) return null;

  const hasMaterialsOrPriceLists =
    assignedPriceLists.length > 0 || (materialItems && materialItems.length > 0);
  const isVContractEnabled =
    editingContract?.IsVContract === true ||
    editingContract?.IsVcontract === true ||
    editingContract?.IsVContract === 1 ||
    editingContract?.IsVcontract === 1;

  // Khóa toàn bộ Mục I khi đã trình duyệt hoặc bản nháp đã có bảng giá / vật tư
  const isHeaderLocked = isTaskAssigned || (isEditing && hasMaterialsOrPriceLists);
  // Khóa Hàng 1 (HĐ chủ đầu tư, Đối tượng NCC, Số HĐ NCC, PLHĐ của) khi đang sửa hoặc khi tạo PLHĐ
  const isRow1Locked = isEditing || Boolean(watchedParentContractId);
  const displayedCostCount = costItemsLoaded ? costItems.length : costCount;
  const addendumAmountFromContract =
    editingContract?.AddendumAmount !== undefined && editingContract?.AddendumAmount !== null
      ? Number(editingContract.AddendumAmount)
      : null;
  const adjustmentAmount =
    addendumAmountFromContract !== null
      ? addendumAmountFromContract
      : costItemsLoaded
      ? costItems.reduce((sum, item) => {
          const value = Number(item.totalAmountWithVat ?? item.amount + item.taxAmount);
          return sum + (item.adjustmentType === "deduction" ? -value : value);
        }, 0)
      : isEditing
      ? contractAdjustmentFromApi
      : 0;
  const originalContractAmount = Number(
    watchedContractAmount ?? editingContract?.ContractedAmount ?? editingContract?.Amount ?? 0
  );
  const totalContractAmount =
    adjustmentAmount === null ? null : originalContractAmount + adjustmentAmount;
  const numberLocale = language === "en" ? "en-US" : "vi-VN";
  const formatContractAmount = (value: number | null) =>
    value === null ? "---" : value.toLocaleString(numberLocale);

  return (
    <div
      style={{
        background: "#ffffff",
        padding: "12px 20px",
        minHeight: "100%",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      <Form
        form={form}
        layout="vertical"
        disabled={isHeaderLocked}
        initialValues={{ IsVcontract: false }}
        onFinish={(values) => {
          onFinish({
            ...values,
            IsVcontract: values.IsVcontract ? 1 : 0,
          });
        }}
      >
        <Form.Item name="ClientId" style={{ display: "none" }}>
          <Input />
        </Form.Item>
        <Form.Item name="MainContractId" style={{ display: "none" }}>
          <Input />
        </Form.Item>
        <Form.Item name="ParentContractId" style={{ display: "none" }}>
          <Input />
        </Form.Item>
        <Form.Item name="SourceId" style={{ display: "none" }}>
          <Input />
        </Form.Item>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
            paddingTop: 4,
            paddingBottom: 6,
            borderBottom: "1px solid #dce5e6",
          }}
        >
          <Text strong style={{ fontSize: 13, color: "#008f89", fontWeight: 700, textTransform: "uppercase" }}>
            {t.section.generalInfo}
          </Text>

          <ConfigProvider componentDisabled={false}>
          <Space size={8}>
            {isEditing && isTaskAssigned && (
              <Button
                icon={<IconGitBranch size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={handleOpenWorkflow}
                disabled={false}
                style={{
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  border: "1px solid #dce5e6",
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                }}
              >
                {t.contract.approvalWorkflow}
              </Button>
            )}

            {isEditing &&
              activeStatusCode !== undefined &&
              activeStatusCode !== null &&
              String(activeStatusCode).trim() !== "" &&
              Number(activeStatusCode) === 2 && (
                <Popconfirm
                  title={t.contract.cancelApprovalConfirm}
                  onConfirm={handleCancelApproval}
                  okText={t.common.confirm}
                  cancelText={t.common.cancel}
                  okButtonProps={{ loading: cancellingApproval }}
                >
                  <Button
                    icon={<IconArrowBackUp size={15} strokeWidth={1.8} style={{ color: "#d97706" }} />}
                    loading={cancellingApproval}
                    disabled={false}
                    style={{
                      height: 32,
                      fontSize: 13,
                      fontWeight: 500,
                      borderRadius: 6,
                      border: "1px solid #dce5e6",
                      borderColor: "#dce5e6",
                      background: "#FFFFFF",
                      color: "#334155",
                    }}
                  >
                    {t.contract.cancelApproval}
                  </Button>
                </Popconfirm>
              )}

            {hasContractId && (
              <Button
                icon={<IconCoins size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={() => setIsCostModalOpen(true)}
                disabled={false}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  border: "1px solid #dce5e6",
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                }}
              >
                {language === "en" ? "Cost Adjustments" : "Chi phí điều chỉnh"}
                {displayedCostCount > 0 && (
                  <span
                    style={{
                      background: "#dce5e6",
                      color: "#008f89",
                      borderRadius: 10,
                      padding: "1px 7px",
                      fontSize: 11,
                      fontWeight: 600,
                      marginLeft: 5,
                    }}
                  >
                    {displayedCostCount}
                  </span>
                )}
              </Button>
            )}

            {hasContractId && isVContractEnabled && (
              <Button
                icon={<IconSignature size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={() => setIsVcontractModalOpen(true)}
                disabled={false}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  border: "1px solid #dce5e6",
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                }}
              >
                {language === "en" ? "Digital Signature Info" : "Thông tin Ký số"}
              </Button>
            )}

            {hasContractId && (
              <Button
                icon={<IconPaperclip size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={() => setIsAttachmentModalOpen(true)}
                disabled={false}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  fontSize: 13,
                  fontWeight: 500,
                  height: 32,
                  borderRadius: 6,
                  border: "1px solid #dce5e6",
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                }}
              >
                {t.contract.attachments}
                {attachments.length > 0 && (
                  <span
                    style={{
                      background: "#dce5e6",
                      color: "#008f89",
                      borderRadius: 10,
                      padding: "1px 7px",
                      fontSize: 11,
                      fontWeight: 600,
                      marginLeft: 5,
                    }}
                  >
                    {attachments.length}
                  </span>
                )}
              </Button>
            )}

            {/* Chỉ hiển thị button Xóa khi hợp đồng có StatusCode === 0 (Bản nháp) */}
            {isEditing && isDraft && (
              <Popconfirm
                title={t.contract.deleteContract}
                description={t.common.confirmDelete}
                onConfirm={handleDeleteCurrentContract}
                okText={t.common.delete}
                cancelText={t.common.cancel}
                okButtonProps={{ danger: true, loading: deletingContract }}
              >
                <Button
                  danger
                  icon={<IconTrash size={15} strokeWidth={1.8} />}
                  loading={deletingContract}
                  disabled={false}
                  style={{
                    height: 32,
                    fontSize: 13,
                    fontWeight: 500,
                    borderRadius: 6,
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  {t.common.delete}
                </Button>
              </Popconfirm>
            )}

            {isEditing && !isTaskAssigned && materialItems && materialItems.length > 0 && (
              <Popconfirm
                title={t.contract.submitApprovalConfirm}
                onConfirm={handleSubmitApproval}
                okText={t.common.confirm}
                cancelText={t.common.cancel}
                okButtonProps={{ loading: submittingApproval }}
              >
                <Button
                  type="primary"
                  icon={<IconSend size={15} strokeWidth={1.8} />}
                  loading={submittingApproval}
                  disabled={false}
                  style={{
                    background: "#008f89",
                    borderColor: "#008f89",
                    height: 32,
                    fontSize: 13,
                    fontWeight: 500,
                    borderRadius: 6,
                    color: "#FFFFFF",
                    boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                  }}
                >
                  {t.contract.submitApproval}
                </Button>
              </Popconfirm>
            )}

            {!isHeaderLocked && (
              <Button
                type="primary"
                icon={<IconDeviceFloppy size={16} strokeWidth={2} />}
                loading={submitting}
                disabled={false}
                onClick={() => form.submit()}
                style={{
                  background: "#008f89",
                  borderColor: "#008f89",
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  color: "#FFFFFF",
                  boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                }}
              >
                {isEditing ? t.contract.updateContract : t.contract.saveContract}
              </Button>
            )}

            <Button
              icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
              onClick={onClose}
              disabled={false}
              style={{
                height: 32,
                fontSize: 13,
                fontWeight: 500,
                borderRadius: 6,
                border: "1px solid #dce5e6",
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
              }}
            >
              {t.common.close}
            </Button>
          </Space>
          </ConfigProvider>
        </div>

        <div className="erp-general-info-card">
          {/* Hàng 1: 4 Cột */}
          <Row gutter={[0, 0]} align="middle">
            {/* Cột 1: HĐ chủ đầu tư */}
            <Col span={6} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.mainContract} {!isRow1Locked && <span style={{ color: "#ff4d4f" }}>*</span>}
              </span>
              <div
                onClick={!isRow1Locked ? onOpenMainContractLov : undefined}
                className="erp-info-value mono"
                style={{
                  cursor: isRow1Locked ? "default" : "pointer",
                  color: selectedMainContractDisplay ? "#1e293b" : "#94A3B8",
                  justifyContent: "space-between",
                }}
                title={selectedMainContractDisplay}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedMainContractDisplay || t.contract.selectMainContract}
                </span>
                {!isRow1Locked && selectedMainContractDisplay && (
                  <IconCircleX
                    size={14}
                    strokeWidth={1.8}
                    style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearMainContract();
                    }}
                  />
                )}
              </div>
            </Col>

            {/* Cột 2: Đối tượng (NCC) */}
            <Col span={8} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.vendor} {!isRow1Locked && <span style={{ color: "#ff4d4f" }}>*</span>}
              </span>
              <div
                onClick={!isRow1Locked ? onOpenClientLov : undefined}
                className="erp-info-value"
                style={{
                  cursor: isRow1Locked ? "default" : "pointer",
                  color: selectedClientDisplay ? "#1e293b" : "#94A3B8",
                  justifyContent: "space-between",
                }}
                title={selectedClientDisplay}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedClientDisplay || t.contract.selectVendor}
                </span>
                {!isRow1Locked && selectedClientDisplay && (
                  <IconCircleX
                    size={14}
                    strokeWidth={1.8}
                    style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearClient();
                    }}
                  />
                )}
              </div>
            </Col>

            {/* Cột 3: Số hợp đồng NCC */}
            <Col span={5} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.code}
              </span>
              <Form.Item name="ContractCode" style={{ margin: 0 }}>
                <Input
                  variant="borderless"
                  disabled={isRow1Locked || isHeaderLocked}
                  placeholder={isEditing ? "" : language === "en" ? "(Auto-generated)" : "(Tự động tạo)"}
                  style={{
                    padding: 0,
                    fontWeight: 400,
                    fontSize: 12.5,
                    lineHeight: "16px",
                    color: "#1e293b",
                    fontFamily: "monospace",
                  }}
                />
              </Form.Item>
            </Col>

            {/* Cột 4: PLHĐ của */}
            <Col span={5} className="erp-info-cell" style={{ borderRight: "none" }}>
              <span className="erp-info-label">
                {t.contract.addendumOf}
              </span>
              <Form.Item name="ParentContractCode" style={{ margin: 0 }}>
                <Input
                  variant="borderless"
                  disabled={isRow1Locked}
                  placeholder={isRow1Locked ? "" : t.contract.originalContractPlaceholder}
                  allowClear={!isRow1Locked}
                  style={{ padding: 0, fontWeight: 400, fontSize: 12.5, lineHeight: "16px", color: "#1e293b" }}
                  onChange={(e) => {
                    if (!isRow1Locked && !e.target.value) {
                      form.setFieldsValue({ ParentContractId: undefined });
                    }
                  }}
                />
              </Form.Item>
            </Col>

          </Row>

          <div className="erp-info-divider" />

          {/* Hàng 2: Ngày ký | Ngày bắt đầu | Ngày kết thúc | Điều khoản | Loại tiền | Loại HĐ */}
          <Row gutter={[0, 0]} align="middle">
            {/* Cột 1: Ngày ký */}
            <Col span={4} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.signDate}
              </span>
              <Form.Item name="SignDate" style={{ margin: 0 }}>
                <DatePicker
                  variant="borderless"
                  format="DD/MM/YYYY"
                  placeholder="DD/MM/YYYY"
                  style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                />
              </Form.Item>
            </Col>

            {/* Cột 2: Ngày bắt đầu */}
            <Col span={4} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.startDate}
              </span>
              <Form.Item name="FromDate" style={{ margin: 0 }}>
                <DatePicker
                  variant="borderless"
                  format="DD/MM/YYYY"
                  placeholder="DD/MM/YYYY"
                  style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                />
              </Form.Item>
            </Col>

            {/* Cột 3: Ngày kết thúc */}
            <Col span={4} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.endDate}
              </span>
              <Form.Item name="ToDate" style={{ margin: 0 }}>
                <DatePicker
                  variant="borderless"
                  format="DD/MM/YYYY"
                  placeholder="DD/MM/YYYY"
                  allowClear
                  style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                />
              </Form.Item>
            </Col>

            {/* Cột 4: Điều khoản TT */}
            <Col span={8} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.paymentTerm}
              </span>
              <Form.Item name="PayTerms" style={{ margin: 0 }}>
                <PaymentTermSelect
                  disabled={isHeaderLocked}
                  placeholder={t.contract.selectPaymentTerm}
                />
              </Form.Item>
            </Col>

            {/* Loại tiền */}
            <Col span={2} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.currency}
              </span>
              <Form.Item name="Currency" style={{ margin: 0 }}>
                <Select
                  variant="borderless"
                  suffixIcon={<IconChevronDown size={13} strokeWidth={1.8} style={{ color: "#94a3b8" }} />}
                  style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                  options={[
                    { value: "VND", label: "VND" },
                    { value: "USD", label: "USD" },
                  ]}
                />
              </Form.Item>
            </Col>

            {/* Loại HĐ */}
            <Col span={2} className="erp-info-cell" style={{ borderRight: "none" }}>
              <span className="erp-info-label">
                {t.contract.contractCategory} <span style={{ color: "#ff4d4f" }}>*</span>
              </span>
              <Form.Item
                name="S_Type"
                style={{ margin: 0 }}
                rules={[{ required: true, message: t.contract.contractCategoryRequired }]}
              >
                <Select
                  variant="borderless"
                  allowClear
                  suffixIcon={<IconChevronDown size={13} strokeWidth={1.8} style={{ color: "#94a3b8" }} />}
                  placeholder={t.contract.contractCategory}
                  style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                  options={[
                    { value: "XD", label: "XD" },
                    { value: "MEP", label: "MEP" },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <div className="erp-info-divider" />

          {/* Hàng 3: Diễn giải hợp đồng | Giá trị hợp đồng | Trạng thái | E-Contract */}
          <Row gutter={[0, 0]} align="middle">
            {/* Diễn giải hợp đồng */}
            <Col span={9} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.description} <span style={{ color: "#ff4d4f" }}>*</span>
              </span>
              <Form.Item
                name="Description"
                style={{ margin: 0 }}
                rules={[{ required: true, message: t.contract.descriptionRequired }]}
              >
                <Input
                  variant="borderless"
                  placeholder={t.contract.descriptionPlaceholder}
                  style={{ padding: 0, fontWeight: 400, fontSize: 12.5, lineHeight: "16px", color: "#1e293b" }}
                />
              </Form.Item>
            </Col>

            {/* GT Hợp đồng gốc */}
            <Col span={3} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.originalAmount}
              </span>
              <Form.Item name="Amount" style={{ margin: 0 }}>
                <InputNumber
                  variant="borderless"
                  className="erp-amount-input"
                  style={{ padding: 0, width: "100%", fontWeight: 700, fontSize: 12.5, color: "#008f89" }}
                  min={0}
                  placeholder="0"
                  formatter={(val) => String(val || "").replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                  parser={(val) => Number(val ? val.replace(/\$\s?|(,*)/g, "") : 0) as any}
                />
              </Form.Item>
            </Col>

            {/* GT Điều chỉnh */}
            <Col span={3} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.adjustmentAmount}
              </span>
              <div
                className="erp-info-value"
                style={{ color: adjustmentAmount !== null && adjustmentAmount < 0 ? "#dc2626" : "#1e293b" }}
              >
                {formatContractAmount(adjustmentAmount)}
              </div>
            </Col>

            {/* Tổng GT Hợp đồng */}
            <Col span={3} className="erp-info-cell">
              <span className="erp-info-label">
                {t.contract.totalContractAmount}
              </span>
              <div className="erp-info-value" style={{ color: "#008f89", fontWeight: 700 }}>
                {formatContractAmount(totalContractAmount)}
              </div>
            </Col>

            {/* Cột 3: Trạng thái */}
            <Col span={3} className="erp-info-cell">
              <span className="erp-info-label">
                {t.table.status}
              </span>
              <div style={{ display: "flex", alignItems: "center", height: 22 }}>
                <ApprovalBadge
                  val={currentStatusName ?? editingContract?.StatusName ?? editingContract?.Status ?? (isDraft ? "Draft" : "Chờ duyệt")}
                  record={editingContract}
                />
              </div>
            </Col>

            {/* Cột 4: E-Contract (Type) */}
            <Col span={3} className="erp-info-cell" style={{ borderRight: "none" }}>
              <span className="erp-info-label">
                {t.contract.contractType}
              </span>
              <Form.Item
                name="IsVcontract"
                valuePropName="checked"
                style={{ margin: 0, minHeight: 18, display: "flex", alignItems: "center" }}
              >
                <Checkbox>
                  <span style={{ color: "#008f89", fontSize: 12, fontWeight: 500 }}>
                    {t.contract.vcontract}
                  </span>
                </Checkbox>
              </Form.Item>
            </Col>

          </Row>
        </div>
      </Form>

      {/* SECTION II: CHI TIẾT VẬT TƯ */}
      <ContractPriceListsSection
        isPriceListSectionExpanded={isPriceListSectionExpanded}
        setIsPriceListSectionExpanded={setIsPriceListSectionExpanded}
        searchAssigned={searchAssigned}
        setSearchAssigned={setSearchAssigned}
        filteredAssignedPriceLists={filteredAssignedPriceLists}
        availablePriceLists={availablePriceLists}
        loadingAvailable={loadingAvailable}
        effectiveClientId={effectiveClientId}
        effectiveSubconOf={effectiveSubconOf}
        effectiveContractId={effectiveContractId}
        contractDescription={
          editingContract?.Description ||
          watchedContractDescription ||
          formInitialValues?.Description ||
          ""
        }
        fetchAvailableQuotations={fetchAvailableQuotations}
        handleReconcileItems={handleReconcileItems}
        handleRemoveSingle={handleRemoveSingleFromContract}
        viewingPriceList={viewingPriceList}
        setViewingPriceList={setViewingPriceList}
        isEditing={isEditing}
        isTaskAssigned={isTaskAssigned}
        materialItems={materialItems}
        loadingMaterials={loadingMaterials}
        onDeleteMaterialItem={handleDeleteMaterialItem}
        onUpdateMaterialItem={handleUpdateMaterialItem}
        onRefreshMaterials={handleRefreshMaterials}
      />

      {/* POPUP MODAL CHI PHÍ ĐIỀU CHỈNH HỢP ĐỒNG */}
      <ContractCostModal
        open={isCostModalOpen}
        onCancel={() => setIsCostModalOpen(false)}
        contract={editingContract}
        mainContractId={effectiveSubconOf}
        costItems={costItems}
        onChangeCostItems={handleChangeCostItems}
      />

      {/* POPUP MODAL TỆP ĐÍNH KÈM */}
      <ContractAttachmentsModal
        open={isAttachmentModalOpen}
        onCancel={() => setIsAttachmentModalOpen(false)}
        attachments={attachments}
        onUploadAttachment={onUploadAttachment}
        onDeleteAttachment={onDeleteAttachment}
        onToggleClientDoc={onToggleClientDoc}
      />

      {/* POPUP DRAWER QUY TRÌNH DUYỆT */}
      <ContractWorkflowDrawer
        open={isWorkflowDrawerOpen}
        onClose={() => {
          setIsWorkflowDrawerOpen(false);
          refreshWorkflowAndContractData();
        }}
        contract={editingContract}
        workflowData={workflowData}
        loading={loadingWorkflow}
        onRefresh={refreshWorkflowAndContractData}
      />

      {/* POPUP MODAL THÔNG TIN KÝ SỐ VCONTRACT */}
      <ContractVcontractInfoModal
        open={isVcontractModalOpen}
        requestCode={editingContract?.RequestCode || editingContract?.ContractCode}
        onClose={() => setIsVcontractModalOpen(false)}
      />
    </div>
  );
}