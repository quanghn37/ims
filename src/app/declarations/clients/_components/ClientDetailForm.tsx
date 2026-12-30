"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import {
  App,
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
  Tag,
} from "antd";
import {
  IconDeviceFloppy,
  IconTrash,
  IconX,
  IconBuildingCommunity,
  IconSignature,
  IconCloudDownload,
  IconSearch,
  IconChevronRight,
} from "@tabler/icons-react";
import { ErpDetailContainer } from "@/components/layout/ErpPageContainer";
import { useTranslation } from "@/locales/LanguageContext";
import { CLIENT_GROUP_OPTIONS, ClientFormPayload, ClientRecord } from "../types";
import ClientDigitalSignTab from "./ClientDigitalSignTab";

const { Text } = Typography;

const UPPER_ABBREVIATIONS = new Set([
  "TNHH",
  "MTV",
  "CP",
  "TM",
  "DV",
  "SX",
  "XD",
  "XNK",
  "VT",
  "ĐT",
  "PT",
  "QLDA",
  "HTX",
  "DNTN",
  "TP",
  "HCM",
  "HN",
  "VN",
  "KCN",
  "CNTT",
  "PCCC",
  "BĐS",
  "JSC",
  "LLC",
  "LTD",
]);

function formatVietnameseCompanyName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const words = cleaned.toLocaleLowerCase("vi-VN").split(" ");
  const formatted = words
    .map((word) => {
      // Giữ nguyên từ viết tắt (kể cả khi nằm trong ngoặc như (TNHH))
      const match = word.match(/^([^a-zA-ZÀ-ỹ0-9]*)([a-zA-ZÀ-ỹ0-9]+)([^a-zA-ZÀ-ỹ0-9]*)$/);
      if (!match) return word;
      const [, prefix, core, suffix] = match;
      const upperCore = core.toLocaleUpperCase("vi-VN");
      if (UPPER_ABBREVIATIONS.has(upperCore)) {
        return `${prefix}${upperCore}${suffix}`;
      }
      const capitalized =
        core.charAt(0).toLocaleUpperCase("vi-VN") + core.slice(1);
      return `${prefix}${capitalized}${suffix}`;
    })
    .join(" ");

  return formatted
    .replace(/(^|\s)Công Ty(?=\s|$)/g, "$1Công ty")
    .replace(/(^|\s)Cổ Phần(?=\s|$)/g, "$1Cổ phần")
    .replace(/(^|\s)Trách Nhiệm Hữu Hạn(?=\s|$)/g, "$1Trách nhiệm hữu hạn")
    .replace(/(^|\s)Một Thành Viên(?=\s|$)/g, "$1Một thành viên")
    .replace(/(^|\s)Chi Nhánh(?=\s|$)/g, "$1Chi nhánh")
    .replace(/(^|\s)Doanh Nghiệp Tư Nhân(?=\s|$)/g, "$1Doanh nghiệp tư nhân")
    .replace(/(^|\s)Hợp Tác Xã(?=\s|$)/g, "$1Hợp tác xã")
    .replace(/(^|\s)Văn Phòng Đại Diện(?=\s|$)/g, "$1Văn phòng đại diện")
    .replace(/\sVà(?=\s|$)/g, " và");
}

interface ClientDetailFormProps {
  client: ClientRecord | null; // null = Tạo mới, non-null = Chỉnh sửa
  initialTaxId?: string;
  saving?: boolean;
  deleting?: boolean;
  onSave: (values: ClientFormPayload) => Promise<void> | void;
  onDelete?: (client: ClientRecord) => Promise<void> | void;
  onClose: () => void;
}

