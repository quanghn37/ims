"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  DatePicker,
  Select,
  Checkbox,
  Button,
  Space,
  Typography,
  message,
} from "antd";
import {
  IconDeviceFloppy,
  IconPaperclip,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import ErpAttachmentsModal, {
  AttachmentFile,
  AttachmentFolderKey,
} from "@/components/common/ErpAttachmentsModal";
import { useTranslation } from "@/locales/LanguageContext";
import { useAuth } from "@/lib/auth-context";

const { Text } = Typography;

export interface ContractualWorkType {
  TypeId: number;
  Alias: string;
  Description: string;
  Type: "add" | "deduction" | string;
}

export interface TypicalUnitItem {
  Id: number;
  Unit: string;
}

export interface OrgBudgetItem {
  OrgCode: string;
  OrgName: string;
}

export interface ContractCostItem {
  id: string;
  deductionId?: number;
  submissionId?: number;
  contractId?: number;
  date: string; // YYYY-MM-DD
  workTypeId: number;
  workTypeAlias?: string;
  workTypeName?: string;
  adjustmentType: "add" | "deduction";
  multiplier?: number;
  orgCode: string;
  orgName: string;
  description: string;
  unitId?: number;
  unit: string;
  qty: number;
  unitPrice: number;
  amount: number;
  taxRate: number | string | null;
  taxAmount: number;
  totalAmountWithVat: number;
  notes: string;
  submitApproval: boolean;
  statusCode: number | string;
  statusName: string;
  approvalStatus?: number;
  nDocs?: number;
  isDisabled?: boolean;
  attachments: AttachmentFile[];
}

interface ContractCostFormModalProps {
  open: boolean;
  onCancel: () => void;
  onSave: (item: ContractCostItem) => Promise<boolean | void> | void;
  submitting?: boolean;
  editingItem?: ContractCostItem | null;
  defaultWorkTypeId?: number | null;
  workTypes: ContractualWorkType[];
  loadingWorkTypes?: boolean;
  units: TypicalUnitItem[];
  loadingUnits?: boolean;
  orgOptions: OrgBudgetItem[];
  loadingOrgs?: boolean;
}

const numberFormatter = (val: string | number | undefined) => {
  if (val === undefined || val === null || val === "") return "";
  const [intPart, decPart] = String(val).split(".");
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
};

const numberParser = (val: string | undefined) =>
  (val ? val.replace(/,/g, "") : "") as any;

export default function ContractCostFormModal({
  open,
  onCancel,
  onSave,
  submitting = false,
  editingItem,
  defaultWorkTypeId,
  workTypes,
  loadingWorkTypes = false,
  units,
  loadingUnits = false,
  orgOptions,
  loadingOrgs = false,
}: ContractCostFormModalProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const { user } = useAuth();
  const [form] = Form.useForm();

  const [itemAttachments, setItemAttachments] = useState<AttachmentFile[]>([]);
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);

  const watchedQty = Form.useWatch("qty", form) ?? 0;
  const watchedUnitPrice = Form.useWatch("unitPrice", form) ?? 0;
  const watchedTaxRate = Form.useWatch("taxRate", form) ?? 8;
  const watchedTaxAmount = Form.useWatch("taxAmount", form) ?? 0;
  const watchedWorkTypeId = Form.useWatch("workTypeId", form);

  const rawAmount = useMemo(() => {
    return Number(watchedQty || 0) * Number(watchedUnitPrice || 0);
  }, [watchedQty, watchedUnitPrice]);

  const totalWithVat = useMemo(() => {
    return rawAmount + Number(watchedTaxAmount || 0);
  }, [rawAmount, watchedTaxAmount]);

  const selectedWorkType = useMemo(() => {
    return workTypes.find((w) => Number(w.TypeId) === Number(watchedWorkTypeId));
  }, [workTypes, watchedWorkTypeId]);

  // Danh sách Nhóm công việc phân nhóm Cộng thêm / Giảm trừ (chuẩn chấm tròn màu, không dùng Tag viền)
  const groupedWorkTypeOptions = useMemo(() => {
    const addItems = workTypes.filter((w) => String(w.Type).toLowerCase() === "add");
    const dedItems = workTypes.filter((w) => String(w.Type).toLowerCase() !== "add");

    const mapOpt = (w: ContractualWorkType) => {
      const isAdd = String(w.Type).toLowerCase() === "add";
      return {
        value: Number(w.TypeId),
        label: (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                backgroundColor: isAdd ? "#10b981" : "#ef4444",
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            <span>{w.Description}</span>
          </span>
        ),
        searchText: `${w.Description} ${w.Alias} ${w.TypeId}`.toLowerCase(),
      };
    };

    const groups: any[] = [];
    if (addItems.length > 0) {
      groups.push({
        label: isEn ? `Addition (${addItems.length})` : `Cộng thêm (${addItems.length})`,
        options: addItems.map(mapOpt),
      });
    }
    if (dedItems.length > 0) {
      groups.push({
        label: isEn ? `Deduction (${dedItems.length})` : `Giảm trừ (${dedItems.length})`,
        options: dedItems.map(mapOpt),
      });
    }
    return groups;
  }, [workTypes, isEn]);

  // Danh sách OrgCode chọn từ API (kèm mô tả để tìm kiếm nhanh)
  const orgSelectOptions = useMemo(() => {
    const map = new Map<string, OrgBudgetItem>();
    orgOptions.forEach((o) => {
      const code = String(o.OrgCode || "").trim();
      if (code && !map.has(code)) {
        map.set(code, { OrgCode: code, OrgName: String(o.OrgName || "").trim() });
      }
    });
    if (editingItem?.orgCode && !map.has(editingItem.orgCode)) {
      map.set(editingItem.orgCode, {
        OrgCode: editingItem.orgCode,
        OrgName: editingItem.orgName || "",
      });
    }

    return Array.from(map.values()).map((o) => ({
      value: o.OrgCode,
      orgName: o.OrgName,
      label: (
        <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", color: "#008f89", fontWeight: 500 }}>
          {o.OrgCode}
        </span>
      ),
      optionDisplay: o.OrgName ? `${o.OrgCode} - ${o.OrgName}` : o.OrgCode,
      searchText: `${o.OrgCode} ${o.OrgName}`.toLowerCase(),
    }));
  }, [orgOptions, editingItem]);

  // Danh sách Đơn vị tính chọn từ API get-typical-unit
  const unitSelectOptions = useMemo(() => {
    const opts = units.map((u) => ({
      value: Number(u.Id),
      unitLabel: u.Unit,
      label: u.Unit,
      searchText: String(u.Unit || "").toLowerCase(),
    }));
    if (editingItem?.unit) {
      const matchedById =
        editingItem.unitId !== undefined &&
        opts.some((o) => o.value === Number(editingItem.unitId));
      const matchedByName = opts.some(
        (o) => String(o.unitLabel || "").trim().toLowerCase() === String(editingItem.unit).trim().toLowerCase()
      );
      if (!matchedById && !matchedByName) {
        opts.unshift({
          value: editingItem.unitId !== undefined ? Number(editingItem.unitId) : -1,
          unitLabel: editingItem.unit,
          label: editingItem.unit,
          searchText: String(editingItem.unit || "").toLowerCase(),
        });
      }
    }
    return opts;
  }, [units, editingItem]);

  // Khởi tạo giá trị form khi mở
  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      let resolvedUnitId = editingItem.unitId;
      if (resolvedUnitId === undefined && editingItem.unit) {
        const matchedUnit = units.find(
          (u) => String(u.Unit || "").trim().toLowerCase() === String(editingItem.unit).trim().toLowerCase()
        );
        resolvedUnitId = matchedUnit ? Number(matchedUnit.Id) : -1;
      }
      form.setFieldsValue({
        date: editingItem.date ? dayjs(editingItem.date) : dayjs(),
        workTypeId: editingItem.workTypeId,
        orgCode: editingItem.orgCode,
        orgName: editingItem.orgName,
        description: editingItem.description,
        unitId: resolvedUnitId,
        qty: editingItem.qty,
        unitPrice: editingItem.unitPrice,
        taxRate:
          editingItem.taxRate !== null &&
          editingItem.taxRate !== undefined &&
          editingItem.taxRate !== ""
            ? Number(editingItem.taxRate) > 0 && Number(editingItem.taxRate) <= 1
              ? Math.round(Number(editingItem.taxRate) * 100)
              : Number(editingItem.taxRate)
            : undefined,
        taxAmount: editingItem.taxAmount ?? 0,
        notes: editingItem.notes || "",
        submitApproval: Boolean(editingItem.submitApproval),
      });
      setItemAttachments(Array.isArray(editingItem.attachments) ? [...editingItem.attachments] : []);
    } else {
      const initialWtId =
        defaultWorkTypeId ?? (workTypes.length > 0 ? Number(workTypes[0].TypeId) : undefined);
      const initialUnitId = units.length > 0 ? Number(units[0].Id) : undefined;
      form.setFieldsValue({
        date: dayjs(),
        workTypeId: initialWtId,
        orgCode: undefined,
        orgName: "",
        description: "",
        unitId: initialUnitId,
        qty: 1,
        unitPrice: 0,
        taxRate: 8,
        taxAmount: 0,
        notes: "",
        submitApproval: false,
      });
      setItemAttachments([]);
    }
  }, [open, editingItem, defaultWorkTypeId, workTypes, units, form]);

  // Tự động cập nhật Tiền thuế khi thay đổi Khối lượng, Đơn giá hoặc Thuế suất
  const recalcTaxAmount = (nextQty?: number, nextPrice?: number, nextTaxRate?: number) => {
    const q = nextQty !== undefined ? nextQty : Number(form.getFieldValue("qty") || 0);
    const p = nextPrice !== undefined ? nextPrice : Number(form.getFieldValue("unitPrice") || 0);
    const r = nextTaxRate !== undefined ? nextTaxRate : Number(form.getFieldValue("taxRate") ?? 0);
    const amt = Number(q || 0) * Number(p || 0);
    const tax = Math.round((amt * Number(r || 0)) / 100);
    form.setFieldValue("taxAmount", tax);
  };

  const handleOrgCodeChange = (code: string) => {
    const found = orgSelectOptions.find((o) => o.value === code);
    form.setFieldValue("orgName", found?.orgName || "");
  };

  const handleUploadAttachment = (options: any, folder?: AttachmentFolderKey) => {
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
    setItemAttachments((prev) => [newFile, ...prev]);
    options?.onSuccess?.("ok");
    message.success(
      isEn ? `Attached "${newFile.fileName}"` : `Đã đính kèm "${newFile.fileName}"`
    );
  };

  const handleDeleteAttachment = (id: string) => {
    setItemAttachments((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const wt = workTypes.find((w) => Number(w.TypeId) === Number(values.workTypeId));
      const unitObj = units.find((u) => Number(u.Id) === Number(values.unitId));
      const qty = Number(values.qty || 0);
      const unitPrice = Number(values.unitPrice || 0);
      const amount = qty * unitPrice;
      const taxRate = Number(values.taxRate ?? 0);
      const taxAmount = Number(values.taxAmount ?? Math.round((amount * taxRate) / 100));
      const totalAmountWithVat = amount + taxAmount;
      const submitApproval = Boolean(values.submitApproval);

      const prevApproved = editingItem?.statusCode === 3;
      const statusCode = prevApproved ? 3 : submitApproval ? 2 : 0;
      const statusName = prevApproved
        ? isEn
          ? "Approved"
          : "Đã duyệt"
        : submitApproval
        ? isEn
          ? "In-Review"
          : "Chờ duyệt"
        : isEn
        ? "Draft"
        : "Bản nháp";

      const payload: ContractCostItem = {
        id: editingItem?.id || `cost_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        deductionId: editingItem?.deductionId,
        submissionId: editingItem?.submissionId,
        contractId: editingItem?.contractId,
        date: values.date ? values.date.format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
        workTypeId: Number(values.workTypeId),
        workTypeAlias: wt?.Alias || editingItem?.workTypeAlias || "",
        workTypeName: wt?.Description || editingItem?.workTypeName || "",
        adjustmentType:
          String(wt?.Type || editingItem?.adjustmentType || "add").toLowerCase() === "deduction"
            ? "deduction"
            : "add",
        orgCode: String(values.orgCode || "").trim(),
        orgName: String(values.orgName || "").trim(),
        description: String(values.description || "").trim(),
        unitId: values.unitId !== undefined ? Number(values.unitId) : undefined,
        unit: unitObj?.Unit || editingItem?.unit || "-",
        qty,
        unitPrice,
        amount,
        taxRate,
        taxAmount,
        totalAmountWithVat,
        notes: String(values.notes || "").trim(),
        submitApproval,
        statusCode,
        statusName,
        attachments: [...itemAttachments],
      };

      await onSave(payload);
    } catch {
      // Ant Design Form validation hiển thị lỗi trực tiếp trên trường
    }
  };

  return (
    <>
      <Modal
        open={open}
        onCancel={onCancel}
        width={1060}
        centered
        wrapStyle={{ paddingLeft: 60, boxSizing: "border-box" }}
        style={{ maxWidth: "calc(100vw - 120px)" }}
        destroyOnClose={false}
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                width: 6,
                height: 18,
                borderRadius: 99,
                background: "#008f89",
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            <Text strong style={{ fontSize: 15, color: "#123443" }}>
              {editingItem
                ? isEn
                  ? "Update Cost Adjustment"
                  : "Cập nhật Chi phí"
                : isEn
                ? "Create Cost Adjustment"
                : "Tạo mới Chi phí"}
            </Text>
          </div>
        }
        styles={{
          header: {
            borderBottom: "1px solid #e2e8f0",
            paddingBottom: 12,
            marginBottom: 0,
          },
          body: { padding: "18px 22px 12px 22px" },
          footer: {
            borderTop: "1px solid #e2e8f0",
            paddingTop: 12,
            marginTop: 8,
          },
        }}
        footer={
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
            {/* Trái: Nút Đính kèm File mở <ErpAttachmentsModal> chuẩn dự án */}
            <Button
              icon={<IconPaperclip size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={() => setIsAttachModalOpen(true)}
              style={{
                height: 34,
                borderRadius: 6,
                borderColor: "#cbd5e1",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Attach Files" : "Đính kèm File"}
              {itemAttachments.length > 0 && (
                <span
                  style={{
                    background: "#eef8f6",
                    color: "#008f89",
                    borderRadius: 10,
                    padding: "0 7px",
                    fontSize: 11,
                    fontWeight: 600,
                    marginLeft: 6,
                  }}
                >
                  {itemAttachments.length}
                </span>
              )}
            </Button>

            {/* Phải: Nút Hủy & Lưu */}
            <Space size={8}>
              <Button
                onClick={onCancel}
                style={{
                  height: 34,
                  borderRadius: 6,
                  borderColor: "#cbd5e1",
                  color: "#334155",
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                {t.common.cancel}
              </Button>
              <Button
                type="primary"
                icon={<IconDeviceFloppy size={15} strokeWidth={1.8} />}
                onClick={handleSubmit}
                loading={submitting}
                style={{
                  background: "#008f89",
                  borderColor: "#008f89",
                  height: 34,
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 500,
                  color: "#FFFFFF",
                  boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                }}
              >
                {isEn ? "Save Cost" : "Lưu chi phí"}
              </Button>
            </Space>
          </div>
        }
      >
        <style>{`
          .erp-cost-wireframe-form .ant-form-item {
            margin-bottom: 0 !important;
          }
          .erp-cost-wireframe-form .ant-form-item-label {
            padding-bottom: 5px !important;
          }
          .erp-cost-wireframe-form .ant-form-item-label > label {
            font-size: 12.5px !important;
            font-weight: 700 !important;
            color: #334155 !important;
            height: auto !important;
          }
          .erp-cost-wireframe-form .ant-input,
          .erp-cost-wireframe-form .ant-picker,
          .erp-cost-wireframe-form .ant-input-number,
          .erp-cost-wireframe-form .ant-select-single .ant-select-selector {
            border-radius: 6px !important;
            border-color: #cbd5e1 !important;
            font-size: 13px !important;
          }
          .erp-cost-wireframe-form .ant-input,
          .erp-cost-wireframe-form .ant-picker,
          .erp-cost-wireframe-form .ant-input-number,
          .erp-cost-wireframe-form .ant-select-single {
            height: 36px !important;
          }
          .erp-cost-wireframe-form .ant-input-number {
            width: 100% !important;
            display: flex !important;
            align-items: center !important;
          }
          .erp-cost-wireframe-form .ant-input-number-input {
            height: 34px !important;
            font-size: 13px !important;
          }
          .erp-cost-wireframe-form .erp-num-right .ant-input-number-input {
            text-align: right !important;
          }
          .erp-cost-wireframe-form textarea.ant-input {
            height: auto !important;
            padding: 8px 11px !important;
          }
          .erp-cost-wireframe-form .ant-input:focus,
          .erp-cost-wireframe-form .ant-input-focused,
          .erp-cost-wireframe-form .ant-picker-focused,
          .erp-cost-wireframe-form .ant-input-number-focused,
          .erp-cost-wireframe-form .ant-select-focused .ant-select-selector {
            border-color: #008f89 !important;
            box-shadow: 0 0 0 2px rgba(0, 143, 137, 0.12) !important;
          }
          .erp-cost-wireframe-form .erp-readonly-box {
            background: #f8fafc !important;
            border-color: #dce5e6 !important;
            color: #123443 !important;
            cursor: default !important;
          }
          .erp-cost-wireframe-form .erp-readonly-total {
            background: #eef8f6 !important;
            border-color: #b2ded9 !important;
            color: #008f89 !important;
            font-weight: 700 !important;
            cursor: default !important;
          }
        `}</style>

        <Form form={form} layout="vertical" className="erp-cost-wireframe-form">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* HÀNG 1: Ngày | Nhóm công việc */}
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item
                  name="date"
                  label={isEn ? "Date" : "Ngày"}
                  rules={[{ required: true, message: isEn ? "Required" : "Vui lòng chọn ngày" }]}
                >
                  <DatePicker
                    format="DD/MM/YYYY"
                    placeholder="DD/MM/YYYY"
                    allowClear={false}
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>

              <Col span={16}>
                <Form.Item
                  name="workTypeId"
                  label={isEn ? "Work Type" : "Nhóm công việc"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Select work type" : "Vui lòng chọn nhóm công việc",
                    },
                  ]}
                >
                  <Select
                    showSearch
                    loading={loadingWorkTypes}
                    placeholder={isEn ? "Select work type..." : "Chọn nhóm công việc..."}
                    options={groupedWorkTypeOptions}
                    filterOption={(input, option: any) =>
                      String(option?.searchText || "").includes(input.toLowerCase())
                    }
                  />
                </Form.Item>
                {selectedWorkType && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 11.5,
                      color: "#475569",
                      marginTop: 4,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        backgroundColor:
                          String(selectedWorkType.Type).toLowerCase() === "add"
                            ? "#10b981"
                            : "#ef4444",
                        display: "inline-block",
                      }}
                    />
                    <span>
                      {isEn ? "Adjustment type:" : "Loại điều chỉnh:"}{" "}
                      <strong style={{ color: "#123443" }}>
                        {String(selectedWorkType.Type).toLowerCase() === "add"
                          ? isEn
                            ? "Addition to Contract"
                            : "Cộng thêm vào giá trị HĐ"
                          : isEn
                          ? "Deduction from Contract"
                          : "Giảm trừ giá trị HĐ"}
                      </strong>
                    </span>
                  </div>
                )}
              </Col>
            </Row>

            {/* HÀNG 2: Mã ngân sách | Hạng mục ngân sách */}
            <Row gutter={16}>
              <Col span={9}>
                <Form.Item
                  name="orgCode"
                  label={isEn ? "Budget Code" : "Mã ngân sách"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Select Budget Code" : "Vui lòng chọn Mã ngân sách",
                    },
                  ]}
                >
                  <Select
                    showSearch
                    allowClear
                    loading={loadingOrgs}
                    placeholder={isEn ? "Select Budget Code..." : "Chọn Mã ngân sách..."}
                    onChange={handleOrgCodeChange}
                    optionLabelProp="label"
                    popupMatchSelectWidth={false}
                    styles={{ popup: { root: { minWidth: 540, maxWidth: 760 } } }}
                    options={orgSelectOptions}
                    optionRender={(oriOption: any) => (
                      <div
                        style={{
                          fontSize: 12.5,
                          lineHeight: 1.35,
                          whiteSpace: "normal",
                          wordBreak: "break-word",
                          padding: "2px 0",
                        }}
                      >
                        <span
                          style={{
                            fontFamily:
                              "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                            color: "#008f89",
                            fontWeight: 600,
                          }}
                        >
                          {oriOption.data.value}
                        </span>
                        {oriOption.data.orgName && (
                          <span style={{ color: "#475569", marginLeft: 6 }}>
                            - {oriOption.data.orgName}
                          </span>
                        )}
                      </div>
                    )}
                    filterOption={(input, option: any) =>
                      String(option?.searchText || "").includes(input.toLowerCase())
                    }
                  />
                </Form.Item>
              </Col>

              <Col span={15}>
                <Form.Item name="orgName" label={isEn ? "Budget Item" : "Hạng mục ngân sách"}>
                  <Input
                    readOnly
                    className="erp-readonly-box"
                    placeholder={isEn ? "Auto-filled by Budget Code" : "Tự động hiển thị theo Mã ngân sách"}
                  />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 3: Mô tả */}
            <Form.Item
              name="description"
              label={isEn ? "Description" : "Mô tả"}
              rules={[
                {
                  required: true,
                  message: isEn ? "Enter description" : "Vui lòng nhập mô tả",
                },
              ]}
            >
              <Input
                placeholder={
                  isEn
                    ? "Enter cost adjustment description..."
                    : "Nhập nội dung mô tả khoản chi phí / điều chỉnh..."
                }
              />
            </Form.Item>

            {/* HÀNG 4: Đơn vị tính | Khối lượng | Đơn giá | Thành tiền */}
            <Row gutter={16}>
              <Col span={6}>
                <Form.Item
                  name="unitId"
                  label={isEn ? "Unit" : "Đơn vị tính"}
                  rules={[{ required: true, message: isEn ? "Required" : "Chọn ĐVT" }]}
                >
                  <Select
                    showSearch
                    loading={loadingUnits}
                    placeholder={isEn ? "Select unit" : "Chọn ĐVT"}
                    options={unitSelectOptions}
                    filterOption={(input, option: any) =>
                      String(option?.searchText || "").includes(input.toLowerCase())
                    }
                  />
                </Form.Item>
              </Col>

              <Col span={6}>
                <Form.Item
                  name="qty"
                  label={isEn ? "Quantity" : "Khối lượng"}
                  className="erp-num-right"
                  rules={[{ required: true, message: isEn ? "Required" : "Nhập khối lượng" }]}
                >
                  <InputNumber
                    min={0}
                    placeholder="0"
                    formatter={numberFormatter}
                    parser={numberParser}
                    onChange={(val) => recalcTaxAmount(Number(val || 0), undefined, undefined)}
                  />
                </Form.Item>
              </Col>

              <Col span={6}>
                <Form.Item
                  name="unitPrice"
                  label={isEn ? "Unit Price" : "Đơn giá"}
                  className="erp-num-right"
                  rules={[{ required: true, message: isEn ? "Required" : "Nhập đơn giá" }]}
                >
                  <InputNumber
                    min={0}
                    placeholder="0"
                    formatter={numberFormatter}
                    parser={numberParser}
                    onChange={(val) => recalcTaxAmount(undefined, Number(val || 0), undefined)}
                  />
                </Form.Item>
              </Col>

              <Col span={6}>
                <Form.Item label={isEn ? "Amount" : "Thành tiền"}>
                  <Input
                    readOnly
                    className="erp-readonly-box"
                    style={{ textAlign: "right", fontWeight: 600 }}
                    value={rawAmount.toLocaleString("vi-VN")}
                  />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 5: Thuế suất | Tiền thuế | Thành tiền sau thuế */}
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item
                  name="taxRate"
                  label={isEn ? "Tax Rate (VAT)" : "Thuế suất (VAT)"}
                >
                  <Select
                    options={[
                      { value: 0, label: "0%" },
                      { value: 5, label: "5%" },
                      { value: 8, label: "8%" },
                      { value: 10, label: "10%" },
                    ]}
                    onChange={(val) => recalcTaxAmount(undefined, undefined, Number(val ?? 0))}
                  />
                </Form.Item>
              </Col>

              <Col span={8}>
                <Form.Item
                  name="taxAmount"
                  label={`${isEn ? "Tax Amount" : "Tiền thuế"} (${Number(watchedTaxRate ?? 0)}%)`}
                  className="erp-num-right"
                >
                  <InputNumber
                    min={0}
                    placeholder="0"
                    formatter={numberFormatter}
                    parser={numberParser}
                  />
                </Form.Item>
              </Col>

              <Col span={8}>
                <Form.Item label={isEn ? "Total (incl. VAT)" : "Thành tiền sau thuế"}>
                  <Input
                    readOnly
                    className="erp-readonly-total"
                    style={{ textAlign: "right" }}
                    value={totalWithVat.toLocaleString("vi-VN")}
                  />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 6: Ghi chú */}
            <Form.Item name="notes" label={isEn ? "Notes" : "Ghi chú"}>
              <Input.TextArea
                rows={3}
                placeholder={
                  isEn
                    ? "Additional notes, supporting document reference..."
                    : "Nhập ghi chú đính kèm (số biên bản, căn cứ điều chỉnh...)"
                }
              />
            </Form.Item>

            {/* HÀNG 7: Checkbox Trình duyệt? tách riêng độc lập */}
            <div style={{ paddingTop: 2 }}>
              <Form.Item name="submitApproval" valuePropName="checked">
                <Checkbox>
                  <span style={{ fontWeight: 600, fontSize: 13, color: "#123443" }}>
                    {isEn ? "Submit for Approval?" : "Trình duyệt?"}
                  </span>
                </Checkbox>
              </Form.Item>
            </div>
          </div>
        </Form>
      </Modal>

      {/* CỬA SỔ TỆP ĐÍNH KÈM DÙNG CHUNG CHUẨN DỰ ÁN (GEMINI.md Mục 3) */}
      <ErpAttachmentsModal
        open={isAttachModalOpen}
        onCancel={() => setIsAttachModalOpen(false)}
        title={isEn ? "Cost Adjustment Attachments" : "Tệp đính kèm Chi phí"}
        attachments={itemAttachments}
        onUploadAttachment={handleUploadAttachment}
        onDeleteAttachment={handleDeleteAttachment}
        maxSizeMB={50}
      />
    </>
  );
}
