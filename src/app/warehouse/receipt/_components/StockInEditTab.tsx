"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  App,
  Form,
  Button,
  Select,
  DatePicker,
  Input,
  Table,
  Space,
  Typography,
  Row,
  Col,
  Tooltip,
  Popconfirm,
} from "antd";
import type { ColumnType } from "antd/es/table";
import {
  IconDeviceFloppy,
  IconRefresh,
  IconScale,
  IconTrash,
  IconSend,
  IconArrowBackUp,
  IconX,
} from "@tabler/icons-react";
import ActionIconButton from "@/components/common/ActionIconButton";
import dayjs from "dayjs";
import {
  StockInReceipt,
  StockItemDetail,
} from "../../types";
import { warehouseApi } from "../../api";
import { useAuth } from "@/lib/auth-context";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ErpDetailCard from "@/components/common/ErpDetailCard";
import ApprovalBadge, { renderApprovalBadge } from "@/components/common/ApprovalBadge";
import UnconfirmTransactionButton from "../../_components/UnconfirmTransactionButton";
import StockInReconcileModal from "./StockInReconcileModal";
import StockInItemEditDrawer from "./StockInItemEditDrawer";
import { extractApiList } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";

const { Text } = Typography;

interface StockInEditTabProps {
  open: boolean;
  onClose: () => void;
  editingReceipt: StockInReceipt | null;
  onSave: (data: StockInReceipt) => void | Promise<void>;
  onDeleteReceipt?: (record: StockInReceipt) => void | Promise<void>;
  deleting?: boolean;
  onFetchWorkflow?: (item: StockItemDetail) => void;
  items: StockItemDetail[];
  setItems: React.Dispatch<React.SetStateAction<StockItemDetail[]>>;
  loadingItems: boolean;
  onRefreshItems?: () => void;
  onUpdateEditingReceipt?: (updated: StockInReceipt) => void;
}

