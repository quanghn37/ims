"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Form,
  Row,
  Col,
  Input,
  DatePicker,
  Button,
  Space,
  Typography,
  Popconfirm,
  Spin,
  App,
} from "antd";
import {
  IconDeviceFloppy,
  IconTrash,
  IconRefresh,
  IconPlus,
  IconSignature,
  IconSearch,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { extractApiList } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { clientsDeclarationApi } from "../api";
import { ClientContactRecord, normalizeClientContact } from "../types";

const { Text } = Typography;

interface ClientDigitalSignTabProps {
  clientId: number;
  active: boolean;
}

export default function ClientDigitalSignTab({
  clientId,
  active,
}: ClientDigitalSignTabProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const { message } = App.useApp();
  const [form] = Form.useForm();

  const [contact, setContact] = useState<ClientContactRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncFormWithContact = useCallback(
    (rec: ClientContactRecord | null) => {
      if (rec) {
        form.setFieldsValue({
          CustomerType:
            rec.CustomerType !== undefined && rec.CustomerType !== null
              ? rec.CustomerTypeName
                ? `${rec.CustomerType} - ${rec.CustomerTypeName}`
                : String(rec.CustomerType)
              : "",
          DocumentType:
            rec.DocumentType !== undefined && rec.DocumentType !== null
              ? rec.DocumentTypeName
                ? `${rec.DocumentType} - ${rec.DocumentTypeName}`
                : String(rec.DocumentType)
              : "",
          DocumentNumber: rec.DocumentNumber || "",
          DocumentIssuedDate:
            rec.DocumentIssuedDate && dayjs(rec.DocumentIssuedDate).isValid()
              ? dayjs(rec.DocumentIssuedDate)
              : null,
          IssueAuthority: rec.IssueAuthority || "",
          Email: rec.Email || "",
          CityCode: rec.CityCode
            ? rec.CityName
              ? `${rec.CityCode} - ${rec.CityName}`
              : rec.CityCode
            : "",
          DistrictCode: rec.DistrictCode
            ? rec.DistrictName
              ? `${rec.DistrictCode} - ${rec.DistrictName}`
              : rec.DistrictCode
            : "",
          WardCode: rec.WardCode
            ? rec.WardName
              ? `${rec.WardCode} - ${rec.WardName}`
              : rec.WardCode
            : "",
          Address: rec.Address || "",
        });
      } else {
        form.resetFields();
      }
    },
    [form]
  );

  const fetchContact = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    try {
      const res = await clientsDeclarationApi.getClientContacts({
        ClientId: clientId,
      });
      const list = extractApiList<any>(res);
      if (list.length > 0) {
        const normalized = normalizeClientContact(list[0], clientId);
        setContact(normalized);
        setIsCreating(false);
        syncFormWithContact(normalized);
      } else {
        setContact(null);
        setIsCreating(false);
        syncFormWithContact(null);
      }
      setHasLoaded(true);
    } catch (err: any) {
      console.error("Lỗi tải thông tin ký số:", err);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to load digital signing information."
            : "Không thể tải thông tin ký số.")
      );
    } finally {
      setLoading(false);
    }
  }, [clientId, isEn, message, syncFormWithContact]);

  // Reset khi chuyển sang ClientID khác
  useEffect(() => {
    setHasLoaded(false);
    setContact(null);
    setIsCreating(false);
    form.resetFields();
  }, [clientId, form]);

  // Lazy-load: chỉ gọi get-client-contacts khi người dùng mở Tab Thông tin ký số
  useEffect(() => {
    if (active && clientId && !hasLoaded) {
      fetchContact();
    }
  }, [active, clientId, hasLoaded, fetchContact]);

  const handleStartCreate = () => {
    setIsCreating(true);
    syncFormWithContact(null);
  };

  const extractCodePart = (raw: any) => {
    const str = String(raw || "").trim();
    if (!str) return "";
    return str.includes(" - ") ? str.split(" - ")[0].trim() : str;
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const rawCustomerType = extractCodePart(values.CustomerType);
      const rawDocType = extractCodePart(values.DocumentType);

      const updated: ClientContactRecord = {
        ...(contact || {}),
        ContactID: contact?.ContactID,
        ClientID: clientId,
        CustomerType:
          rawCustomerType && !isNaN(Number(rawCustomerType))
            ? Number(rawCustomerType)
            : rawCustomerType || null,
        DocumentType:
          rawDocType && !isNaN(Number(rawDocType))
            ? Number(rawDocType)
            : rawDocType || null,
        DocumentNumber: String(values.DocumentNumber || "").trim(),
        DocumentIssuedDate: values.DocumentIssuedDate
          ? values.DocumentIssuedDate.format("YYYY-MM-DD")
          : "",
        IssueAuthority: String(values.IssueAuthority || "").trim(),
        Email: String(values.Email || "").trim(),
        CityCode: extractCodePart(values.CityCode),
        DistrictCode: extractCodePart(values.DistrictCode),
        WardCode: extractCodePart(values.WardCode),
        Address: String(values.Address || "").trim(),
      };

      setContact(updated);
      setIsCreating(false);
      message.success(
        isEn
          ? "Saved digital signing information."
          : "Đã lưu thông tin ký số."
      );
    } catch {
      // Lỗi validation hiển thị trực tiếp trên từng ô form
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      setContact(null);
      setIsCreating(false);
      syncFormWithContact(null);
      message.success(
        isEn
          ? "Deleted digital signing information."
          : "Đã xóa thông tin ký số."
      );
    } finally {
      setDeleting(false);
    }
  };

  const showForm = Boolean(contact) || isCreating;

  return (
    <Spin spinning={loading}>
      {/* Thanh tiêu đề & nút tác vụ riêng của Tab Thông tin ký số */}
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
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Text
            strong
            style={{
              fontSize: 13,
              color: "#008f89",
              fontWeight: 700,
              textTransform: "uppercase",
            }}
          >
            {isEn ? "Digital Signing Information" : "Thông tin ký số điện tử"}
          </Text>
        </div>

        <Space size={8}>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={fetchContact}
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
            {isEn ? "Refresh" : "Làm mới"}
          </Button>

          {!showForm ? (
            <Button
              type="primary"
              icon={<IconPlus size={15} strokeWidth={2} />}
              onClick={handleStartCreate}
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
              {isEn ? "Add Signing Info" : "Thêm thông tin ký số"}
            </Button>
          ) : (
            <>
              <Button
                type="primary"
                icon={<IconDeviceFloppy size={15} strokeWidth={1.8} />}
                loading={saving}
                onClick={handleSave}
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

              {contact && (
                <Popconfirm
                  title={
                    isEn
                      ? "Delete digital signing info?"
                      : "Xác nhận xóa Thông tin ký số?"
                  }
                  description={
                    isEn
                      ? "Are you sure you want to delete this digital signing record?"
                      : "Bạn có chắc chắn muốn xóa thông tin ký số của đối tượng này?"
                  }
                  onConfirm={handleDelete}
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
            </>
          )}
        </Space>
      </div>

      {/* TRẠNG THÁI TRỐNG: CHƯA CÓ THÔNG TIN KÝ SỐ */}
      {!showForm ? (
        <>
          <Form form={form} aria-hidden="true" style={{ display: "none" }} />
          <div
            style={{
              padding: "36px 20px",
              textAlign: "center",
              border: "1px dashed #cbd5e1",
              borderRadius: 8,
              background: "#f8fafc",
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                background: "#eef8f6",
                color: "#008f89",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <IconSignature size={22} strokeWidth={1.8} />
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: "#123443" }}>
              {isEn
                ? "No digital signing information configured yet"
                : "Đối tượng này chưa khai báo thông tin ký số"}
            </div>
            <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4, marginBottom: 14 }}>
              {isEn
                ? "Each partner has 1 legal digital signing profile."
                : "Mỗi đối tượng có 1 bộ thông tin pháp lý & email nhận ký số điện tử."}
            </div>
            <Button
              type="primary"
              icon={<IconPlus size={15} strokeWidth={2} />}
              onClick={handleStartCreate}
              style={{
                background: "#008f89",
                borderColor: "#008f89",
                height: 32,
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 500,
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Add Signing Info" : "Thêm thông tin ký số"}
            </Button>
          </div>
        </>
      ) : (
        /* FORM 4 HÀNG TRỰC TIẾP (1-1) */
        <Form form={form} layout="vertical" className="erp-client-detail-form">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* HÀNG 1: Loại khách hàng | Loại giấy tờ | Số giấy tờ / MST */}
            <Row gutter={16}>
              <Col xs={24} md={8}>
                <Form.Item
                  name="CustomerType"
                  label={isEn ? "Customer Type" : "Loại khách hàng"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng chọn / nhập loại khách hàng",
                    },
                  ]}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder={isEn ? "Select CustomerType..." : "Chọn loại khách hàng (LOV)..."}
                    suffix={<IconSearch size={15} style={{ color: "#008f89" }} />}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={8}>
                <Form.Item
                  name="DocumentType"
                  label={isEn ? "Document Type" : "Loại giấy tờ"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng chọn / nhập loại giấy tờ",
                    },
                  ]}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder={isEn ? "Select DocumentType..." : "Chọn loại giấy tờ (LOV)..."}
                    suffix={<IconSearch size={15} style={{ color: "#008f89" }} />}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={8}>
                <Form.Item
                  name="DocumentNumber"
                  label={isEn ? "Document / Tax No." : "Số giấy tờ / MST"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng nhập số giấy tờ / MST",
                    },
                  ]}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder="VD: 0106050554"
                  />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 2: Ngày cấp | Nơi cấp | Email nhận ký số */}
            <Row gutter={16}>
              <Col xs={24} md={6}>
                <Form.Item
                  name="DocumentIssuedDate"
                  label={isEn ? "Issued Date" : "Ngày cấp"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng chọn ngày cấp",
                    },
                  ]}
                >
                  <DatePicker
                    format="DD/MM/YYYY"
                    placeholder="DD/MM/YYYY"
                    style={{ width: "100%", height: 36, borderRadius: 6 }}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={10}>
                <Form.Item
                  name="IssueAuthority"
                  label={isEn ? "Issuing Authority" : "Nơi cấp"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng nhập nơi cấp",
                    },
                  ]}
                >
                  <Input
                    placeholder={
                      isEn ? "e.g. Hanoi Tax Department" : "VD: Cục Thuế Thành phố Hà Nội"
                    }
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={8}>
                <Form.Item
                  name="Email"
                  label={isEn ? "Signing Email" : "Email nhận ký số"}
                  rules={[
                    {
                      required: true,
                      message: isEn ? "Required" : "Vui lòng nhập email nhận ký số",
                    },
                    {
                      type: "email",
                      message: isEn ? "Invalid email format" : "Định dạng email không hợp lệ",
                    },
                  ]}
                >
                  <Input placeholder="VD: v.haottm@vinmec.com" />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 3: Tỉnh / Thành phố | Quận / Huyện | Phường / Xã */}
            <Row gutter={16}>
              <Col xs={24} md={8}>
                <Form.Item
                  name="CityCode"
                  label={isEn ? "City / Province" : "Tỉnh / Thành phố"}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder={isEn ? "Select CityCode..." : "Chọn Tỉnh / Thành phố (LOV)..."}
                    suffix={<IconSearch size={15} style={{ color: "#008f89" }} />}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={8}>
                <Form.Item
                  name="DistrictCode"
                  label={isEn ? "District" : "Quận / Huyện"}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder={isEn ? "Select DistrictCode..." : "Chọn Quận / Huyện (LOV)..."}
                    suffix={<IconSearch size={15} style={{ color: "#008f89" }} />}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={8}>
                <Form.Item
                  name="WardCode"
                  label={isEn ? "Ward / Commune" : "Phường / Xã"}
                >
                  <Input
                    className="erp-mono-input"
                    placeholder={isEn ? "Select WardCode..." : "Chọn Phường / Xã (LOV)..."}
                    suffix={<IconSearch size={15} style={{ color: "#008f89" }} />}
                  />
                </Form.Item>
              </Col>
            </Row>

            {/* HÀNG 4: Địa chỉ chi tiết */}
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="Address"
                  label={isEn ? "Detailed Address" : "Địa chỉ chi tiết"}
                >
                  <Input.TextArea
                    rows={3}
                    placeholder={
                      isEn ? "Enter detailed legal address..." : "Nhập địa chỉ chi tiết..."
                    }
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      )}
    </Spin>
  );
}
