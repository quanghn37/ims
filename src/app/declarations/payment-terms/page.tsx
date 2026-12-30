"use client";

import { useState, useEffect, useCallback } from "react";
import { App, Input, Button, Space } from "antd";
import { IconSearch, IconRefresh, IconPlus } from "@tabler/icons-react";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { paymentTermsApi } from "./api";
import {
  normalizePaymentTermRecord,
  PaymentTermFormPayload,
  PaymentTermRecord,
} from "./types";
import PaymentTermsTable from "./_components/PaymentTermsTable";
import PaymentTermModal from "./_components/PaymentTermModal";

export default function PaymentTermsDeclarationPage() {
  const { message } = App.useApp();
  const { language } = useTranslation();
  const isEn = language === "en";

  const [items, setItems] = useState<PaymentTermRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });

  // Modal state cho Tạo mới / Chỉnh sửa ĐKTT
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PaymentTermRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchPaymentTerms = useCallback(
    async (page = 1, pageSize = 50, keyword = "") => {
      setLoading(true);
      try {
        const res = await paymentTermsApi.getList({
          Keyword: keyword.trim(),
          Id: null,
          PageIndex: page,
          PageSize: pageSize,
          WSId: "",
        });
        const rawList = extractApiList<Record<string, any>>(res);
        const normalized = rawList.map((item, idx) => normalizePaymentTermRecord(item, idx));
        const total = extractTotalRows(res, normalized.length);

        setItems(normalized);
        setPagination({
          current: page,
          pageSize,
          total,
        });
      } catch (err: any) {
        console.warn("Lỗi tải danh sách điều khoản thanh toán:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load payment terms." : "Không thể tải danh sách điều khoản thanh toán.")
        );
      } finally {
        setLoading(false);
      }
    },
    [isEn, message]
  );

  // Tự động tải danh sách khi mở trang hoặc thay đổi từ khóa (debounce 300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchPaymentTerms(1, pagination.pageSize, searchKeyword);
    }, searchKeyword ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [searchKeyword, pagination.pageSize, fetchPaymentTerms]);

  const handleOpenEdit = useCallback((record: PaymentTermRecord) => {
    setEditingItem(record);
    setModalOpen(true);
  }, []);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingItem(null);
  };

  const handleSave = async (values: PaymentTermFormPayload) => {
    setSaving(true);
    try {
      if (values.Id !== undefined) {
        const res = await paymentTermsApi.update({
          Id: values.Id,
          PteCode: values.PteCode,
          PteName: values.PteName,
        });
        message.success(
          res?.Message ||
            (isEn
              ? "Updated payment term successfully."
              : "Cập nhật điều khoản thanh toán thành công.")
        );
      } else {
        const res = await paymentTermsApi.create({
          PteCode: values.PteCode,
          PteName: values.PteName,
        });
        message.success(
          res?.Message ||
            (isEn
              ? "Created payment term successfully."
              : "Thêm mới điều khoản thanh toán thành công.")
        );
      }
      setModalOpen(false);
      setEditingItem(null);
      await fetchPaymentTerms(pagination.current, pagination.pageSize, searchKeyword);
    } catch (err: any) {
      message.error(
        err?.message ||
          (isEn ? "Failed to save payment term." : "Không thể lưu điều khoản thanh toán.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = useCallback(
    async (target: PaymentTermRecord) => {
      setDeletingId(target.Id);
      try {
        const res = await paymentTermsApi.delete(target.Id);
        message.success(
          res?.Message ||
            (isEn
              ? "Deleted payment term successfully."
              : "Xóa điều khoản thanh toán thành công.")
        );
        setModalOpen(false);
        setEditingItem(null);
        await fetchPaymentTerms(pagination.current, pagination.pageSize, searchKeyword);
      } catch (err: any) {
        message.error(
          err?.message ||
            (isEn ? "Failed to delete payment term." : "Không thể xóa điều khoản thanh toán.")
        );
      } finally {
        setDeletingId(null);
      }
    },
    [fetchPaymentTerms, isEn, message, pagination.current, pagination.pageSize, searchKeyword]
  );

  return (
    <ErpPageContainer>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 10,
          flexShrink: 0,
        }}
      >
        <Space size={8} wrap>
          <Input
            allowClear
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            prefix={<IconSearch size={15} style={{ color: "#94a3b8" }} />}
            placeholder={
              isEn
                ? "Search code, payment term..."
                : "Tìm mã, tên điều khoản thanh toán..."
            }
            style={{ width: 320, height: 32, borderRadius: 6 }}
          />
        </Space>

        <Space size={8}>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={() => fetchPaymentTerms(pagination.current, pagination.pageSize, searchKeyword)}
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

          <Button
            type="primary"
            icon={<IconPlus size={15} strokeWidth={2} />}
            onClick={handleOpenCreate}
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
            {isEn ? "Create New" : "Tạo mới"}
          </Button>
        </Space>
      </div>

      <PaymentTermsTable
        dataSource={items}
        loading={loading}
        deletingId={deletingId}
        pagination={pagination}
        onPageChange={(page, pageSize) => {
          fetchPaymentTerms(page, pageSize, searchKeyword);
        }}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
      />

      <PaymentTermModal
        open={modalOpen}
        paymentTerm={editingItem}
        saving={saving}
        deleting={Boolean(editingItem && deletingId === editingItem.Id)}
        onSave={handleSave}
        onDelete={handleDelete}
        onCancel={handleCloseModal}
      />
    </ErpPageContainer>
  );
}
