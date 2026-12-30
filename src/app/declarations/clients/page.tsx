"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Input, Select, Button, Space, App, Tag } from "antd";
import type { InputRef } from "antd";
import { IconSearch, IconRefresh, IconPlus } from "@tabler/icons-react";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { useTranslation } from "@/locales/LanguageContext";
import { clientsDeclarationApi } from "./api";
import {
  CLIENT_GROUP_OPTIONS,
  ClientFormPayload,
  ClientRecord,
  normalizeClientRecord,
} from "./types";
import ClientsTable from "./_components/ClientsTable";
import ClientDetailForm from "./_components/ClientDetailForm";

export default function ClientsDeclarationPage() {
  const { language } = useTranslation();
  const isEn = language === "en";
  const { message } = App.useApp();

  // List state
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("ALL");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const pageSizeRef = useRef(20);
  pageSizeRef.current = pagination.pageSize;

  // In-place Detail View state (KHÔNG dùng Drawer trượt theo quy chuẩn GEMINI.md)
  const [viewMode, setViewMode] = useState<"list" | "detail">("list");
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [prefillTaxId, setPrefillTaxId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const searchInputRef = useRef<InputRef>(null);

  const fetchClients = useCallback(
    async (page = 1, pageSize = 20, keyword = "") => {
      setLoading(true);
      try {
        const res = await clientsDeclarationApi.getClientList({
          Keyword: keyword.trim(),
          Page: page,
          PageNum: page,
          PageIndex: page,
          PageSize: pageSize,
          InMain: null,
          DisplayMode: "full_list",
          ContractId: "",
          WSId: "",
        });
        const rawList = extractApiList<any>(res);
        const normalized = rawList.map((item, idx) => normalizeClientRecord(item, idx));
        const total = extractTotalRows(res, normalized.length);

        setClients(normalized);
        setPagination({
          current: page,
          pageSize,
          total,
        });
      } catch (err: any) {
        console.warn("Lỗi tải danh sách đối tượng:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load business partners." : "Không thể tải danh sách đối tượng.")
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
      fetchClients(1, pageSizeRef.current, searchKeyword);
    }, searchKeyword ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [searchKeyword, fetchClients]);

  // Lọc theo nhóm đối tượng trên tập đang hiển thị
  const filteredClients = useMemo(() => {
    if (groupFilter === "ALL") return clients;
    if (groupFilter === "EMPTY") {
      return clients.filter((c) => !c.ClientGroup);
    }
    return clients.filter(
      (c) => String(c.ClientGroup || "").toLowerCase() === groupFilter.toLowerCase()
    );
  }, [clients, groupFilter]);

  const handleOpenEdit = useCallback((record: ClientRecord) => {
    setPrefillTaxId("");
    setEditingClient(record);
    setViewMode("detail");
  }, []);

  const handleOpenCreate = (initialTax = "") => {
    setPrefillTaxId(initialTax);
    setEditingClient(null);
    setViewMode("detail");
  };

  const handleCloseDetail = () => {
    setViewMode("list");
    setEditingClient(null);
    setPrefillTaxId("");
  };

  const handleResetFilters = () => {
    setSearchKeyword("");
    setGroupFilter("ALL");
  };

  // Phím tắt `/` để focus ô tìm kiếm ở màn hình danh sách
  useEffect(() => {
    if (viewMode !== "list") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode]);

  const hasActiveFilters = Boolean(searchKeyword.trim()) || groupFilter !== "ALL";

  const handleSaveClient = async (values: ClientFormPayload) => {
    setSaving(true);
    try {
      if (values.ClientID !== undefined) {
        const updated: ClientRecord = {
          ...(editingClient || {}),
          ...values,
          ClientID: values.ClientID,
        };
        setClients((prev) =>
          prev.map((c) => (c.ClientID === updated.ClientID ? updated : c))
        );
        setEditingClient(updated);
        message.success(
          isEn ? "Saved partner changes." : "Đã lưu cập nhật thông tin đối tượng."
        );
      } else {
        const nextId =
          clients.reduce((max, c) => Math.max(max, Number(c.ClientID || 0)), 0) + 1;
        const created: ClientRecord = {
          ...values,
          ClientID: nextId,
        };
        setClients((prev) => [created, ...prev]);
        setPagination((prev) => ({ ...prev, total: prev.total + 1 }));
        setEditingClient(created);
        message.success(
          isEn ? "Created new business partner." : "Đã tạo mới đối tượng thành công."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClient = async (target: ClientRecord) => {
    setDeleting(true);
    try {
      setClients((prev) => prev.filter((c) => c.ClientID !== target.ClientID));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      message.success(
        isEn ? "Deleted business partner." : "Đã xóa đối tượng thành công."
      );
      setViewMode("list");
      setEditingClient(null);
    } finally {
      setDeleting(false);
    }
  };

  // MÀN HÌNH CHI TIẾT IN-PLACE (KHÔNG DÙNG DRAWER)
  if (viewMode === "detail") {
    return (
      <ClientDetailForm
        client={editingClient}
        initialTaxId={prefillTaxId}
        saving={saving}
        deleting={deleting}
        onSave={handleSaveClient}
        onDelete={handleDeleteClient}
        onClose={handleCloseDetail}
      />
    );
  }

  // MÀN HÌNH DANH SÁCH ĐỐI TƯỢNG (FULL CANVAS)
  return (
    <ErpPageContainer>
      {/* Thanh công cụ tìm kiếm & tác vụ */}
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
            ref={searchInputRef}
            allowClear
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            prefix={<IconSearch size={15} style={{ color: "#94a3b8" }} />}
            suffix={
              !searchKeyword ? (
                <span
                  style={{
                    fontSize: 11,
                    color: "#94a3b8",
                    border: "1px solid #e2e8f0",
                    borderRadius: 4,
                    padding: "0 5px",
                    lineHeight: "18px",
                  }}
                >
                  /
                </span>
              ) : null
            }
            placeholder={
              isEn
                ? "Search code, partner name, Tax ID, phone..."
                : "Tìm mã đối tượng, tên đối tượng, MST, SĐT..."
            }
            style={{ width: 340, height: 32, borderRadius: 6 }}
          />

          <Select
            value={groupFilter}
            onChange={setGroupFilter}
            style={{ width: 195, height: 32 }}
            options={[
              {
                value: "ALL",
                label: isEn ? "All Partner Groups" : "Tất cả nhóm đối tượng",
              },
              ...CLIENT_GROUP_OPTIONS.map((o) => ({
                value: o.value,
                label: isEn ? o.labelEn : o.labelVi,
              })),
              {
                value: "EMPTY",
                label: isEn ? "Unassigned Group" : "Chưa phân nhóm",
              },
            ]}
          />
        </Space>

        <Space size={8}>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={() => fetchClients(pagination.current, pagination.pageSize, searchKeyword)}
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
            onClick={() => handleOpenCreate("")}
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

      {/* Thanh Filter Chips khi đang lọc */}
      {hasActiveFilters && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
            marginBottom: 8,
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 12, color: "#64748b" }}>
            {isEn ? "Active filters:" : "Đang lọc:"}
          </span>
          {searchKeyword.trim() && (
            <Tag
              closable
              onClose={() => setSearchKeyword("")}
              style={{ borderRadius: 99, fontSize: 12, marginInlineEnd: 0 }}
            >
              {isEn ? "Keyword" : "Từ khóa"}: {searchKeyword.trim()}
            </Tag>
          )}
          {groupFilter !== "ALL" && (
            <Tag
              closable
              onClose={() => setGroupFilter("ALL")}
              style={{ borderRadius: 99, fontSize: 12, marginInlineEnd: 0 }}
            >
              {isEn ? "Group" : "Nhóm"}: {groupFilter}
            </Tag>
          )}
          <Button
            type="link"
            size="small"
            onClick={handleResetFilters}
            style={{ padding: "0 4px", fontSize: 12, color: "#008f89" }}
          >
            {isEn ? "Clear all" : "Xóa tất cả"}
          </Button>
        </div>
      )}

      {/* Bảng danh sách Full Canvas */}
      <ClientsTable
        dataSource={filteredClients}
        loading={loading}
        hasActiveFilters={hasActiveFilters}
        searchKeyword={searchKeyword}
        onResetFilters={handleResetFilters}
        onCreateFromEmpty={() => {
          const kw = searchKeyword.trim();
          const looksLikeTaxId = /^\d{10,14}(-\d{3})?$/.test(kw);
          handleOpenCreate(looksLikeTaxId ? kw : "");
        }}
        pagination={pagination}
        onPageChange={(page, pageSize) => {
          fetchClients(page, pageSize, searchKeyword);
        }}
        onEdit={handleOpenEdit}
      />
    </ErpPageContainer>
  );
}