export default function ClientDetailForm({
  client,
  initialTaxId = "",
  saving = false,
  deleting = false,
  onSave,
  onDelete,
  onClose,
}: ClientDetailFormProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const { message, modal } = App.useApp();
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState<string>("general");
  const [fetchingTaxInfo, setFetchingTaxInfo] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [taxLookupStatus, setTaxLookupStatus] = useState<string>("");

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
    setIsDirty(false);
    setTaxLookupStatus("");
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
        ...(initialTaxId ? { TaxID: initialTaxId } : {}),
      });
    }
  }, [client, initialTaxId, form]);

  const handleSafeClose = useCallback(() => {
    if (!isDirty) {
      onClose();
      return;
    }
    modal.confirm({
      title: isEn ? "Discard unsaved changes?" : "Bạn có thay đổi chưa lưu",
      content: isEn
        ? "Changes you made will not be saved if you close now."
        : "Các thông tin vừa chỉnh sửa sẽ bị mất nếu đóng ngay bây giờ.",
      okText: isEn ? "Discard & Close" : "Bỏ thay đổi",
      cancelText: isEn ? "Continue Editing" : "Tiếp tục sửa",
      okButtonProps: { danger: true },
      onOk: onClose,
    });
  }, [isDirty, isEn, modal, onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Bỏ qua nếu đang mở modal/popover khác của Antd
        if (document.querySelector(".ant-modal-root .ant-modal-wrap")) return;
        handleSafeClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSafeClose]);

  const handleFetchByTaxId = async () => {
    const rawTaxId = String(form.getFieldValue("TaxID") || "").trim();
    if (!rawTaxId) {
      message.warning(
        isEn
          ? "Please enter Tax ID before fetching data."
          : "Vui lòng nhập mã số thuế trước khi lấy dữ liệu."
      );
      return;
    }

    setFetchingTaxInfo(true);
    try {
      const response = await fetch(
        `https://api.vietqr.io/v2/business/${encodeURIComponent(rawTaxId)}`
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = await response.json();
      if (json?.code !== "00" || !json?.data) {
        message.warning(
          json?.desc ||
            (isEn
              ? "No business information found for this Tax ID."
              : "Không tìm thấy thông tin doanh nghiệp cho mã số thuế này.")
        );
        return;
      }

      const biz = json.data;
      form.setFieldsValue({
        CompanyName: biz.name
          ? formatVietnameseCompanyName(String(biz.name))
          : "",
        ClientAlias: biz.shortName ? String(biz.shortName).trim() : "",
        Address: biz.address ? String(biz.address).trim() : "",
      });
      setIsDirty(true);
      setTaxLookupStatus(biz.status ? String(biz.status).trim() : "");

      message.success(
        isEn
          ? "Fetched business information from Tax ID."
          : "Đã lấy thông tin doanh nghiệp theo mã số thuế."
      );

      if (
        biz.status &&
        !String(biz.status).toLowerCase().includes("đang hoạt động")
      ) {
        message.warning(
          isEn
            ? `Taxpayer status: ${biz.status}`
            : `Lưu ý trạng thái MST: ${biz.status}`
        );
      }
    } catch (err: any) {
      console.warn("Lỗi lấy dữ liệu VietQR theo MST:", err?.message || err);
      message.error(
        isEn
          ? "Failed to fetch data from VietQR API."
          : "Không thể kết nối lấy dữ liệu từ API VietQR."
      );
    } finally {
      setFetchingTaxInfo(false);
    }
  };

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
      setIsDirty(false);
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
            icon={<IconCloudDownload size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={fetchingTaxInfo}
            onClick={handleFetchByTaxId}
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
            {isEn ? "Fetch Data" : "Lấy dữ liệu"}
          </Button>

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

      {/* FORM 2 HÀNG THEO LAYOUT MỚI */}
      <Form
        form={form}
        layout="vertical"
        className="erp-client-detail-form"
        onValuesChange={() => setIsDirty(true)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* HÀNG 1: Nhóm đối tượng | Mã số thuế * | Tên công ty / Đối tượng * | Tên viết tắt */}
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
                  placeholder={isEn ? "e.g. 0310920800" : "VD: 0310920800"}
                  onPressEnter={(e) => {
                    e.preventDefault();
                    handleFetchByTaxId();
                  }}
                  suffix={
                    <Tooltip
                      title={
                        isEn
                          ? "Lookup business info by Tax ID (Enter)"
                          : "Tra cứu nhanh theo MST (Enter)"
                      }
                    >
                      <button
                        type="button"
                        onClick={handleFetchByTaxId}
                        disabled={fetchingTaxInfo}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 2,
                          cursor: fetchingTaxInfo ? "wait" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          color: "#008f89",
                        }}
                      >
                        <IconSearch size={14} strokeWidth={2} />
                      </button>
                    </Tooltip>
                  }
                />
              </Form.Item>
              {taxLookupStatus && (
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 11.5,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    color: taxLookupStatus.toLowerCase().includes("đang hoạt động")
                      ? "#059669"
                      : "#d97706",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      backgroundColor: taxLookupStatus.toLowerCase().includes("đang hoạt động")
                        ? "#10b981"
                        : "#f59e0b",
                    }}
                  />
                  <span>{taxLookupStatus}</span>
                </div>
              )}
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

          {/* HÀNG 2: Mã đối tượng | Số điện thoại | Email | Địa chỉ | Hiệu lực */}
          <Row gutter={16}>
            <Col xs={24} md={3}>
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

            <Col xs={24} md={3}>
              <Form.Item
                name="PhoneMain"
                label={isEn ? "Phone" : "Số điện thoại"}
              >
                <Input
                  className="erp-mono-input"
                  placeholder={isEn ? "e.g. 02836206789" : "VD: 02836206789"}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={5}>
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

            <Col xs={24} md={10}>
              <Form.Item
                name="Address"
                label={isEn ? "Address" : "Địa chỉ"}
              >
                <Input
                  placeholder={
                    isEn ? "Enter registered office address..." : "Nhập địa chỉ trụ sở chính..."
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={3}>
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
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "#ffffff",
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
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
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
          <span
            onClick={handleSafeClose}
            style={{
              fontSize: 13,
              color: "#64748b",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            {isEn ? "Business Partners" : "Khai báo Đối tượng"}
          </span>
          <IconChevronRight size={14} style={{ color: "#94a3b8" }} />
          <Text strong style={{ fontSize: 14, color: "#123443" }}>
            {isEditing
              ? client?.CompanyName || (isEn ? "Business Partner Detail" : "Chi tiết Đối tượng")
              : isEn
              ? "Create New Business Partner"
              : "Tạo mới Đối tượng"}
          </Text>
          {isDirty && (
            <Tag color="orange" style={{ marginInlineStart: 4, fontSize: 11, borderRadius: 99 }}>
              {isEn ? "Unsaved" : "Chưa lưu"}
            </Tag>
          )}
        </div>

        <Button
          icon={<IconX size={15} strokeWidth={1.8} style={{ color: "#718894" }} />}
          onClick={handleSafeClose}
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
