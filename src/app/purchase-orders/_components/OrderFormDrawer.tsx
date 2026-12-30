"use client";

import React, { useState, useEffect } from "react";
import {
  Form,
  Button,
  Select,
  DatePicker,
  Input,
  InputNumber,
  Space,
  Typography,
  Row,
  Col,
  Popconfirm,
  App,
} from "antd";
import {
  IconDeviceFloppy,
  IconPaperclip,
  IconX,
  IconTrash,
  IconSend,
  IconArrowBackUp,
  IconSearch,
  IconCircleX,
  IconChevronDown,
} from "@tabler/icons-react";
import { AttachmentFile } from "./types";
import OrderAttachmentsModal from "./OrderAttachmentsModal";
import { AttachmentFolderKey } from "@/components/common/ErpAttachmentsModal";
import OrderDetailItemsSection from "./OrderDetailItemsSection";
import OrderExecutionTrackingModal, {
  TrackingDetailTypeFilter,
} from "./OrderExecutionTrackingModal";
import { useTranslation } from "@/locales/LanguageContext";
import { ApprovalBadge } from "@/components/common/ApprovalBadge";
import { purchaseOrdersApi } from "../api";

const { Text } = Typography;

interface OrderFormDrawerProps {
  open: boolean;
  onClose: () => void;
  editingOrder: any | null;
  formInitialValues: Record<string, any> | null;
  form: any;
  submitting: boolean;
  // Client LOV
  selectedClientDisplay: string;
  onOpenClientLov: () => void;
  onClearClient: () => void;
  // Contract LOV
  selectedContractDisplay: string;
  onOpenContractLov: () => void;
  onClearContract: () => void;
  // PriceList LOV (tùy chọn giữ tương thích)
  selectedPriceListDisplay?: string;
  onOpenPriceListLov?: () => void;
  onClearPriceList?: () => void;
  // Warehouse LOV
  selectedWarehouseDisplay: string;
  onOpenWarehouseLov: () => void;
  onClearWarehouse: () => void;
  // Items detail
  items?: any[];
  setItems?: React.Dispatch<React.SetStateAction<any[]>>;
  availableItems?: any[];
  loadingItems?: boolean;
  onSearchItem?: (keyword: string) => void;
  onDeleteItem?: (record: any) => void;
  onEditItem?: (record: any) => void;
  // Attachments
  attachments: AttachmentFile[];
  onUploadAttachment: (options: any, folder?: AttachmentFolderKey) => void;
  onDeleteAttachment: (id: string) => void;
  onToggleClientDoc: (id: string, checked: boolean) => void;
  onFinish: (values: any) => void;
  onOpenPriceCompare?: () => void;
  onFetchWorkflow?: (submissionId: any, item?: any) => void;
  onRefreshItems?: () => void;
  onDeleteOrder?: (contractId: any) => void;
  onUpdateEditingOrder?: (updated: any) => void;
  deleting?: boolean;
  onRefreshOrder?: () => Promise<void> | void;
}