export default function StockInEditTab({
  open,
  onClose,
  editingReceipt,
  onSave,
  onDeleteReceipt,
  deleting,
  onFetchWorkflow,
  items,
  setItems,
  loadingItems,
  onRefreshItems,
  onUpdateEditingReceipt,
}: StockInEditTabProps) {
  const { t, language } = useTranslation();
  const { message } = App.useApp();
  const { user } = useAuth();
  const currentUserLogin = user?.LogIn || "";
  const [form] = Form.useForm();
  const [warehouseList, setWarehouseList] = useState<any[]>([]);

  useEffect(() => {
    if (!open) return;
    warehouseApi
      .getWarehouseList({ PageNum: 1, PageSize: 100 })
      .then((res) => {
        setWarehouseList(extractApiList<any>(res));
      })
      .catch((err) => {
        console.warn("Không thể tải danh sách kho:", err);
      });
  }, [open]);
  const isEditing = Boolean(editingReceipt);
  const [submitting, setSubmitting] = useState(false);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [cancellingApproval, setCancellingApproval] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isPendingApproval = useMemo(() => {
    if (!editingReceipt) return false;
    const rawStatus =
      editingReceipt.Status !== undefined && editingReceipt.Status !== null && editingReceipt.Status !== ""
        ? editingReceipt.Status
        : editingReceipt.StatusCode !== undefined && editingReceipt.StatusCode !== null && editingReceipt.StatusCode !== ""
        ? editingReceipt.StatusCode
        : editingReceipt.ApprovalStatus !== undefined && editingReceipt.ApprovalStatus !== null && editingReceipt.ApprovalStatus !== ""
        ? editingReceipt.ApprovalStatus
        : editingReceipt.status;
    return rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim() !== "" && Number(rawStatus) === 2;
  }, [editingReceipt]);

  const isApprovalStatusZero = useMemo(() => {
    if (!editingReceipt) return true;

    const rawStatus =
      editingReceipt.ApprovalStatus !== undefined && editingReceipt.ApprovalStatus !== null && editingReceipt.ApprovalStatus !== ""
        ? editingReceipt.ApprovalStatus
        : editingReceipt.Status !== undefined && editingReceipt.Status !== null && editingReceipt.Status !== ""
        ? editingReceipt.Status
        : editingReceipt.StatusCode !== undefined && editingReceipt.StatusCode !== null && editingReceipt.StatusCode !== ""
        ? editingReceipt.StatusCode
        : editingReceipt.status;

    if (rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim() !== "" && !isNaN(Number(rawStatus))) {
      return Number(rawStatus) === 0;
    }

    const str = String(
      editingReceipt.StatusName ||
      editingReceipt.ApprovalStatusName ||
      (typeof rawStatus === "string" ? rawStatus : "") ||
      ""
    ).trim().toLowerCase();

    return str === "draft" || str === "đang lập" || str === "dang lap";
  }, [editingReceipt]);

  const handleSubmitApproval = async () => {
    const rawId =
      editingReceipt?.TransactionId ??
      editingReceipt?.Id ??
      (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : undefined);

    if (!rawId) {
      message.error("Không tìm thấy TransactionId để trình duyệt phiếu nhập.");
      return;
    }

    if (!items || items.length === 0) {
      message.warning("Phiếu nhập kho chưa có chi tiết vật tư để trình duyệt.");
      return;
    }

    try {
      setSubmittingApproval(true);
      const res: any = await warehouseApi.submitInventoryApproval({
        TransactionId: Number(rawId),
      });

      if (res?.Success === false) {
        message.error(res?.Message || "Trình duyệt phiếu nhập kho thất bại!");
        return;
      }

      message.success(
        res?.Message || "Trình duyệt phiếu kho thành công! Trạng thái chuyển sang Chờ duyệt."
      );

      const approvalStatus = res?.Data?.ApprovalStatus ?? res?.Data?.Status ?? 2;
      const approvalStatusName =
        res?.Data?.ApprovalStatusName ?? res?.Data?.StatusName ?? "Chờ duyệt";
      const status = res?.Data?.Status ?? approvalStatus;
      const statusName = res?.Data?.StatusName ?? approvalStatusName;

      const updatedReceipt: StockInReceipt = {
        ...editingReceipt!,
        status: Number(status) === 2 ? "PENDING" : String(status),
        ApprovalStatus: approvalStatus,
        ApprovalStatusName: approvalStatusName,
        Status: status,
        StatusName: statusName,
        StatusCode: String(status),
      };

      if (onUpdateEditingReceipt) {
        onUpdateEditingReceipt(updatedReceipt);
      }
    } catch (err: any) {
      console.warn("Lỗi trình duyệt phiếu nhập kho:", err instanceof Error ? err.message : err);
      message.error(err?.message || "Trình duyệt phiếu kho thất bại!");
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleCancelApproval = async () => {
    const rawId =
      editingReceipt?.TransactionId ??
      editingReceipt?.Id ??
      (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : undefined);

    if (!rawId) {
      message.error("Không tìm thấy TransactionId để gỡ trình duyệt phiếu nhập.");
      return;
    }

    try {
      setCancellingApproval(true);
      const res: any = await warehouseApi.submitInventoryApproval(
        { TransactionId: Number(rawId) },
        "cancel_approval"
      );

      if (res?.Success === false || res?.Success === "false") {
        message.error(res?.Message || "Gỡ trình duyệt phiếu nhập kho thất bại!");
        return;
      }

      message.success(
        res?.Message || "Đã gỡ trình duyệt phiếu nhập kho thành công! Trạng thái chuyển về Đang lập."
      );

      const approvalStatus = res?.Data?.ApprovalStatus ?? 0;
      const approvalStatusName = res?.Data?.ApprovalStatusName ?? "Đang lập";
      const status = res?.Data?.Status ?? 0;
      const statusName = res?.Data?.StatusName ?? "Đang lập";

      const updatedReceipt: StockInReceipt = {
        ...editingReceipt!,
        ApprovalStatus: approvalStatus,
        ApprovalStatusName: approvalStatusName,
        Status: status,
        StatusName: statusName,
        StatusCode: String(status),
      };

      if (onUpdateEditingReceipt) {
        onUpdateEditingReceipt(updatedReceipt);
      }
    } catch (err: any) {
      console.warn("Lỗi gỡ trình duyệt phiếu nhập kho:", err instanceof Error ? err.message : err);
      message.error(err?.message || "Gỡ trình duyệt phiếu nhập kho thất bại!");
    } finally {
      setCancellingApproval(false);
    }
  };

  const [unconfirming, setUnconfirming] = useState(false);

  const handleUnconfirm = async () => {
    const rawId =
      editingReceipt?.TransactionId ??
      editingReceipt?.Id ??
      (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : undefined);

    if (!rawId) {
      message.error("Không tìm thấy TransactionId để gỡ xác nhận phiếu nhập.");
      return;
    }

    try {
      setUnconfirming(true);
      const res: any = await warehouseApi.unconfirmInventoryApproval({
        TransactionId: Number(rawId),
      });

      if (res?.Success === false || String(res?.Success).toLowerCase() === "false") {
        message.error(res?.Message || "Gỡ xác nhận phiếu nhập kho thất bại!");
        return;
      }

      message.success(
        res?.Message || "Đã gỡ xác nhận phiếu nhập kho! Trạng thái chuyển về Đang lập."
      );

      const updatedReceipt: StockInReceipt = {
        ...editingReceipt!,
        ApprovalStatus: 0,
        ApprovalStatusName: "Đang lập",
        Status: 0,
        StatusName: "Đang lập",
        StatusCode: "0",
        status: "DRAFT",
      };

      if (onUpdateEditingReceipt) {
        onUpdateEditingReceipt(updatedReceipt);
      }
      if (onRefreshItems) {
        onRefreshItems();
      }
    } catch (err: any) {
      console.warn("Lỗi gỡ xác nhận phiếu nhập kho:", err instanceof Error ? err.message : err);
      message.error(err?.message || "Gỡ xác nhận phiếu nhập kho thất bại!");
    } finally {
      setUnconfirming(false);
    }
  };

  // --- Modal Đối chiếu đơn hàng PO ---
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);

  // --- Drawer Chỉnh sửa dòng vật tư nhập kho ---
  const [editingItem, setEditingItem] = useState<StockItemDetail | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);

  // Nếu phiếu nhập đã có chi tiết hoặc không còn trạng thái Đang lập thì khóa thông tin header
  const isHeaderReadOnly = isEditing && !isApprovalStatusZero;
  const isHeaderDisabled = Boolean(
    isHeaderReadOnly ||
    (items && items.length > 0) ||
    (editingReceipt?.items && editingReceipt.items.length > 0)
  );

  const warehouseOptions = useMemo(() => {
    const list = warehouseList.map((w: any) => {
      const id = w.WarehouseId ?? w.Id ?? w.id;
      const code = w.WarehouseCode || w.Code || "";
      const name = w.WarehouseName || w.Name || w.name || `Kho #${id}`;
      return {
        value: id,
        label: code ? `${code} - ${name}` : name,
      };
    });
    if (
      editingReceipt?.WarehouseId &&
      !list.some((o) => String(o.value) === String(editingReceipt.WarehouseId))
    ) {
      list.unshift({
        value: editingReceipt.WarehouseId as any,
        label: editingReceipt.WarehouseName || `Kho #${editingReceipt.WarehouseId}`,
      });
    }
    return list;
  }, [warehouseList, editingReceipt]);

  useEffect(() => {
    if (open) {
      if (editingReceipt) {
        const rDate = editingReceipt.receiptDate || editingReceipt.DocDate;
        form.setFieldsValue({
          receiptCode: editingReceipt.receiptCode || editingReceipt.DocCode,
          receiptDate: rDate ? dayjs(rDate) : dayjs(),
          receiptType:
            editingReceipt.receiptType ||
            (editingReceipt.SubType === "Purchase" ? "PO" : editingReceipt.SubType || "PO"),
          poCode: editingReceipt.poCode || editingReceipt.ReferenceNo,
          vendorName:
            editingReceipt.VenName ||
            editingReceipt.venname ||
            editingReceipt.vendorName,
          contractCode: editingReceipt.ContractCode || editingReceipt.contractCode,
          warehouseId: editingReceipt.warehouseId || editingReceipt.WarehouseId,
          invoiceNo: editingReceipt.invoiceNo,
          deliverer: editingReceipt.deliverer,
          receiver: editingReceipt.receiver,
          description: editingReceipt.description || editingReceipt.Description,
          status: editingReceipt.StatusName || editingReceipt.StatusCode || editingReceipt.status || "Chưa nhập kho",
        });
      } else {
        form.resetFields();
        const autoCode = `PNK-${dayjs().format("YYYY-MM")}/${String(Math.floor(Math.random() * 900) + 100)}`;
        form.setFieldsValue({
          receiptCode: autoCode,
          receiptDate: dayjs(),
          receiptType: "PO",
          warehouseId: undefined,
          status: "Chưa nhập kho",
          receiver: currentUserLogin,
        });
      }
    }
  }, [open, editingReceipt, form, currentUserLogin]);

  const handleOptimisticUpdateItem = (itemId: string, updatedFields: Partial<StockItemDetail>) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, ...updatedFields } : it))
    );
  };

  const handleDeleteItem = useCallback(async (record: StockItemDetail) => {
    const rawSubId =
      record.SubmissionId !== undefined && record.SubmissionId !== null
        ? record.SubmissionId
        : record.LocalId !== undefined && record.LocalId !== null
        ? record.LocalId
        : !isNaN(Number(record.id))
        ? Number(record.id)
        : null;

    if (rawSubId) {
      const subId = !isNaN(Number(rawSubId)) ? Number(rawSubId) : rawSubId;
      setDeletingId(record.id);
      try {
        await warehouseApi.deleteInventorySubmission(subId);
        message.success("Xóa dòng vật tư thành công!");
        setItems((prev) => prev.filter((i) => i.id !== record.id));
        if (onRefreshItems) {
          onRefreshItems();
        }
      } catch (err: any) {
        console.warn("Lỗi xóa dòng vật tư:", err instanceof Error ? err.message : err);
        message.error(err?.message || "Xóa dòng vật tư không thành công");
      } finally {
        setDeletingId(null);
      }
    } else {
      setItems((prev) => prev.filter((i) => i.id !== record.id));
      message.success("Đã xóa dòng vật tư!");
    }
  }, [message, onRefreshItems, setItems]);

  const normalizeTaxRate = (raw: any) => {
    const n = raw !== undefined && raw !== null && raw !== "" ? Number(raw) : 0;
    return n > 1 ? n / 100 : n;
  };
  const numLocale = language === "en" ? "en-US" : "vi-VN";

  const totalQty = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.Qnty ?? i.actualQty) || 0), 0),
    [items]
  );
  const totalAmount = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.Amount ?? i.totalPrice) || 0), 0),
    [items]
  );
  const totalTaxAmount = useMemo(
    () =>
      items.reduce((sum, i) => {
        const rawAmount = Number(i.Amount ?? i.totalPrice ?? (Number(i.UnitPrice || 0) * Number(i.Qnty || 0)));
        const taxRate = normalizeTaxRate(i.TaxRate);
        const taxVal =
          i.TaxAmount !== undefined && i.TaxAmount !== null && String(i.TaxAmount) !== ""
            ? Number(i.TaxAmount)
            : rawAmount * taxRate;
        return sum + taxVal;
      }, 0),
    [items]
  );

  const handleSubmit = async (values: any) => {
    if (!isEditing && items.length === 0) {
      message.error("Vui lòng thêm ít nhất một mặt hàng nhập kho!");
      return;
    }
    const selectedWh = warehouseList.find(
      (w: any) => String(w.WarehouseId ?? w.Id ?? w.id) === String(values.warehouseId)
    );
    const receiptData: StockInReceipt = {
      id: editingReceipt?.id || `receipt_${Date.now()}`,
      receiptCode: values.receiptCode || editingReceipt?.receiptCode || editingReceipt?.DocCode,
      receiptDate: values.receiptDate
        ? values.receiptDate.format("YYYY-MM-DD")
        : (editingReceipt?.receiptDate || editingReceipt?.DocDate || dayjs().format("YYYY-MM-DD")),
      receiptType: values.receiptType || editingReceipt?.receiptType || "PO",
      poCode: values.poCode || editingReceipt?.poCode || editingReceipt?.ReferenceNo,
      vendorName: values.vendorName || editingReceipt?.VenName || editingReceipt?.vendorName || "",
      contractCode: values.contractCode || editingReceipt?.ContractCode || editingReceipt?.contractCode,
      warehouseId: values.warehouseId || editingReceipt?.warehouseId || editingReceipt?.WarehouseId || "",
      warehouseName:
        selectedWh?.WarehouseName || selectedWh?.Name || selectedWh?.name || editingReceipt?.WarehouseName || "",
      invoiceNo: editingReceipt?.invoiceNo,
      deliverer: editingReceipt?.deliverer || "",
      receiver: editingReceipt?.receiver || currentUserLogin,
      description: values.description || editingReceipt?.description || editingReceipt?.Description || "",
      status: values.status || editingReceipt?.StatusName || editingReceipt?.StatusCode || editingReceipt?.status || "Chưa nhập kho",
      totalQty,
      totalAmount,
      items,
      createdBy: editingReceipt?.createdBy || currentUserLogin,
      createdDate: editingReceipt?.createdDate || dayjs().format("YYYY-MM-DD HH:mm"),
    };
    try {
      setSubmitting(true);
      await onSave(receiptData);
    } catch (err) {
      console.warn("Lỗi khi lưu phiếu nhập kho:", err instanceof Error ? err.message : err);
    } finally {
      setSubmitting(false);
    }
  };

  // Danh sách Orgcode (Approved Budget) lấy theo SubconOf của get-inventory-transaction
  // Không gọi tự động khi vào chi tiết phiếu nhập; chỉ gọi khi chọn button Đối chiếu Đơn hàng
  const [budgetList, setBudgetList] = useState<any[]>([]);
  const [loadingBudgetList, setLoadingBudgetList] = useState(false);

  useEffect(() => {
    if (!open) {
      setBudgetList([]);
    }
  }, [open, editingReceipt]);

  const fetchApprovedBudgetList = useCallback(async (overrideSubconOf?: number | string) => {
    const subconOf =
      overrideSubconOf ??
      editingReceipt?.SubconOf ??
      (editingReceipt as any)?.subconof ??
      (editingReceipt as any)?.SubConOf ??
      items.find((i) => i.SubconOf)?.SubconOf;

    if (!subconOf) {
      return [];
    }

    setLoadingBudgetList(true);
    try {
      const res = await warehouseApi.getApprovedBudgetList({
        ContractId: !isNaN(Number(subconOf)) ? Number(subconOf) : subconOf,
        PageNum: 1,
        PageSize: 1000,
      });
      const list = extractApiList<any>(res);
      setBudgetList(list);
      return list;
    } catch (err) {
      console.warn("Lỗi tải approved budget list trong StockInEditTab:", err);
      return [];
    } finally {
      setLoadingBudgetList(false);
    }
  }, [editingReceipt, items]);

  const handleOpenEditItem = useCallback((record: StockItemDetail) => {
    setEditingItem(record);
    if (!budgetList || budgetList.length === 0) {
      fetchApprovedBudgetList();
    }
    setIsItemModalOpen(true);
  }, [budgetList, fetchApprovedBudgetList]);

  // Cấu hình các cột chi tiết vật tư nhập kho format chuẩn giống Đơn hàng
  const baseColumns: (ColumnType<StockItemDetail> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: t("table.stt"),
        key: "stt",
        width: 42,
        align: "center",
        cannotHide: true,
        render: (_, __, index) => index + 1,
      },
      {
        title: "OrgCode",
        dataIndex: "Orgcode",
        key: "OrgCode",
        width: 100,
        render: (val: any, record: any) => {
          const raw = String(
            val || record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          let orgCode = "";
          if (raw.includes(" - ")) {
            orgCode = raw.split(" - ")[0].trim();
          } else {
            orgCode = raw;
          }
          if (!orgCode) return <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>;
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: "#1e293b",
                fontSize: 12.5,
              }}
            >
              {orgCode}
            </span>
          );
        },
      },
      {
        title: "OrgName",
        dataIndex: "OrgName",
        key: "OrgName",
        width: 160,
        render: (val: any, record: any) => {
          const raw = String(
            record.Orgcode || record.OrgCode || record.WBS || record.Wbs || ""
          ).trim();
          let orgName = val || record.OrgName || record.Orgname || record.BudgetDescription || "";
          let orgCode = "";

          if (raw.includes(" - ")) {
            const parts = raw.split(" - ");
            orgCode = parts[0].trim();
            if (!orgName) {
              orgName = parts.slice(1).join(" - ").trim();
            }
          } else {
            orgCode = raw;
          }

          if (!orgName && orgCode && budgetList && budgetList.length > 0) {
            const matched = budgetList.find((b: any) => {
              const code = String(b.OrgCode || b.Orgcode || b.WBS || "").trim();
              return code.toLowerCase() === orgCode.toLowerCase();
            });
            if (matched) {
              orgName = (matched.Description || matched.ItemName || matched.OrgName || matched.Orgname || "").trim();
            }
          }

          if (!orgName) return <span style={{ color: "#94A3B8", fontSize: 12.5 }}>---</span>;

          return (
            <span style={{ color: "#123443", fontSize: 12.5 }} title={orgName}>
              {orgName}
            </span>
          );
        },
      },
      {
        title: t("table.itemCode") || "Item Code",
        dataIndex: "SystemCode",
        key: "SystemCode",
        width: 120,
        render: (val: any, record: any) => {
          const sCode = val || record.SystemCode || record.itemCode || "";
          return (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                color: sCode ? "#1e293b" : "#94A3B8",
                fontSize: 12.5,
              }}
            >
              {sCode || "---"}
            </span>
          );
        },
      },
      {
        title: t("table.itemName") || "Item Name",
        dataIndex: "Description",
        key: "Description",
        width: 220,
        render: (val: any, record: any) => {
          const desc = val || record.Description || record.itemName || "";
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }} title={desc}>
              {desc || "---"}
            </span>
          );
        },
      },
      {
        title: t("table.unit"),
        dataIndex: "Unit",
        key: "Unit",
        width: 55,
        align: "center",
        render: (val, record) => <Text style={{ color: "#262626", fontSize: 12 }}>{val || record.unit || "---"}</Text>,
      },
      {
        title: t("table.qty"),
        dataIndex: "Qnty",
        key: "Qnty",
        width: 75,
        align: "right",
        render: (val, r) => {
          const q = val !== undefined ? val : r.actualQty;
          return (
            <Text style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(q || 0).toLocaleString(numLocale)}
            </Text>
          );
        },
      },
      {
        title: t("table.unitPrice"),
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        width: 95,
        align: "right",
        render: (val, r) => {
          const p = val !== undefined ? val : r.unitPrice;
          return (
            <Text style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(p || 0).toLocaleString(numLocale)}
            </Text>
          );
        },
      },
      {
        title: t("table.amount"),
        dataIndex: "Amount",
        key: "Amount",
        width: 105,
        align: "right",
        render: (val, r) => {
          const a =
            val !== undefined
              ? val
              : r.totalPrice !== undefined
              ? r.totalPrice
              : Number(r.Qnty ?? r.actualQty ?? 0) * Number(r.UnitPrice ?? r.unitPrice ?? 0);
          return (
            <Text style={{ color: "#123443", fontSize: 12.5 }}>
              {Number(a || 0).toLocaleString(numLocale)}
            </Text>
          );
        },
      },
      {
        title: t("table.vat"),
        dataIndex: "TaxAmount",
        key: "TaxAmount",
        width: 85,
        align: "right",
        render: (val, r) => {
          const rawAmount = Number(r.Amount ?? r.totalPrice ?? (Number(r.UnitPrice || 0) * Number(r.Qnty || 0)));
          const taxRate = normalizeTaxRate(r.TaxRate);
          const taxVal =
            val !== undefined && val !== null && val !== ""
              ? Number(val)
              : rawAmount * taxRate;
          return <Text style={{ color: "#123443", fontSize: 12.5 }}>{taxVal.toLocaleString(numLocale)}</Text>;
        },
      },
      {
        title: t("table.totalVat"),
        key: "totalWithVat",
        width: 110,
        align: "right",
        render: (_, r) => {
          const rawAmount = Number(r.Amount ?? r.totalPrice ?? (Number(r.UnitPrice || 0) * Number(r.Qnty || 0)));
          const taxRate = normalizeTaxRate(r.TaxRate);
          const taxVal =
            r.TaxAmount !== undefined && r.TaxAmount !== null && String(r.TaxAmount) !== ""
              ? Number(r.TaxAmount)
              : rawAmount * taxRate;
          const totalWithVat = rawAmount + taxVal;
          return (
            <Text style={{ color: "#123443", fontSize: 12.5 }}>
              {totalWithVat.toLocaleString(numLocale)}
            </Text>
          );
        },
      },
      {
        title: t("table.remarks") || "Remarks",
        dataIndex: "Remarks",
        key: "Remarks",
        width: 180,
        render: (val, record) => {
          const remarks = val || record.Remarks || record.note || "";
          return (
            <span style={{ color: "#123443", fontSize: 12.5 }} title={remarks}>
              {remarks || "---"}
            </span>
          );
        },
      },
      {
        title: t("table.status"),
        dataIndex: "StatusCode",
        key: "StatusCode",
        width: 110,
        align: "left",
        render: (val, record) => {
          const subId = record.SubmissionId ?? record.LocalId;
          return (
            <Tooltip title={subId ? `Nhấp để xem quy trình duyệt (Mã #${subId})` : "Chưa có quy trình duyệt"}>
              <span
                onClick={() => {
                  if (subId && onFetchWorkflow) {
                    onFetchWorkflow(record);
                  }
                }}
                style={{
                  cursor: subId ? "pointer" : "default",
                  display: "inline-block",
                }}
              >
                {renderApprovalBadge(val, record, language)}
              </span>
            </Tooltip>
          );
        },
      },
      {
        title: "",
        key: "action",
        width: 70,
        align: "center",
        cannotHide: true,
        render: (_, record) => {
          if (!isApprovalStatusZero) {
            return (
              <ActionIconButton
                action="view"
                size="small"
                onClick={() => handleOpenEditItem({ ...record, Editable: 0 })}
              />
            );
          }

          return (
            <Space size={6}>
              <ActionIconButton
                action="edit"
                size="small"
                onClick={() => handleOpenEditItem(record)}
              />
              <Popconfirm
                title="Xóa dòng vật tư này khỏi phiếu nhập?"
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true, loading: deletingId === record.id }}
                onConfirm={() => handleDeleteItem(record)}
              >
                <span>
                  <ActionIconButton
                    action="delete"
                    size="small"
                    loading={deletingId === record.id}
                  />
                </span>
              </Popconfirm>
            </Space>
          );
        },
      },
    ],
    [
      onFetchWorkflow,
      deletingId,
      t,
      budgetList,
      isApprovalStatusZero,
      handleOpenEditItem,
      handleDeleteItem,
      language,
      numLocale,
    ]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "warehouse_import_detail_items_v4",
    columns: baseColumns,
    actionColumnKey: "action",
    defaultScrollX: 950,
  });

  const resolvedContractId = useMemo(() => {
    return (
      editingReceipt?.ReferenceId ??
      editingReceipt?.referenceId ??
      editingReceipt?.ContractId ??
      editingReceipt?.contractCode ??
      items.find((i) => i.ContractId)?.ContractId ??
      ""
    );
  }, [editingReceipt, items]);

  const resolvedTransactionId = useMemo(() => {
    return (
      editingReceipt?.TransactionId ??
      editingReceipt?.Id ??
      (!isNaN(Number(editingReceipt?.id)) ? Number(editingReceipt?.id) : "")
    );
  }, [editingReceipt]);

  if (!open) return null;

  return (
    <div
      style={{
        background: "#ffffff",
        padding: "16px 24px",
        minHeight: "100%",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* HEADER SECTION I: TIÊU ĐỀ + NÚT ĐÓNG & CẬP NHẬT */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 6,
          paddingBottom: 6,
          borderBottom: "1px solid #dce5e6",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Text strong style={{ fontSize: 13, color: "#008f89", fontWeight: 700, textTransform: "uppercase" }}>
            {t.section.generalInfoReceipt}
          </Text>
        </div>

        <Space size={8}>
          {/* Nút Trình duyệt: chỉ hiển thị khi có chi tiết (items.length > 0) và ApprovalStatus = 0 */}
          {isEditing && resolvedTransactionId && items && items.length > 0 && isApprovalStatusZero && (
            <Popconfirm
              title="Xác nhận trình duyệt phiếu nhập kho này?"
              description="Sau khi trình duyệt, phiếu nhập sẽ chuyển sang trạng thái Chờ duyệt."
              onConfirm={handleSubmitApproval}
              okText="Trình duyệt"
              cancelText="Hủy"
              okButtonProps={{ loading: submittingApproval }}
            >
              <Button
                type="primary"
                icon={<IconSend size={15} strokeWidth={1.8} />}
                loading={submittingApproval}
                style={{
                  background: "#008f89",
                  borderColor: "#008f89",
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  color: "#FFFFFF",
                  boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                Trình duyệt
              </Button>
            </Popconfirm>
          )}

          {isEditing && resolvedTransactionId && isPendingApproval && (
            <Popconfirm
              title="Xác nhận gỡ trình duyệt phiếu nhập kho này?"
              description="Sau khi gỡ trình duyệt, phiếu nhập sẽ quay về trạng thái Đang lập."
              onConfirm={handleCancelApproval}
              okText="Xác nhận"
              cancelText="Hủy"
              okButtonProps={{ loading: cancellingApproval }}
            >
              <Button
                icon={<IconArrowBackUp size={15} strokeWidth={1.8} style={{ color: "#d97706" }} />}
                loading={cancellingApproval}
                style={{
                  height: 32,
                  fontSize: 13,
                  fontWeight: 500,
                  borderRadius: 6,
                  borderColor: "#dce5e6",
                  background: "#FFFFFF",
                  color: "#334155",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                Gỡ Trình Duyệt
              </Button>
            </Popconfirm>
          )}

          {/* Nút Gỡ xác nhận nhập: chỉ hiển thị khi Status = 1 */}
          {isEditing && (
            <UnconfirmTransactionButton
              record={editingReceipt}
              loading={unconfirming}
              onConfirm={handleUnconfirm}
              transactionType="receipt"
            />
          )}

          {/* Button Lưu & Xóa: Chỉ hiển thị khi tạo mới hoặc phiếu ở trạng thái Status = 0 */}
          {(!isEditing || isApprovalStatusZero) && (() => {
            const hasSubmitCta = Boolean(isEditing && resolvedTransactionId && items && items.length > 0 && isApprovalStatusZero);
            return (
              <Button
                type={hasSubmitCta ? "default" : "primary"}
                icon={<IconDeviceFloppy size={16} strokeWidth={2} />}
                loading={submitting}
                style={
                  hasSubmitCta
                    ? {
                        background: "#FFFFFF",
                        borderColor: "#008f89",
                        color: "#008f89",
                        height: 32,
                        borderRadius: 6,
                        fontWeight: 500,
                        fontSize: 13,
                        display: "inline-flex",
                        alignItems: "center",
                      }
                    : {
                        background: "#008f89",
                        borderColor: "#008f89",
                        height: 32,
                        borderRadius: 6,
                        fontWeight: 500,
                        fontSize: 13,
                        boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                        display: "inline-flex",
                        alignItems: "center",
                      }
                }
                onClick={() => form.submit()}
              >
                {t.common.save || "Lưu"}
              </Button>
            );
          })()}

          {isEditing &&
            onDeleteReceipt &&
            editingReceipt &&
            isApprovalStatusZero &&
            !loadingItems &&
            items.length === 0 &&
            (editingReceipt.items?.length ?? 0) === 0 && (
            <Popconfirm
              title={t.common.deleteConfirmTitle || "Xác nhận xóa phiếu này?"}
              description={t.common.confirmDelete || "Hành động này sẽ xóa phiếu nhập kho và không thể hoàn tác."}
              onConfirm={() => onDeleteReceipt(editingReceipt)}
              okText={t.common.delete || "Xóa"}
              cancelText={t.common.cancel || "Hủy"}
              okButtonProps={{ danger: true, loading: deleting }}
            >
              <Button
                danger
                icon={<IconTrash size={15} strokeWidth={1.8} />}
                style={{
                  height: 32,
                  padding: "0 14px",
                  borderRadius: 6,
                  background: "#FEE2E2",
                  borderColor: "#FECACA",
                  color: "#DC2626",
                  fontSize: 13,
                  fontWeight: 500,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {t.common.delete || "Xóa"}
              </Button>
            </Popconfirm>
          )}
          <Button
            icon={<IconX size={15} strokeWidth={1.8} />}
            onClick={onClose}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              fontSize: 13,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {t.common.close}
          </Button>
        </Space>
      </div>

      {/* FORM SECTION I: THỐNG NHẤT GIỐNG ĐƠN HÀNG (COMPACT) */}
      <div style={{ width: "100%", marginBottom: 8 }}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div className="erp-general-info-card">
            {/* Hàng 1: 4 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Loại nhập kho */}
              <Col span={6} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.receiptType} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="receiptType"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: "Vui lòng chọn loại nhập kho!" }]}
                >
                  <Select
                    variant="borderless"
                    disabled={isHeaderDisabled}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                    options={[
                      { value: "PO", label: t.receipt.typePO },
                      { value: "TRANSFER", label: t.receipt.typeTransfer },
                      { value: "RETURN", label: t.receipt.typeReturn },
                      { value: "OTHER", label: t.receipt.typeOther },
                    ]}
                  />
                </Form.Item>
              </Col>

              {/* Cột 2: CT tham chiếu */}
              <Col span={4} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.poCode}
                </span>
                <Form.Item name="poCode" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    placeholder={language === "en" ? "Ref. document no..." : "Mã CT tham chiếu..."}
                    disabled={isHeaderDisabled}
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "18px",
                      color: "#1e293b",
                      fontFamily: "monospace",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 3: Hợp đồng */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.contractCode}
                </span>
                <Form.Item name="contractCode" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    readOnly
                    placeholder="Mã số Hợp đồng..."
                    disabled
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "18px",
                      color: "#1e293b",
                      fontFamily: "monospace",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 4: Nhà Cung Cấp */}
              <Col span={9} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.vendorName}
                </span>
                <Form.Item name="vendorName" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    readOnly
                    placeholder="Tên đơn vị giao hàng / Nhà cung cấp..."
                    disabled
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "18px",
                      color: "#1e293b",
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>

            <div className="erp-info-divider" />

            {/* Hàng 2: 5 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Số phiếu nhập */}
              <Col span={4} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.receiptCode}
                </span>
                <Form.Item name="receiptCode" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    disabled
                    placeholder={isEditing ? "" : "(Tự sinh khi lưu)"}
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "18px",
                      color: "#1e293b",
                      fontFamily: "monospace",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 2: Ngày nhập kho */}
              <Col span={4} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.receiptDate} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="receiptDate"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: "Vui lòng chọn Ngày nhập!" }]}
                >
                  <DatePicker
                    variant="borderless"
                    format="DD/MM/YYYY"
                    placeholder="Chọn ngày"
                    disabled={isHeaderReadOnly}
                    style={{
                      padding: 0,
                      width: "100%",
                      fontWeight: 400,
                      fontSize: 12.5,
                      color: "#1e293b",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 3: Diễn giải */}
              <Col span={7} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.description} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="description"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: "Vui lòng nhập diễn giải!" }]}
                >
                  <Input
                    variant="borderless"
                    disabled={isHeaderReadOnly}
                    placeholder="vd: Phiếu nhập kho từ đơn hàng PO..."
                    style={{
                      padding: 0,
                      fontWeight: 400,
                      fontSize: 12.5,
                      lineHeight: "18px",
                      color: "#1e293b",
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 4: Kho nhận hàng */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.warehouse} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="warehouseId"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: "Vui lòng chọn Kho nhận hàng!" }]}
                >
                  <Select
                    variant="borderless"
                    style={{
                      padding: 0,
                      width: "100%",
                      fontWeight: 400,
                      fontSize: 12.5,
                      color: "#1e293b",
                    }}
                    disabled={isHeaderDisabled}
                    options={warehouseOptions}
                  />
                </Form.Item>
              </Col>

              {/* Cột 5: Trạng thái phiếu */}
              <Col span={4} className="erp-info-cell" style={{ borderRight: "none" }}>
                <span className="erp-info-label">
                  {t.table.status}
                </span>
                <div style={{ display: "flex", alignItems: "center", height: 24 }}>
                  <ApprovalBadge
                    val={editingReceipt?.Status ?? editingReceipt?.StatusCode ?? 0}
                    record={editingReceipt}
                    customLabel={
                      editingReceipt?.StatusName ||
                      editingReceipt?.ApprovalStatusName ||
                      ((editingReceipt?.Status ?? 0) === 0 ? "Đang lập" : undefined)
                    }
                  />
                </div>
              </Col>
            </Row>
          </div>
        </Form>
      </div>

      {/* SECTION II: DANH MỤC VẬT TƯ / THIẾT BỊ NHẬP KHO */}
      <div>
        <ErpDetailCard
          title={t.section.materialInfo}
          actions={
            <Space size={8}>
              <Button
                icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
                onClick={onRefreshItems}
                loading={loadingItems}
                style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6", fontSize: 13 }}
              >
                {t.common.refresh}
              </Button>
              {isApprovalStatusZero && (
                <Button
                  icon={<IconScale size={16} strokeWidth={1.8} />}
                  style={{
                    color: "#008f89",
                    borderColor: "#b2ded9",
                    background: "#eef8f6",
                    height: 32,
                    borderRadius: 6,
                    fontWeight: 500,
                    fontSize: 13,
                  }}
                  onClick={() => {
                    fetchApprovedBudgetList();
                    setIsReconcileModalOpen(true);
                  }}
                >
                  {t.receipt.reconcilePO}
                </Button>
              )}
            </Space>
          }
        >
          <Table
            className="erp-detail-table"
            tableLayout="fixed"
            bordered
            components={{ header: { cell: ResizableTitle } }}
            rowKey="id"
            size="small"
            columns={tableColumns}
            dataSource={items}
            loading={loadingItems}
            pagination={false}
            scroll={{ x: scrollX, y: 400 }}
            summary={() => {
              if (items.length === 0) return null;
              const summaryValueKeys = new Set(["Qnty", "Amount", "TaxAmount", "totalWithVat"]);
              const firstSummaryIdx = tableColumns.findIndex((col: any) =>
                summaryValueKeys.has(String(col.key ?? col.dataIndex ?? ""))
              );
              const colSpanBeforeQty = firstSummaryIdx > 0 ? firstSummaryIdx : 1;
              const remainingColumns = tableColumns.slice(colSpanBeforeQty);

              return (
                <Table.Summary fixed>
                  <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                    <Table.Summary.Cell index={0} colSpan={colSpanBeforeQty} align="left">
                      <span
                        style={{
                          fontWeight: 700,
                          color: "#123443",
                          fontSize: 12.5,
                        }}
                      >
                        {language === "en" ? "Σ Total" : "Σ Tổng cộng"}
                      </span>
                    </Table.Summary.Cell>

                    {remainingColumns.map((col, idx) => {
                      const index = colSpanBeforeQty + idx;
                      const key = String(col.key ?? (col as any).dataIndex ?? index);
                      const fixedProps = col.fixed ? { fixed: col.fixed } : {};

                      if (key === "Qnty") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>{totalQty.toLocaleString(numLocale)}</Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "Amount") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>{totalAmount.toLocaleString(numLocale)}</Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "TaxAmount") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                            <Text strong style={{ color: "#123443", fontSize: 12.5 }}>{totalTaxAmount.toLocaleString(numLocale)}</Text>
                          </Table.Summary.Cell>
                        );
                      }
                      if (key === "totalWithVat") {
                        return (
                          <Table.Summary.Cell key={key} index={index} align="right" {...fixedProps}>
                            <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                              {(totalAmount + totalTaxAmount).toLocaleString(numLocale)}
                            </Text>
                          </Table.Summary.Cell>
                        );
                      }
                      return <Table.Summary.Cell key={key} index={index} {...fixedProps} />;
                    })}
                  </Table.Summary.Row>
                </Table.Summary>
              );
            }}
          />
        </ErpDetailCard>
      </div>

      {/* MODAL ĐỐI CHIẾU ĐƠN HÀNG PO */}
      <StockInReconcileModal
        open={isReconcileModalOpen}
        onClose={() => setIsReconcileModalOpen(false)}
        contractId={resolvedContractId}
        budgetList={budgetList}
        loadingBudgetList={loadingBudgetList}
        transactionId={resolvedTransactionId}
        poCode={editingReceipt?.poCode || editingReceipt?.ReferenceNo}
        onSuccess={onRefreshItems}
      />

      {/* DRAWER CHỈNH SỬA CHI TIẾT MẶT HÀNG NHẬP KHO */}
      <StockInItemEditDrawer
        open={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        editingItem={editingItem}
        editingReceipt={editingReceipt}
        budgetList={budgetList}
        loadingBudgetList={loadingBudgetList}
        onSuccess={onRefreshItems}
        onOptimisticUpdate={handleOptimisticUpdateItem}
      />
    </div>
  );
}
