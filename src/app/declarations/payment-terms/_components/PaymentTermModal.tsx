"use client";

import { useEffect } from "react";
import { Modal, Form, Row, Col, Input, Button, Space, Popconfirm } from "antd";
import { IconDeviceFloppy, IconTrash, IconX } from "@tabler/icons-react";
import { useTranslation } from "@/locales/LanguageContext";
import {
  formatDateTimeDisplay,
  PaymentTermFormPayload,
  PaymentTermRecord,
} from "../types";

interface PaymentTermModalProps {
  open: boolean;
  paymentTerm: PaymentTermRecord | null; // null = Tạo mới, non-null = Chỉnh sửa
  saving?: boolean;
  deleting?: boolean;
  onSave: (values: PaymentTermFormPayload) => Promise<void> | void;
  onDelete?: (record: PaymentTermRecord) => Promise<void> | void;
  onCancel: () => void;
}

export default function PaymentTermModal({
  open,
  paymentTerm,
  saving = false,
  deleting = false,
  onSave,
  onDelete,
  onCancel,
}: PaymentTermModalProps) {
  const { language } = useTranslation();
  const isEn = language === "en";
  const [form] = Form.useForm();

  const isEditing = Boolean(paymentTerm);

  useEffect(() => {
    if (!open) return;
    if (paymentTerm) {
      form.setFieldsValue({
        PteCode: paymentTerm.PteCode || "",
        PteName: paymentTerm.PteName || "",
      });
    } else {
      form.resetFields();
    }
  }, [open, paymentTerm, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      await onSave({
        Id: paymentTerm?.Id,
        PteCode: String(values.PteCode || "").trim(),
        PteName: String(values.PteName || "").trim(),
      });
    } catch {
      // Lỗi validation hiển thị trực tiếp trên từng ô form
    }
  };

  return (
    <Modal
      open={open}
      centered
      destroyOnHidden
      width={840}
      style={{ maxWidth: "calc(100vw - 48px)" }}
      onCancel={onCancel}
      title={
        <span
          style={{
            color: "#008f89",
            fontWeight: 700,
            fontSize: 14,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
          }}
        >
          {isEditing
            ? isEn
              ? "Edit Payment Term"
              : "Cập nhật Điều khoản thanh toán"
            : isEn
            ? "Create Payment Term"
            : "Thêm mới Điều khoản thanh toán"}
        </span>
      }
      footer={
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Space size={8}>
            <Button
              type="primary"
              icon={<IconDeviceFloppy size={15} strokeWidth={2} />}
              loading={saving}
              onClick={handleSubmit}
              style={{
                background: "#008f89",
                borderColor: "#008f89",
                height: 32,
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 500,
                color: "#FFFFFF",
                boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Save" : "Lưu"}
            </Button>

            {isEditing && paymentTerm && onDelete && (
              <Popconfirm
                title={isEn ? "Delete payment term?" : "Xóa điều khoản thanh toán?"}
                description={
                  isEn
                    ? `Confirm deleting "${paymentTerm.PteCode || paymentTerm.PteName}"?`
                    : `Bạn có chắc chắn muốn xóa "${paymentTerm.PteCode || paymentTerm.PteName}"?`
                }
                okText={isEn ? "Delete" : "Xóa"}
                cancelText={isEn ? "Cancel" : "Hủy"}
                okButtonProps={{ danger: true, loading: deleting }}
                onConfirm={() => onDelete(paymentTerm)}
              >
                <Button
                  danger
                  icon={<IconTrash size={15} strokeWidth={1.8} />}
                  loading={deleting}
                  style={{
                    height: 32,
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 500,
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  {isEn ? "Delete" : "Xóa"}
                </Button>
              </Popconfirm>
            )}

            <Button
              icon={<IconX size={15} strokeWidth={1.8} />}
              onClick={onCancel}
              style={{
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Close" : "Đóng"}
            </Button>
          </Space>
        </div>
      }
    >
      <Form form={form} layout="vertical" requiredMark="optional" style={{ marginTop: 8 }}>
        <Row gutter={[12, 4]}>
          <Col xs={24} sm={9}>
            <Form.Item
              name="PteCode"
              label={
                <span className="erp-info-label">
                  {isEn ? "Term Code" : "Mã ĐKTT"} <span style={{ color: "#ef4444" }}>*</span>
                </span>
              }
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: isEn
                    ? "Please enter payment term code."
                    : "Vui lòng nhập mã điều khoản thanh toán.",
                },
              ]}
            >
              <Input
                placeholder={isEn ? "e.g. DK001" : "VD: DK001"}
                maxLength={50}
                style={{
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  borderRadius: 6,
                }}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={15}>
            <Form.Item
              name="PteName"
              label={
                <span className="erp-info-label">
                  {isEn ? "Payment Term Name" : "Tên điều khoản thanh toán"}{" "}
                  <span style={{ color: "#ef4444" }}>*</span>
                </span>
              }
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: isEn
                    ? "Please enter payment term name."
                    : "Vui lòng nhập tên điều khoản thanh toán.",
                },
              ]}
            >
              <Input
                placeholder={
                  isEn
                    ? "e.g. 100% payment within 15 days"
                    : "VD: Thanh toán 100% sau 15 ngày"
                }
                maxLength={500}
                style={{ borderRadius: 6 }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>

      {isEditing && paymentTerm && (
        <div
          className="erp-general-info-card"
          style={{ marginTop: 8, overflow: "hidden" }}
        >
          <Row>
            <Col xs={12} sm={6} className="erp-info-cell">
              <div className="erp-info-label">{isEn ? "Created By" : "Người tạo"}</div>
              <div className="erp-info-value">
                {paymentTerm.CreatedByName || paymentTerm.CreatedBy || "---"}
              </div>
            </Col>
            <Col xs={12} sm={6} className="erp-info-cell">
              <div className="erp-info-label">{isEn ? "Created Date" : "Ngày tạo"}</div>
              <div className="erp-info-value">
                {formatDateTimeDisplay(paymentTerm.CreatedDate)}
              </div>
            </Col>
            <Col xs={12} sm={6} className="erp-info-cell">
              <div className="erp-info-label">{isEn ? "Modified By" : "Người cập nhật"}</div>
              <div className="erp-info-value">
                {paymentTerm.ModifiedByName || paymentTerm.ModifiedBy || "---"}
              </div>
            </Col>
            <Col xs={12} sm={6} className="erp-info-cell" style={{ borderRight: "none" }}>
              <div className="erp-info-label">{isEn ? "Modified Date" : "Ngày cập nhật"}</div>
              <div className="erp-info-value">
                {formatDateTimeDisplay(paymentTerm.ModifiedDate)}
              </div>
            </Col>
          </Row>
        </div>
      )}
    </Modal>
  );
}
