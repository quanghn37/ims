"use client";

import { useEffect, useState } from "react";
import {
  Form,
  Button,
  Select,
  DatePicker,
  Input,
  Popconfirm,
  Space,
  Typography,
  Row,
  Col,
  App,
} from "antd";
import {
  IconTrash,
  IconCircleX,
  IconDeviceFloppy,
  IconPaperclip,
  IconX,
  IconSearch,
} from "@tabler/icons-react";
import { CaretDownOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { AttachmentFile, parseDateSafe } from "./types";
import { SubmissionItem } from "@/types";
import QuotationItemsSection from "./QuotationItemsSection";
import QuotationAttachmentsModal from "./QuotationAttachmentsModal";
import { AttachmentFolderKey } from "@/components/common/ErpAttachmentsModal";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import { useTranslation } from "@/locales/LanguageContext";
import PaymentTermSelect from "@/components/common/PaymentTermSelect";
import { extractRecordPaymentTermValue } from "@/hooks/usePaymentTerms";

const { Text } = Typography;

interface ContractFormDrawerProps {
  open: boolean;
  onClose: () => void;
  editingContract: any | null;
  form: any;
  submitting: boolean;
  selectedClientDisplay: string;
  onOpenClientLov: () => void;
  onClearClient: () => void;
  selectedMainContractDisplay: string;
  onOpenMainContractLov: () => void;
  onClearMainContract: () => void;
  submissions?: SubmissionItem[];
  loadingSubmissions?: boolean;
  onOpenAddItem?: () => void;
  onOpenEditItem?: (record: any) => void;
  onDeleteSubmission?: (submissionId: any) => void;
  onRefreshSubmissions?: () => void;
  onOpenImportExcel?: () => void;
  attachments: AttachmentFile[];
  onUploadAttachment: (options: any, folder?: AttachmentFolderKey) => void;
  onDeleteAttachment: (id: string) => void;
  onToggleClientDoc: (id: string, checked: boolean) => void;
  onFinish: (values: any) => void;
  onDeleteContract?: (contractId: any) => void;
}

export default function ContractFormDrawer({
  open,
  onClose,
  editingContract,
  form,
  submitting,
  selectedClientDisplay,
  onOpenClientLov,
  onClearClient,
  selectedMainContractDisplay,
  onOpenMainContractLov,
  onClearMainContract,
  submissions = [],
  loadingSubmissions = false,
  onOpenAddItem,
  onOpenEditItem,
  onDeleteSubmission,
  onRefreshSubmissions,
  onOpenImportExcel,
  attachments,
  onUploadAttachment,
  onDeleteAttachment,
  onToggleClientDoc,
  onFinish,
  onDeleteContract,
}: ContractFormDrawerProps) {
  const { message } = App.useApp();
  const isEditing = Boolean(editingContract);
  const hasQuotationHeader = Boolean(editingContract?.ContractId);
  const isReadOnly = Boolean(
    editingContract && (editingContract.Editable === 0 || editingContract.Editable === "0")
  );
  // Khóa toàn bộ Mục I khi bảng giá đã khóa hoặc đã có vật tư
  const isHeaderLocked = isReadOnly || (isEditing && submissions.length > 0);

  const { t, language } = useTranslation();

  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [clientError, setClientError] = useState(false);

  useEffect(() => {
    if (selectedClientDisplay) {
      setClientError(false);
    }
  }, [selectedClientDisplay]);

  useEffect(() => {
    setClientError(false);
  }, [open, editingContract]);

  const handleDelete = async () => {
    if (!editingContract?.ContractId || !onDeleteContract) return;
    setDeleting(true);
    try {
      await onDeleteContract(editingContract.ContractId);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (open) {
      if (editingContract) {
        form.setFieldsValue({
          ClientId: editingContract.ClientID ?? editingContract.ClientId,
          MainContractId: editingContract.MainContractId,
          MainContractCode: editingContract.MainContractCode,
          ContractCode: editingContract.ContractCode,
          Description: editingContract.Description,
          FromDate: parseDateSafe(
            editingContract.StartDate ||
              editingContract.FromDate ||
              editingContract.EffectiveDate
          ),
          ToDate: parseDateSafe(
            editingContract.EndDate ||
              editingContract.ToDate ||
              editingContract.ExpiredDate ||
              editingContract.ExpireDate
          ),
          ContractDate: parseDateSafe(
            editingContract.Contractdate || editingContract.ContractDate
          ),
          PaymentTerm: extractRecordPaymentTermValue(editingContract),
          Currency: editingContract.Currency || "VND",
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          Currency: "VND",
          PaymentTerm: undefined,
          FromDate: dayjs(),
          ContractDate: dayjs(),
          ToDate: null,
        });
      }
    }
  }, [open, editingContract, form]);

  if (!open) return null;

  return (
    <div
      style={{
        background: "#FFFFFF",
        padding: "16px 24px",
        minHeight: "100%",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* HEADER SECTION I: TIÊU ĐỀ + NÚT TỆP ĐÍNH KÈM / ĐÓNG / LƯU */}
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
            {t.section.generalInfoQuotation}
          </Text>
          {isReadOnly && (
            <ApprovalBadge val={1} customLabel={t.quotation.lockedEdit} />
          )}
        </div>

        <Space size={8}>
          {hasQuotationHeader && (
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

          {/* Hiển thị button Xóa khi bảng giá đã được lưu (có ContractId) và chưa bị khóa */}
          {isEditing && !isReadOnly && onDeleteContract && editingContract?.ContractId && (
            <Popconfirm
              title={t.quotation.deleteQuotation}
              description={t.common.confirmDelete}
              onConfirm={handleDelete}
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
              {isEditing ? t.quotation.updateQuotation : t.quotation.saveQuotation}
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

      {/* CARD THÔNG TIN CHUNG BẢNG GIÁ (COMPACT) */}
      <div style={{ width: "100%", marginBottom: 8 }}>
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => {
            if (!values.ClientId && !editingContract?.ClientID && !editingContract?.ClientId) {
              setClientError(true);
              message.warning(
                language === "en"
                  ? "Please select a Supplier (Vendor)"
                  : "Vui lòng chọn Đối tượng (NCC)"
              );
              return;
            }
            setClientError(false);
            onFinish(values);
          }}
          onFinishFailed={({ errorFields }) => {
            const hasClientErr = errorFields.some((f) => f.name.includes("ClientId"));
            if (hasClientErr) {
              setClientError(true);
              message.warning(
                language === "en"
                  ? "Please select a Supplier (Vendor)"
                  : "Vui lòng chọn Đối tượng (NCC)"
              );
            } else if (errorFields[0]?.errors?.[0]) {
              message.warning(errorFields[0].errors[0]);
            }
          }}
          initialValues={{
            Currency: "VND",
            PaymentTerm: undefined,
            ContractDate: dayjs(),
            FromDate: dayjs(),
            ToDate: null,
          }}
        >
          <Form.Item
            name="ClientId"
            style={{ display: "none" }}
            rules={[{ required: true, message: t.quotation.selectVendor }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="MainContractId" style={{ display: "none" }}><Input /></Form.Item>
          <Form.Item name="MainContractCode" style={{ display: "none" }}><Input /></Form.Item>

          <div className="erp-general-info-card">
            {/* Hàng 1: 4 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: HĐ chủ đầu tư */}
              <Col span={6} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.mainContract}
                </span>
                <div
                  onClick={() => !isEditing && !isHeaderLocked && onOpenMainContractLov()}
                  className="erp-info-value mono"
                  style={{
                    cursor: (isEditing || isHeaderLocked) ? "default" : "pointer",
                    color: selectedMainContractDisplay ? "#1e293b" : "#94A3B8",
                    justifyContent: "space-between",
                  }}
                  title={selectedMainContractDisplay}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedMainContractDisplay || t.quotation.selectMainContract}
                  </span>
                  {!isEditing && !isHeaderLocked && (
                    selectedMainContractDisplay ? (
                      <IconCircleX
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearMainContract();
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

              {/* Cột 2: Đối tượng (NCC) */}
              <Col
                span={6}
                className="erp-info-cell"
                style={clientError ? { background: "#FEF2F2", boxShadow: "inset 0 0 0 1px #FCA5A5" } : undefined}
              >
                <span className="erp-info-label">
                  {t.quotation.vendor} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <div
                  onClick={() => !isEditing && !isHeaderLocked && onOpenClientLov()}
                  className="erp-info-value"
                  style={{
                    cursor: (isEditing || isHeaderLocked) ? "default" : "pointer",
                    color: selectedClientDisplay ? "#1e293b" : clientError ? "#DC2626" : "#94A3B8",
                    justifyContent: "space-between",
                  }}
                  title={selectedClientDisplay}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedClientDisplay || t.quotation.selectVendor}
                  </span>
                  {!isEditing && !isHeaderLocked && (
                    selectedClientDisplay ? (
                      <IconCircleX
                        size={14}
                        strokeWidth={1.8}
                        style={{ color: "#94A3B8", cursor: "pointer", marginLeft: 4, flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearClient();
                        }}
                      />
                    ) : (
                      <IconSearch
                        size={13}
                        strokeWidth={1.8}
                        style={{ color: clientError ? "#DC2626" : "#94A3B8", marginLeft: 4, flexShrink: 0 }}
                      />
                    )
                  )}
                </div>
              </Col>

              {/* Cột 3: Số hiệu bảng giá */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.code}
                </span>
                <Form.Item name="ContractCode" style={{ margin: 0 }}>
                  <Input
                    variant="borderless"
                    disabled={isEditing || isHeaderLocked}
                    placeholder={isEditing ? "" : t.quotation.autoGenerated}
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

              {/* Cột 4: Tên bảng giá */}
              <Col span={7} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.name} <span style={{ color: "#ff4d4f" }}>*</span>
                </span>
                <Form.Item
                  name="Description"
                  style={{ margin: 0 }}
                  rules={[{ required: true, message: t.quotation.nameRequired }]}
                >
                  <Input
                    variant="borderless"
                    disabled={isHeaderLocked}
                    placeholder={t.quotation.namePlaceholder}
                    style={{ padding: 0, fontWeight: 400, fontSize: 12.5, lineHeight: "16px", color: "#1e293b" }}
                  />
                </Form.Item>
              </Col>
            </Row>

            <div className="erp-info-divider" />

            {/* Hàng 2: 5 Cột */}
            <Row gutter={[0, 0]} align="middle">
              {/* Cột 1: Ngày bảng giá */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.date}
                </span>
                <Form.Item
                  name="ContractDate"
                  style={{ margin: 0 }}
                  dependencies={["FromDate"]}
                  rules={[
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        const fromDate = parseDateSafe(getFieldValue("FromDate"));
                        const contractDate = parseDateSafe(value);
                        if (!contractDate || !fromDate) return Promise.resolve();
                        if (contractDate.startOf("day").isAfter(fromDate.startOf("day"))) {
                          return Promise.reject(new Error(t.quotation.contractDateBeforeEffectiveDateError));
                        }
                        return Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <DatePicker
                    variant="borderless"
                    disabled={isHeaderLocked}
                    format="DD/MM/YYYY"
                    placeholder={t.quotation.selectDate}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                    disabledDate={(current) => {
                      const fromDate = parseDateSafe(form.getFieldValue("FromDate"));
                      return Boolean(current && fromDate && current.isAfter(fromDate, "day"));
                    }}
                    onChange={(date) => {
                      if (date) {
                        const fromDate = parseDateSafe(form.getFieldValue("FromDate"));
                        if (fromDate && date.startOf("day").isAfter(fromDate.startOf("day"))) {
                          message.warning(t.quotation.contractDateBeforeEffectiveDateError);
                        }
                      }
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 2: Ngày hiệu lực */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.effectiveDate}
                </span>
                <Form.Item
                  name="FromDate"
                  style={{ margin: 0 }}
                  dependencies={["ContractDate", "ToDate"]}
                  rules={[
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value) return Promise.resolve();
                        const fromDate = parseDateSafe(value);
                        if (!fromDate) return Promise.resolve();
                        const contractDate = parseDateSafe(getFieldValue("ContractDate"));
                        if (contractDate && fromDate.startOf("day").isBefore(contractDate.startOf("day"))) {
                          return Promise.reject(new Error(t.quotation.effectiveDateAfterContractDateError));
                        }
                        const toDate = parseDateSafe(getFieldValue("ToDate"));
                        if (toDate && fromDate.startOf("day").isAfter(toDate.startOf("day"))) {
                          return Promise.reject(new Error(t.quotation.effectiveDateBeforeExpiryDateError));
                        }
                        return Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <DatePicker
                    variant="borderless"
                    disabled={isHeaderLocked}
                    format="DD/MM/YYYY"
                    placeholder={t.quotation.selectDate}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                    disabledDate={(current) => {
                      if (!current) return false;
                      const contractDate = parseDateSafe(form.getFieldValue("ContractDate"));
                      if (contractDate && current.isBefore(contractDate, "day")) return true;
                      const toDate = parseDateSafe(form.getFieldValue("ToDate"));
                      if (toDate && current.isAfter(toDate, "day")) return true;
                      return false;
                    }}
                    onChange={(date) => {
                      if (date) {
                        const contractDate = parseDateSafe(form.getFieldValue("ContractDate"));
                        if (contractDate && date.startOf("day").isBefore(contractDate.startOf("day"))) {
                          message.warning(t.quotation.effectiveDateAfterContractDateError);
                        }
                        const toDate = parseDateSafe(form.getFieldValue("ToDate"));
                        if (toDate && date.startOf("day").isAfter(toDate.startOf("day"))) {
                          message.warning(t.quotation.effectiveDateBeforeExpiryDateError);
                        }
                      }
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 3: Ngày hết hiệu lực */}
              <Col span={5} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.expiryDate}
                </span>
                <Form.Item
                  name="ToDate"
                  style={{ margin: 0 }}
                  dependencies={["FromDate"]}
                  rules={[
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        const fromDate = parseDateSafe(getFieldValue("FromDate"));
                        const toDate = parseDateSafe(value);
                        if (!toDate || !fromDate) return Promise.resolve();
                        if (toDate.startOf("day").isBefore(fromDate.startOf("day"))) {
                          return Promise.reject(new Error(t.quotation.expiryDateAfterEffectiveDateError));
                        }
                        return Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <DatePicker
                    variant="borderless"
                    disabled={isHeaderLocked}
                    format="DD/MM/YYYY"
                    placeholder={t.quotation.selectDate}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                    disabledDate={(current) => {
                      const fromDate = parseDateSafe(form.getFieldValue("FromDate"));
                      return Boolean(current && fromDate && current.isBefore(fromDate, "day"));
                    }}
                    onChange={(date) => {
                      if (date) {
                        const fromDate = parseDateSafe(form.getFieldValue("FromDate"));
                        if (fromDate && date.startOf("day").isBefore(fromDate.startOf("day"))) {
                          message.warning(t.quotation.expiryDateAfterEffectiveDateError);
                        }
                      }
                    }}
                  />
                </Form.Item>
              </Col>

              {/* Cột 4: Điều khoản thanh toán */}
              <Col span={6} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.paymentTerm}
                </span>
                <Form.Item name="PaymentTerm" style={{ margin: 0 }}>
                  <PaymentTermSelect
                    disabled={isHeaderLocked}
                    placeholder={t.quotation.selectPaymentTerm}
                  />
                </Form.Item>
              </Col>

              {/* Cột 5: Loại tiền */}
              <Col span={3} className="erp-info-cell">
                <span className="erp-info-label">
                  {t.quotation.currency}
                </span>
                <Form.Item name="Currency" style={{ margin: 0 }}>
                  <Select
                    variant="borderless"
                    disabled={isHeaderLocked}
                    suffixIcon={<CaretDownOutlined style={{ fontSize: 10, color: "#94a3b8" }} />}
                    style={{ padding: 0, width: "100%", fontWeight: 400, fontSize: 12.5, color: "#1e293b" }}
                    options={[
                      { value: "VND", label: "VND" },
                      { value: "USD", label: "USD" },
                    ]}
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      </div>

      {/* PHẦN II: THÔNG TIN VẬT TƯ */}
      <QuotationItemsSection
        isEditing={isEditing}
        isReadOnly={isReadOnly}
        editingContract={editingContract}
        submissions={submissions}
        loadingSubmissions={loadingSubmissions}
        onOpenAddItem={onOpenAddItem}
        onOpenEditItem={onOpenEditItem}
        onDeleteSubmission={onDeleteSubmission}
        onRefreshSubmissions={onRefreshSubmissions}
        onOpenImportExcel={onOpenImportExcel}
      />

      {/* POPUP MODAL TỆP ĐÍNH KÈM */}
      <QuotationAttachmentsModal
        open={isAttachmentModalOpen}
        onClose={() => setIsAttachmentModalOpen(false)}
        isReadOnly={isReadOnly}
        attachments={attachments}
        onUploadAttachment={onUploadAttachment}
        onDeleteAttachment={onDeleteAttachment}
        onToggleClientDoc={onToggleClientDoc}
      />
    </div>
  );
}