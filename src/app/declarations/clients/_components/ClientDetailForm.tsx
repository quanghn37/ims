"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Form,
  Row,
  Col,
  Input,
  Select,
  Button,
  Space,
  Typography,
  Popconfirm,
  Tabs,
  Tooltip,
} from "antd";
import {
  IconDeviceFloppy,
  IconTrash,
  IconX,
  IconBuildingCommunity,
  IconSignature,
} from "@tabler/icons-react";
import { ErpDetailContainer } from "@/components/layout/ErpPageContainer";
import { useTranslation } from "@/locales/LanguageContext";
import { CLIENT_GROUP_OPTIONS, ClientFormPayload, ClientRecord } from "../types";
import ClientDigitalSignTab from "./ClientDigitalSignTab";

const { Text } = Typography;

interface ClientDetailFormProps {
  client: ClientRecord | null; // null = Tạo mới, non-null = Chỉnh sửa
  saving?: boolean;
  deleting?: boolean;
  onSave: (values: ClientFormPayload) => Promise<void> | void;
  onDelete?: (client: ClientRecord) => Promise<void> | void;
  onClose: () => void;
}

export default function ClientDetailForm({
  client,
  saving = false,
  deleting = false,
  onSave,
  onDelete,
  onClose,
}: ClientDetailFormProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState<string>("general");

  const isEditing = Boolean(client);

  // Danh sách Nhóm đối tượng (tự động bao gồm giá trị hiện có nếu nằm ngoài danh sách mặc định)
  const groupSelectOptions = useMemo(() => {
    const opts = CLIENT_GROUP_OPTIONS.map((o) => ({
      value: o.value,
      label: isEn ? o.labelEn : o.labelVi,
    }));
    const existingGroup = client?.ClientGroup ? String(client.ClientGroup).trim() : "";
    if (
      existingGroup &&
      !opts.some((o) => o.value.toLowerCase() === existingGroup.toLowerCase())
    ) {
      opts.unshift({ value: existingGroup, label: existingGroup });
    }
    return opts;
  }, [client?.ClientGroup, isEn]);

  useEffect(() => {
    setActiveTab("general");
    if (client) {
      form.setFieldsValue({
        ClientGroup: client.ClientGroup || undefined,
        VenCode: client.VenCode || "",
        CompanyName: client.CompanyName || "",
        ClientAlias: client.ClientAlias || "",
        TaxID: client.TaxID || "",
        PhoneMain: client.PhoneMain || "",
        EmailMain: client.EmailMain || "",
        IsActive: client.IsActive !== false,
        Address: client.Address || "",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        IsActive: true,
      });
    }
  }, [client, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      await onSave({
        ClientID: client?.ClientID,
        ClientGroup: values.ClientGroup || null,
        VenCode: String(values.VenCode || "").trim(),
        CompanyName: String(values.CompanyName || "").trim(),
        ClientAlias: String(values.ClientAlias || "").trim(),
        TaxID: String(values.TaxID || "").trim(),
        PhoneMain: String(values.PhoneMain || "").trim(),
        EmailMain: String(values.EmailMain || "").trim(),
        IsActive: values.IsActive !== false,
        Address: String(values.Address || "").trim(),
      });
    } catch {
      // Lỗi validation hiển thị trực tiếp trên từng ô form
    }
  };

  // Nội dung Tab 1: Thông tin chung
  const generalTabContent = (
    <div>
      {/* Header nội bộ Tab Thông tin chung: Lưu | Xóa */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          paddingBottom: 10,
          marginBottom: 16,
          borderBottom: "1px solid #eef2f3",
        }}
      >
        <Text
          strong
          style={{
            fontSize: 13,
            color: "#008f89",
            fontWeight: 700,
            textTransform: "uppercase",
          }}
        >
          {isEn ? "General Information" : "Thông tin chung đối tượng"}
        </Text>

        <Space size={8}>
          <Button
            type="primary"
            icon={<IconDeviceFloppy size={15} strokeWidth={1.8} />}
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

          {isEditing && client && onDelete && (
            <Popconfirm
              title={
                isEn
                  ? "Delete this business partner?"
                  : "Xác nhận xóa Đối tượng này?"
              }
              description={
                isEn
                  ? `Are you sure you want to delete "${client.CompanyName}"?`
                  : `Bạn có chắc chắn muốn xóa "${client.CompanyName}"?`
              }
              onConfirm={() => onDelete(client)}
              okText={t.common.delete}
              cancelText={t.common.cancel}
              okButtonProps={{ danger: true, loading: deleting }}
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
                {t.common.delete}
              </Button>
            </Popconfirm>
          )}
        </Space>
      </div>

      {/* FORM 3 HÀNG CHUẨN WIREFRAME */}
      <Form form={form} layout="vertical" className="erp-client-detail-form">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* HÀNG 1: Nhóm đối tượng | Mã đối tượng | Tên công ty / Đối tượng * | Tên viết tắt */}
          <Row gutter={16}>
            <Col xs={24} md={4}>
              <Form.Item
                name="ClientGroup"
                label={isEn ? "Group" : "Nhóm đối tượng"}
              >
                <Select
                  allowClear
                  showSearch
                  placeholder={isEn ? "Select group..." : "Chọn nhóm..."}
                  options={groupSelectOptions}
                  filterOption={(input, option) =>
                    String(option?.label || "")
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={4}>
              <Form.Item
                name="VenCode"
                label={isEn ? "Partner Code" : "Mã đối tượng"}
              >
                <Input
                  className="erp-mono-input"
                  placeholder={isEn ? "e.g. 22773" : "VD: 22773"}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={10}>
              <Form.Item
                name="CompanyName"
                label={isEn ? "Company / Partner Name" : "Tên công ty / Đối tượng"}
                rules={[
                  {
                    required: true,
                    message: isEn
                      ? "Please enter partner name"
                      : "Vui lòng nhập tên công ty / đối tượng",
                  },
                ]}
              >
                <Input
                  placeholder={
                    isEn
                      ? "Enter full company / partner name..."
                      : "Nhập tên đầy đủ công ty / đối tượng..."
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={6}>
              <Form.Item
                name="ClientAlias"
                label={isEn ? "Alias" : "Tên viết tắt"}
              >
                <Input
                  placeholder={isEn ? "Enter short name..." : "Nhập tên viết tắt..."}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* HÀNG 2: Mã số thuế * | Số điện thoại | Email | Hiệu lực */}
          <Row gutter={16}>
            <Col xs={24} md={5}>
              <Form.Item
                name="TaxID"
                label={isEn ? "Tax ID" : "Mã số thuế"}
                rules={[
                  {
                    required: true,
                    message: isEn ? "Please enter Tax ID" : "Vui lòng nhập mã số thuế",
                  },
                ]}
              >
                <Input
                  className="erp-mono-input"
                  placeholder={isEn ? "e.g. 0318437264" : "VD: 0318437264"}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={6}>
              <Form.Item
                name="PhoneMain"
                label={isEn ? "Phone" : "Số điện thoại"}
              >
                <Input
                  className="erp-mono-input"
                  placeholder={isEn ? "e.g. 0901472482" : "VD: 0901472482"}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="EmailMain"
                label="Email"
                rules={[
                  {
                    type: "email",
                    message: isEn ? "Invalid email format" : "Định dạng email không hợp lệ",
                  },
                ]}
              >
                <Input placeholder="VD: contact@company.com" />
              </Form.Item>
            </Col>

            <Col xs={24} md={5}>
              <Form.Item
                name="IsActive"
                label={isEn ? "Status" : "Hiệu lực"}
              >
                <Select
                  options={[
                    {
                      value: true,
                      label: (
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
                          <span>{isEn ? "Active" : "Đang hiệu lực"}</span>
                        </span>
                      ),
                    },
                    {
                      value: false,
                      label: (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: "50%",
                              backgroundColor: "#94a3b8",
                              display: "inline-block",
                            }}
                          />
                          <span>{isEn ? "Inactive" : "Không hiệu lực"}</span>
                        </span>
                      ),
                    },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* HÀNG 3: Địa chỉ (Full Width) */}
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="Address"
                label={isEn ? "Address" : "Địa chỉ"}
              >
                <Input.TextArea
                  rows={3}
                  placeholder={
                    isEn ? "Enter registered office address..." : "Nhập địa chỉ trụ sở chính..."
                  }
                />
              </Form.Item>
            </Col>
          </Row>
        </div>
      </Form>
    </div>
  );

  // Danh sách Tabs (dễ dàng mở rộng thêm nhiều tab con liên quan tới ClientID về sau)
  const tabItems = [
    {
      key: "general",
      label: (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <IconBuildingCommunity size={15} strokeWidth={1.8} />
          <span>{isEn ? "GENERAL INFO" : "THÔNG TIN CHUNG"}</span>
        </span>
      ),
      children: generalTabContent,
    },
    {
      key: "digital_sign",
      disabled: !isEditing,
      label: (
        <Tooltip
          title={
            !isEditing
              ? isEn
                ? "Please save General Info first"
                : "Vui lòng lưu Thông tin chung trước để khai báo Thông tin ký số"
              : ""
          }
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <IconSignature size={15} strokeWidth={1.8} />
            <span>{isEn ? "DIGITAL SIGNING" : "THÔNG TIN KÝ SỐ"}</span>
          </span>
        </Tooltip>
      ),
      children:
        isEditing && client ? (
          <ClientDigitalSignTab
            clientId={client.ClientID}
            active={activeTab === "digital_sign"}
          />
        ) : null,
    },
  ];

  return (
    <ErpDetailContainer padding="12px 20px">
      <style>{`
        .erp-client-detail-form .ant-form-item {
          margin-bottom: 0 !important;
        }
        .erp-client-detail-form .ant-form-item-label {
          padding-bottom: 5px !important;
        }
        .erp-client-detail-form .ant-form-item-label > label {
          font-size: 12.5px !important;
          font-weight: 700 !important;
          color: #334155 !important;
          height: auto !important;
        }
        .erp-client-detail-form .ant-input,
        .erp-client-detail-form .ant-input-affix-wrapper,
        .erp-client-detail-form .ant-picker,
        .erp-client-detail-form .ant-select-single .ant-select-selector {
          border-radius: 6px !important;
          border-color: #cbd5e1 !important;
          font-size: 13px !important;
        }
        .erp-client-detail-form .ant-input,
        .erp-client-detail-form .ant-input-affix-wrapper,
        .erp-client-detail-form .ant-picker,
        .erp-client-detail-form .ant-select-single {
          height: 36px !important;
        }
        .erp-client-detail-form .ant-input-affix-wrapper > input.ant-input {
          height: auto !important;
        }
        .erp-client-detail-form textarea.ant-input {
          height: auto !important;
          padding: 8px 11px !important;
        }
        .erp-client-detail-form .ant-input:focus,
        .erp-client-detail-form .ant-input-focused,
        .erp-client-detail-form .ant-input-affix-wrapper-focused,
        .erp-client-detail-form .ant-picker-focused,
        .erp-client-detail-form .ant-select-focused .ant-select-selector {
          border-color: #008f89 !important;
          box-shadow: 0 0 0 2px rgba(0, 143, 137, 0.12) !important;
        }
        .erp-client-detail-form .erp-mono-input,
        .erp-client-detail-form .erp-mono-input input {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
        }
        .erp-client-tabs .ant-tabs-nav {
          margin-bottom: 16px !important;
        }
        .erp-client-tabs .ant-tabs-tab {
          font-size: 12.5px !important;
          font-weight: 600 !important;
          padding: 8px 14px !important;
        }
        .erp-client-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
          color: #008f89 !important;
        }
        .erp-client-tabs .ant-tabs-ink-bar {
          background: #008f89 !important;
        }
      `}</style>

      {/* THANH TIÊU ĐỀ ĐỊNH DANH ĐỐI TƯỢNG CỐ ĐỊNH TRÊN CÙNG */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          paddingBottom: 10,
          marginBottom: 8,
          borderBottom: "1px solid #dce5e6",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span
            style={{
              width: 5,
              height: 18,
              borderRadius: 99,
              background: "#008f89",
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <Text strong style={{ fontSize: 14, color: "#123443" }}>
            {isEditing
              ? client?.CompanyName || (isEn ? "Business Partner Detail" : "Chi tiết Đối tượng")
              : isEn
              ? "Create New Business Partner"
              : "Tạo mới Đối tượng"}
          </Text>
        </div>

        <Button
          icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
          onClick={onClose}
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
          {t.common.close}
        </Button>
      </div>

      {/* THANH TABS ĐA MỤC LIÊN QUAN ĐẾN ĐỐI TƯỢNG */}
      <Tabs
        className="erp-client-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
      />
    </ErpDetailContainer>
  );
}