export default function OrderFormDrawer({
  open,
  onClose,
  editingOrder,
  formInitialValues,
  form,
  submitting,
  deleting,
  selectedClientDisplay,
  onOpenContractLov,
  onClearContract,
  selectedContractDisplay,
  selectedWarehouseDisplay,
  onOpenWarehouseLov,
  onClearWarehouse,
  items = [],
  setItems = () => {},
  loadingItems,
  onDeleteItem,
  onEditItem,
  attachments,
  onUploadAttachment,
  onDeleteAttachment,
  onToggleClientDoc,
  onFinish,
  onOpenPriceCompare,
  onFetchWorkflow,
  onRefreshItems,
  onDeleteOrder,
  onUpdateEditingOrder,
  onRefreshOrder,
}: OrderFormDrawerProps) {
  const { message } = App.useApp();
  const { t, language } = useTranslation();

  useEffect(() => {
    if (!open || !formInitialValues) return;
    form.resetFields();
    form.setFieldsValue(formInitialValues);
  }, [form, formInitialValues, open]);

  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingItemCode, setTrackingItemCode] = useState<string>("ALL");
  const [trackingDetailType, setTrackingDetailType] = useState<TrackingDetailTypeFilter>("ALL");
  const [localStatusCode, setLocalStatusCode] = useState<number | string | null>(null);
  const [localStatusName, setLocalStatusName] = useState<string | null>(null);

  useEffect(() => {
    setLocalStatusCode(editingOrder?.StatusCode ?? editingOrder?.Status ?? null);
    setLocalStatusName(editingOrder?.StatusName ?? editingOrder?.Status ?? null);
    setIsTrackingModalOpen(false);
  }, [editingOrder]);

  const hasOrderHeader = Boolean(
    editingOrder && (editingOrder.ContractId || editingOrder.ContractCode)
  );
  const isEditing = Boolean(editingOrder && (editingOrder.ContractId || editingOrder.ContractCode));

  const rawStatus =
    localStatusCode ??
    editingOrder?.StatusCode ??
    editingOrder?.Status ??
    editingOrder?.status ??
    (editingOrder?.ContractId ? null : 0);

  const isStatusZero =
    rawStatus === 0 ||
    rawStatus === "0" ||
    String(rawStatus).toLowerCase() === "draft" ||
    String(rawStatus).toLowerCase() === "đang lập" ||
    String(rawStatus).toLowerCase() === "dang lap";

  const isStatusCodeZero = isStatusZero;
  const isDraft = isStatusZero;

  // Khóa toàn bộ Mục I khi không còn Nháp hoặc đã có vật tư
  const isHeaderLocked = (isEditing && !isDraft) || (hasOrderHeader && items && items.length > 0);

  const statusCode = Number(localStatusCode ?? editingOrder?.StatusCode ?? editingOrder?.Status);
  const statusName = String(localStatusName ?? editingOrder?.StatusName ?? editingOrder?.Status ?? "").trim().toLowerCase();
  const isApproved =
    statusCode === 1 ||
    statusName === "đã duyệt" ||
    statusName === "da duyet" ||
    statusName === "approved";

  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [cancellingApproval, setCancellingApproval] = useState(false);

  const handleSubmitApproval = async () => {
    const rawContractId =
      editingOrder?.ContractId ??
      editingOrder?.ContractID ??
      editingOrder?.Id ??
      editingOrder?.ID;

    const contractId =
      rawContractId && !isNaN(Number(rawContractId))
        ? Number(rawContractId)
        : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy mã đơn hàng để trình duyệt.");
      return;
    }

    if (!items || items.length === 0) {
      message.warning("Đơn hàng chưa có chi tiết vật tư để trình duyệt.");
      return;
    }

    const currentWarehouseId = form.getFieldValue("WarehouseId") || editingOrder?.WarehouseId;
    if (!currentWarehouseId) {
      message.warning(t.purchaseOrder.warehouseRequired);
      return;
    }

    try {
      setSubmittingApproval(true);
      const res: any = await purchaseOrdersApi.submitOrderApproval({
        ContractId: Number(contractId),
      });

      message.success(
        res?.Message || res?.message || "Trình duyệt đơn hàng thành công!"
      );

      // Cập nhật trạng thái hiển thị qua state sạch (không mutate prop trực tiếp)
      const nextSubmittedStatus = res?.Data?.Status ?? res?.Data?.StatusCode ?? 2;
      const nextSubmittedName = res?.Data?.StatusName || (language === "en" ? "Pending Approval" : "Chờ duyệt");
      setLocalStatusCode(nextSubmittedStatus);
      setLocalStatusName(nextSubmittedName);

      // Thông báo cho các tab khác đồng bộ dữ liệu
      try {
        localStorage.setItem("consims_po_updated", String(Date.now()));
      } catch (e) {}

      if (onRefreshItems) {
        onRefreshItems();
      }
      if (onRefreshOrder) {
        await onRefreshOrder();
      }
    } catch (err: any) {
      console.warn("Lỗi trình duyệt đơn hàng:", err?.message || err);
      message.error(err?.message || "Trình duyệt đơn hàng thất bại.");
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleCancelApproval = async () => {
    const rawContractId =
      editingOrder?.ContractId ??
      editingOrder?.ContractID ??
      editingOrder?.Id ??
      editingOrder?.ID;

    const contractId =
      rawContractId && !isNaN(Number(rawContractId))
        ? Number(rawContractId)
        : rawContractId;

    if (!contractId) {
      message.error("Không tìm thấy mã đơn hàng để gỡ trình duyệt.");
      return;
    }

    try {
      setCancellingApproval(true);
      const res: any = await purchaseOrdersApi.submitOrderApproval(
        { ContractId: Number(contractId) },
        "cancel_approval"
      );

      message.success(
        res?.Message ||
          res?.message ||
          t.contract?.cancelApprovalSuccess ||
          (language === "en"
            ? "Cancelled purchase order approval submission!"
            : "Đã gỡ trình duyệt đơn hàng thành công!")
      );

      const nextStatus = res?.Data?.Status ?? res?.Data?.StatusCode ?? 0;
      const nextStatusName = res?.Data?.StatusName || (language === "en" ? "Draft" : "Đang lập");
      setLocalStatusCode(nextStatus);
      setLocalStatusName(nextStatusName);

      try {
        localStorage.setItem("consims_po_updated", String(Date.now()));
      } catch (e) {}

      if (onRefreshItems) {
        onRefreshItems();
      }
      if (onRefreshOrder) {
        await onRefreshOrder();
      }
    } catch (err: any) {
      console.warn("Lỗi gỡ trình duyệt đơn hàng:", err?.message || err);
      message.error(err?.message || "Gỡ trình duyệt đơn hàng thất bại.");
    } finally {
      setCancellingApproval(false);
    }
  };



  // Tự động đồng bộ Giá trị đơn hàng (Amount) bằng tổng thành tiền có VAT của chi tiết vật tư khi chưa trình duyệt hoặc khi Amount đang là 0
  const isTaskAssigned =
    String(editingOrder?.TaskAssign ?? "").trim().toUpperCase() === "Y" ||
    editingOrder?.TaskAssign === 1;

  useEffect(() => {
    if (!open) return;
    if (items && items.length > 0) {
      const currentFormAmount = Number(form.getFieldValue("Amount") || 0);
      if (!isTaskAssigned || currentFormAmount === 0) {
        const sumTotalVat = items.reduce((acc, it) => {
          const q = Number(it.Qnty ?? 0);
          const p = Number(it.UnitPrice ?? 0);
          const raw =
            it.TotalPrice !== undefined
              ? Number(it.TotalPrice)
              : it.Amount !== undefined
              ? Number(it.Amount)
              : q * p;
          const rawRate =
            it.TaxRate !== undefined && it.TaxRate !== null ? Number(it.TaxRate) : 0.08;
          const rate = rawRate > 1 ? rawRate / 100 : rawRate;
          const tax =
            it.TaxAmount !== undefined && it.TaxAmount !== null && it.TaxAmount !== ""
              ? Number(it.TaxAmount)
              : raw * rate;
          return acc + raw + tax;
        }, 0);

        const roundedTotal = Math.round(sumTotalVat);
        if (currentFormAmount !== roundedTotal) {
          form.setFieldsValue({ Amount: roundedTotal });
          onUpdateEditingOrder?.({
            ...editingOrder,
            Amount: roundedTotal,
            ContractedAmount: roundedTotal,
          });
        }
      }
    }
  }, [items, isTaskAssigned, open, form, editingOrder, onUpdateEditingOrder]);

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
      {/* HEADER SECTION I: TIÊU ĐỀ + NÚT TỆP ĐÍNH KÈM & ĐÓNG/LƯU */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: "1px solid #dce5e6",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Text strong style={{ fontSize: 13, color: "#008f89", fontWeight: 700, textTransform: "uppercase" }}>
            {t.section.generalInfoOrder}
          </Text>
        </div>

        <Space size={8}>
          {isEditing &&
            rawStatus !== undefined &&
            rawStatus !== null &&
            String(rawStatus).trim() !== "" &&
            Number(rawStatus) === 2 && (
              <Popconfirm
                title={
                  t.contract?.cancelApprovalConfirm ||
                  (language === "en"
                    ? "Are you sure you want to cancel approval submission for this order?"
                    : "Bạn có chắc chắn muốn gỡ trình duyệt đơn hàng này?")
                }
                onConfirm={handleCancelApproval}
                okText={t.common.confirm}
                cancelText={t.common.cancel}
                okButtonProps={{ loading: cancellingApproval }}
              >
                <Button
                  icon={<IconArrowBackUp size={15} strokeWidth={1.8} style={{ color: "#d97706" }} />}
                  loading={cancellingApproval}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    fontSize: 13,
                    fontWeight: 500,
                    height: 32,
                    borderRadius: 6,
                    borderColor: "#dce5e6",
                    background: "#FFFFFF",
                    color: "#334155",
                  }}
                >
                  {t.contract?.cancelApproval || (language === "en" ? "Cancel Approval" : "Gỡ Trình duyệt")}
                </Button>
              </Popconfirm>
            )}

          {hasOrderHeader && (
            <Button
              icon={<IconPaperclip size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={() => setIsAttachmentModalOpen(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                fontSize: 13,
                fontWeight: 500,
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                background: "#FFFFFF",
                color: "#334155",
              }}
            >
              {t.quotation.attachments}
              {attachments.length > 0 ? (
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
              ) : null}
            </Button>
          )}

          {/* Chỉ hiển thị button Xóa khi đơn hàng có StatusCode === 0 (Bản nháp) và đã có ContractId */}
          {isEditing && isDraft && onDeleteOrder && editingOrder?.ContractId && (
            <Popconfirm
              title={t.common.deleteConfirmTitle}
              description={t.common.confirmDelete}
              onConfirm={() => onDeleteOrder(editingOrder.ContractId)}
              okText={t.common.delete}
              cancelText={t.common.cancel}
              okButtonProps={{ danger: true, loading: deleting }}
            >
              <Button
                danger
                loading={deleting}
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
                {t.common.delete}
              </Button>
            </Popconfirm>
          )}

          {/* Nút Trình duyệt đơn hàng: chỉ hiển thị khi có chi tiết (items.length > 0) và StatusCode = 0 */}
          {hasOrderHeader && items && items.length > 0 && isStatusCodeZero && editingOrder?.ContractId && (
            <Popconfirm
              title={
                language === "en"
                  ? "Submit this purchase order for approval?"
                  : "Xác nhận trình duyệt đơn hàng này?"
              }
              description={
                language === "en"
                  ? "After submission, the purchase order will move to Pending Approval."
                  : "Sau khi trình duyệt, đơn hàng sẽ chuyển sang trạng thái Chờ duyệt."
              }
              onConfirm={handleSubmitApproval}
              okText={t.contract?.submitApproval || (language === "en" ? "Submit" : "Trình duyệt")}
              cancelText={t.common.cancel}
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
                {t.contract?.submitApproval || (language === "en" ? "Submit for Approval" : "Trình duyệt")}
              </Button>
            </Popconfirm>
          )}

          {!isHeaderLocked && (
            <Button
              type="primary"
              icon={<IconDeviceFloppy size={16} strokeWidth={2} />}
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
              onClick={() => form.submit()}
              loading={submitting}
            >
              {hasOrderHeader ? t.purchaseOrder.updateOrder : t.purchaseOrder.saveOrder}
            </Button>
          )}

          <Button
            icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
            onClick={onClose}
            style={{
              height: 32,
              fontSize: 13,
              fontWeight: 500,
              borderRadius: 6,
              borderColor: "#dce5e6",
              background: "#FFFFFF",
              color: "#334155",
            }}
          >
            {t.common.close}
          </Button>
        </Space>
      </div>

      <div style={{ width: "100%", marginBottom: 8 }}>
        <Form
          form={form}
          layout="vertical"
          disabled={isHeaderLocked}
          onFinish={onFinish}
          onFinishFailed={(errorInfo) => {
            const firstErr = errorInfo?.errorFields?.[0]?.errors?.[0];
            if (firstErr) {
              message.warning(firstErr);
            }
          }}
        >
          {/* Hidden fields */}
          <Form.Item name="ClientId" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item name="ParentId" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item name="SubconOf" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item name="SourceId" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item
            name="WarehouseId"
            style={{ display: "none" }}
            rules={[{ required: true, message: t.purchaseOrder.warehouseRequired }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="FromDate" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item name="ToDate" style={{ display: "none" }}><Input /></Form.Item>

          <div className="erp-general-info-card">
            {/* Hàng 1: 3 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Hợp đồng */}
              <Col span={8} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.mainContract} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <div
                  onClick={() => !editingOrder && !isHeaderLocked && onOpenContractLov()}
                  className="erp-info-value mono"
                  style={{
                    cursor: editingOrder || isHeaderLocked ? "default" : "pointer",
                    color: selectedContractDisplay ? "#1e293b" : "#94A3B8",
                    justifyContent: "space-between",
                  }}
                  title={selectedContractDisplay}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedContractDisplay || t.purchaseOrder.selectContract}
                  </span>
                  {!editingOrder && !isHeaderLocked && (
                    selectedContractDisplay ? (
                      <IconCircleX
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearContract();
                        }}
                      />
                    ) : (
                      <IconSearch
                        size={13}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", marginLeft: 4, flexShrink: 0 }}
                      />
                    )
                  )}
                </div>
              </Col>

              {/* Cột 2: Nhà Cung Cấp */}
              <Col span={8} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.vendor}
                </span>
                <div
                  className="erp-info-value"
                  style={{
                    color: selectedClientDisplay ? "#1e293b" : "#94A3B8",
                  }}
                  title={selectedClientDisplay}
                >
                  {selectedClientDisplay || t.purchaseOrder.vendorAutoNote}
                </div>
              </Col>

              {/* Cột 3: Kho nhận hàng */}
              <Col span={8} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.deliveryWarehouse} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <div
                  onClick={() => !isHeaderLocked && onOpenWarehouseLov()}
                  className="erp-info-value"
                  style={{
                    cursor: isHeaderLocked ? "default" : "pointer",
                    color: selectedWarehouseDisplay ? "#1e293b" : "#94A3B8",
                    justifyContent: "space-between",
                  }}
                  title={selectedWarehouseDisplay}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedWarehouseDisplay || t.purchaseOrder.selectWarehouse}
                  </span>
                  {!isHeaderLocked && (
                    selectedWarehouseDisplay ? (
                      <IconCircleX
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearWarehouse();
                        }}
                      />
                    ) : (
                      <IconSearch
                        size={13}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", marginLeft: 4, flexShrink: 0 }}
                      />
                    )
                  )}
                </div>
              </Col>
            </Row>

            <div className="erp-info-divider" />

            {/* Hàng 2: 7 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Số đơn hàng */}
              <Col span={3} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.orderCode}
                </span>
                <Form.Item name="ContractCode" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    disabled={!!editingOrder}
                    placeholder={editingOrder ? "" : t.quotation.autoGenerated}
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

              {/* Cột 2: Diễn giải * */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.orderDesc} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="Description"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: t.purchaseOrder.orderDescRequired }]}
                >
                  <Input
                    variant="borderless"
                    placeholder={t.purchaseOrder.orderDescPlaceholder}
                    style={{ padding: 0, fontWeight: 400, fontSize: 12.5, lineHeight: "16px", color: "#1e293b" }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 3: Ngày đơn hàng */}
              <Col span={3} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.orderDate}
                </span>
                <Form.Item name="ContractDate" style={{ margin: 0 }}>
                  <DatePicker
                    variant="borderless"
                    format="DD/MM/YYYY"
                    placeholder={t.quotation.selectDate}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 4: Ngày giao hàng */}
              <Col span={3} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.purchaseOrder.deliveryDate}
                </span>
                <Form.Item name="DeliveryDate" style={{ margin: 0 }}>
                  <DatePicker
                    variant="borderless"
                    format="DD/MM/YYYY"
                    placeholder={t.quotation.selectDate}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 5: Giá trị đơn hàng */}
              <Col span={4} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.table.amount}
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

              {/* Cột 6: Loại tiền */}
              <Col span={3} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.currency}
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

              {/* Cột 7: Trạng thái */}
              <Col span={3} className="erp-info-cell" style={{ borderRight: "none" }}>
                <span className="erp-info-label">
                  {t.table.status}
                </span>
                <div style={{ display: "flex", alignItems: "center", height: 22 }}>
                  <ApprovalBadge
                    val={
                      localStatusName ??
                      editingOrder?.StatusName ??
                      editingOrder?.Status ??
                      (rawStatus !== undefined && rawStatus !== null
                        ? (Number(rawStatus) === 0 ? "Draft" : rawStatus)
                        : (editingOrder ? "Chờ duyệt" : "Draft"))
                    }
                    record={editingOrder}
                  />
                </div>
              </Col>
            </Row>
          </div>
        </Form>
      </div>

      {/* PHẦN II: DANH MỤC VẬT TƯ / THIẾT BỊ ĐƠN HÀNG */}
      <OrderDetailItemsSection
        hasOrderHeader={hasOrderHeader}
        items={items}
        setItems={setItems}
        loadingItems={loadingItems}
        onDeleteItem={onDeleteItem}
        onEditItem={onEditItem}
        onOpenPriceCompare={onOpenPriceCompare}
        onFetchWorkflow={onFetchWorkflow}
        onRefreshItems={onRefreshItems}
        isOrderApproved={isEditing && isApproved}
        onOpenTrackingDetail={(itemCode = "ALL", detailType = "ALL") => {
          if (!isApproved) return;
          setTrackingItemCode(itemCode || "ALL");
          setTrackingDetailType(detailType || "ALL");
          setIsTrackingModalOpen(true);
        }}
        isStatusZero={isStatusZero}
      />

      {/* POPUP MODAL CHI TIẾT PHIẾU NHẬP & LỊCH SỬ HỦY (chỉ hiển thị & gọi API khi đơn hàng Đã duyệt) */}
      {isEditing && isApproved && (
        <OrderExecutionTrackingModal
          open={isTrackingModalOpen}
          onClose={() => setIsTrackingModalOpen(false)}
          order={editingOrder}
          items={items}
          initialItemCode={trackingItemCode}
          initialDetailType={trackingDetailType}
        />
      )}

      {/* POPUP MODAL TỆP ĐÍNH KÈM */}
      <OrderAttachmentsModal
        open={isAttachmentModalOpen}
        onClose={() => setIsAttachmentModalOpen(false)}
        readOnly={isEditing && !isDraft}
        attachments={attachments}
        onUploadAttachment={onUploadAttachment}
        onDeleteAttachment={onDeleteAttachment}
        onToggleClientDoc={onToggleClientDoc}
      />
    </div>
  );
}
