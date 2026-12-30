"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Modal, Table, Input, Button, Space, Typography, Empty, App } from "antd";
import type { ColumnsType } from "antd/es/table";
import { IconPackage, IconSearch, IconRefresh, IconPlus, IconX } from "@tabler/icons-react";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { extractApiList, extractTotalRows } from "@/lib/api-client";
import { warehouseApi } from "../../api";
import { StocktakeAvailableItem } from "./types";

const { Text } = Typography;

interface StocktakeAvailableItemsModalProps {
  open: boolean;
  stocktakeId: number | null;
  docCode?: string;
  isEn?: boolean;
  onClose: () => void;
  onAdded: () => void;
}

export default function StocktakeAvailableItemsModal({
  open,
  stocktakeId,
  docCode,
  isEn = false,
  onClose,
  onAdded,
}: StocktakeAvailableItemsModalProps) {
  const { message } = App.useApp();
  const numLocale = isEn ? "en-US" : "vi-VN";

  const [items, setItems] = useState<StocktakeAvailableItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<React.Key[]>([]);
  const systemQtyByMaterialRef = useRef<Record<string, number>>({});
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });
  const currentPage = pagination.current;
  const currentPageSize = pagination.pageSize;

  const fetchAvailableItems = useCallback(
    async (pageNum = 1, pageSize = 50, kw = keyword) => {
      if (!stocktakeId) return;
      setLoading(true);
      try {
        const res: any = await warehouseApi.getStocktakeAvailableItems(
          {
            StocktakeId: stocktakeId,
            Keyword: kw.trim(),
            PageNum: pageNum,
            PageSize: pageSize,
          },
          { skipCache: true }
        );
        const list = extractApiList<any>(res);
        const mapped: StocktakeAvailableItem[] = list.map((it: any, idx: number) => {
          const matId = Number(it.MaterialId ?? it.ItemId ?? idx);
          return {
            key: String(matId),
            MaterialId: matId,
            ItemCode: String(it.ItemCode || "---").trim(),
            ItemName: String(it.ItemName || it.Description || "---").trim(),
            Unit: String(it.Unit || it.UomCode || "---").trim(),
            SystemQty: Number(it.SystemQty ?? 0),
            ReservedQty: Number(it.ReservedQty ?? 0),
            UnitPrice: Number(it.UnitPrice ?? 0),
          };
        });
        setItems(mapped);
        mapped.forEach((it) => {
          systemQtyByMaterialRef.current[it.key] = Number(it.SystemQty ?? 0);
        });
        setPagination({
          current: pageNum,
          pageSize,
          total: extractTotalRows(res, mapped.length),
        });
      } catch (err: any) {
        console.warn("Lỗi tải danh sách vật tư tồn kho để kiểm kê:", err?.message || err);
        message.error(
          err?.message ||
            (isEn
              ? "Failed to load available inventory items."
              : "Không thể tải danh sách vật tư tồn kho.")
        );
      } finally {
        setLoading(false);
      }
    },
    [stocktakeId, keyword, isEn, message]
  );

  useEffect(() => {
    if (open && stocktakeId) {
      setKeyword("");
      setSelectedMaterialIds([]);
      systemQtyByMaterialRef.current = {};
      fetchAvailableItems(1, 50, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stocktakeId]);

  const handleToggleRow = (materialKey: string) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(materialKey)
        ? prev.filter((k) => k !== materialKey)
        : [...prev, materialKey]
    );
  };

  const handleAddSelected = async () => {
    if (!stocktakeId || selectedMaterialIds.length === 0) return;
    setSubmitting(true);
    try {
      const res: any = await warehouseApi.addStocktakeItems({
        StocktakeId: stocktakeId,
        Items: selectedMaterialIds.map((k) => ({
          MaterialId: Number(k),
          Qnty: Number(systemQtyByMaterialRef.current[String(k)] ?? 0),
        })),
      });
      message.success(
        res?.Message ||
          (isEn
            ? `Added ${selectedMaterialIds.length} item(s) to stocktake.`
            : `Đã thêm ${selectedMaterialIds.length} vật tư vào biên bản kiểm kê.`)
      );
      setSelectedMaterialIds([]);
      onClose();
      onAdded();
    } catch (err: any) {
      console.warn("Lỗi thêm vật tư vào biên bản kiểm kê:", err?.message || err);
      message.error(
        err?.message ||
          (isEn
            ? "Failed to add selected items."
            : "Thêm vật tư vào biên bản kiểm kê thất bại.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const rawColumns: ColumnsType<StocktakeAvailableItem> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 50,
        align: "center",
        render: (_v, _r, idx) => (
          <span style={{ color: "#718894", fontSize: 12.5 }}>
            {(currentPage - 1) * currentPageSize + idx + 1}
          </span>
        ),
      },
      {
        title: isEn ? "Item Code" : "Mã VT",
        dataIndex: "ItemCode",
        key: "ItemCode",
        width: 165,
        align: "left",
        render: (val) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: "#1e293b",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Item Name" : "Tên vật tư",
        dataIndex: "ItemName",
        key: "ItemName",
        width: 280,
        align: "left",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5, wordBreak: "break-word" }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Unit" : "ĐVT",
        dataIndex: "Unit",
        key: "Unit",
        width: 75,
        align: "center",
        render: (val) => <span style={{ color: "#123443", fontSize: 12.5 }}>{val || "---"}</span>,
      },
      {
        title: isEn ? "System Qty" : "SL sổ sách",
        dataIndex: "SystemQty",
        key: "SystemQty",
        width: 110,
        align: "right",
        render: (val) => (
          <span style={{ color: "#123443", fontWeight: 500, fontSize: 12.5 }}>
            {Number(val || 0).toLocaleString(numLocale, { maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        title: isEn ? "Reserved Qty" : "SL giữ chỗ",
        dataIndex: "ReservedQty",
        key: "ReservedQty",
        width: 105,
        align: "right",
        render: (val) => {
          const n = Number(val || 0);
          return (
            <span style={{ color: n > 0 ? "#d97706" : "#64748b", fontSize: 12.5 }}>
              {n.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
            </span>
          );
        },
      },
      {
        title: isEn ? "Unit Price" : "Đơn giá",
        dataIndex: "UnitPrice",
        key: "UnitPrice",
        width: 125,
        align: "right",
        render: (val) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>
            {Number(val || 0).toLocaleString(numLocale)}
          </span>
        ),
      },
      {
        title: isEn ? "Book Value" : "Giá trị tồn",
        key: "BookValue",
        width: 135,
        align: "right",
        render: (_v, record) => (
          <span style={{ color: "#008f89", fontWeight: 500, fontSize: 12.5 }}>
            {Math.round(Number(record.SystemQty || 0) * Number(record.UnitPrice || 0)).toLocaleString(
              numLocale
            )}
          </span>
        ),
      },
    ],
    [isEn, numLocale, currentPage, currentPageSize]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<StocktakeAvailableItem>({
    tableKey: "WAREHOUSE_STOCKTAKE_AVAIL_ITEMS_v1",
    columns: rawColumns,
    defaultScrollX: 1050,
  });

  const totals = useMemo(() => {
    return items.reduce(
      (acc, it) => ({
        sysQty: acc.sysQty + Number(it.SystemQty || 0),
        resQty: acc.resQty + Number(it.ReservedQty || 0),
        bookVal: acc.bookVal + Math.round(Number(it.SystemQty || 0) * Number(it.UnitPrice || 0)),
      }),
      { sysQty: 0, resQty: 0, bookVal: 0 }
    );
  }, [items]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      width={1140}
      style={{ maxWidth: "calc(100vw - 100px)" }}
      styles={{
        wrapper: { paddingLeft: 60 },
        header: {
          borderBottom: "1px solid #dce5e6",
          paddingBottom: 12,
          marginBottom: 12,
        },
        footer: {
          borderTop: "1px solid #dce5e6",
          paddingTop: 12,
          marginTop: 12,
        },
      }}
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconPackage size={18} strokeWidth={2} style={{ color: "#008f89" }} />
          <span style={{ color: "#123443", fontWeight: 700, fontSize: 15 }}>
            {isEn
              ? "Select Inventory Materials for Stocktake"
              : "Chọn vật tư tồn kho đưa vào kiểm kê"}
          </span>
          {docCode && (
            <span
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12.5,
                fontWeight: 600,
                color: "#008f89",
                background: "#eef8f6",
                border: "1px solid #b2ded9",
                borderRadius: 4,
                padding: "1px 8px",
              }}
            >
              {docCode}
            </span>
          )}
        </div>
      }
      footer={
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12.5, color: "#475569" }}>
            {isEn ? "Selected:" : "Đã chọn:"}{" "}
            <strong style={{ color: "#008f89" }}>{selectedMaterialIds.length}</strong>{" "}
            {isEn ? "item(s)" : "vật tư"}
            {selectedMaterialIds.length > 0 && (
              <Button
                type="link"
                size="small"
                onClick={() => setSelectedMaterialIds([])}
                style={{ color: "#64748b", padding: "0 8px", fontSize: 12 }}
              >
                {isEn ? "Clear" : "Bỏ chọn"}
              </Button>
            )}
          </span>

          <Space size={8}>
            <Button
              icon={<IconX size={16} strokeWidth={1.8} />}
              onClick={onClose}
              style={{
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                color: "#334155",
              }}
            >
              {isEn ? "Cancel" : "Đóng"}
            </Button>
            <Button
              type="primary"
              icon={<IconPlus size={16} strokeWidth={2} />}
              loading={submitting}
              disabled={selectedMaterialIds.length === 0}
              onClick={handleAddSelected}
              style={{
                ...(selectedMaterialIds.length > 0
                  ? {
                      background: "#008f89",
                      borderColor: "#008f89",
                      boxShadow: "0 2px 4px rgba(0, 143, 137, 0.2)",
                    }
                  : {}),
                height: 32,
                borderRadius: 6,
                fontWeight: 500,
              }}
            >
              {isEn ? "Add Selected" : "Thêm vào kiểm kê"}
              {selectedMaterialIds.length > 0 ? ` (${selectedMaterialIds.length})` : ""}
            </Button>
          </Space>
        </div>
      }
    >
      {/* Thanh tìm kiếm vật tư */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <Space size={8}>
          <Input
            allowClear
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => fetchAvailableItems(1, pagination.pageSize, keyword)}
            placeholder={
              isEn ? "Search by item code, item name..." : "Tìm theo mã vật tư, tên vật tư..."
            }
            prefix={<IconSearch size={15} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
            style={{ width: 320, height: 32, borderRadius: 6 }}
          />
          <Button
            icon={<IconSearch size={15} strokeWidth={1.8} />}
            onClick={() => fetchAvailableItems(1, pagination.pageSize, keyword)}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
            }}
          >
            {isEn ? "Search" : "Tìm kiếm"}
          </Button>
          <Button
            icon={<IconRefresh size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={() => {
              setKeyword("");
              fetchAvailableItems(1, pagination.pageSize, "");
            }}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: "#dce5e6",
              color: "#334155",
            }}
          >
            {isEn ? "Refresh" : "Làm mới"}
          </Button>
        </Space>
      </div>

      {/* Bảng vật tư tồn kho chưa có trong biên bản */}
      <Table
        className="erp-detail-table"
        tableLayout="fixed"
        bordered
        size="small"
        rowKey="key"
        components={{ header: { cell: ResizableTitle } }}
        columns={tableColumns}
        dataSource={items}
        loading={loading}
        rowSelection={{
          columnWidth: 42,
          preserveSelectedRowKeys: true,
          selectedRowKeys: selectedMaterialIds,
          onChange: (keys) => setSelectedMaterialIds(keys),
        }}
        onRow={(record) => ({
          onClick: () => handleToggleRow(record.key),
          style: { cursor: "pointer" },
        })}
        scroll={{ x: scrollX + 42, y: 380 }}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          pageSizeOptions: ["20", "50", "100"],
          onChange: (page, pageSize) => fetchAvailableItems(page, pageSize, keyword),
          showTotal: (total, range) =>
            `${range[0]}–${range[1]} / ${total} ${isEn ? "items" : "vật tư"}`,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <span style={{ color: "#64748b", fontSize: 13 }}>
                  {isEn
                    ? "No remaining inventory materials available to add."
                    : "Không còn vật tư tồn kho nào chưa có trong biên bản kiểm kê."}
                </span>
              }
            />
          ),
        }}
        summary={() => {
          if (items.length === 0) return null;
          const summaryKeys = new Set(["SystemQty", "ReservedQty", "BookValue"]);
          const firstIdx = tableColumns.findIndex((c: any) =>
            summaryKeys.has(String(c.key ?? c.dataIndex ?? ""))
          );
          const leadingSpan = (firstIdx > 0 ? firstIdx : 1) + 1; // +1 cho cột checkbox
          const remaining = tableColumns.slice(firstIdx > 0 ? firstIdx : 1);

          return (
            <Table.Summary fixed>
              <Table.Summary.Row style={{ background: "#f7fbfa", fontWeight: 700 }}>
                <Table.Summary.Cell index={0} colSpan={leadingSpan} align="left">
                  <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                    {isEn ? "Σ Total" : "Σ Tổng cộng"}
                  </Text>
                </Table.Summary.Cell>
                {remaining.map((col: any, idx: number) => {
                  const index = leadingSpan + idx;
                  const key = String(col.key ?? col.dataIndex ?? index);
                  if (key === "SystemQty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                          {totals.sysQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "ReservedQty") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#d97706", fontSize: 12.5 }}>
                          {totals.resQty.toLocaleString(numLocale, { maximumFractionDigits: 2 })}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  if (key === "BookValue") {
                    return (
                      <Table.Summary.Cell key={key} index={index} align="right">
                        <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                          {totals.bookVal.toLocaleString(numLocale)}
                        </Text>
                      </Table.Summary.Cell>
                    );
                  }
                  return <Table.Summary.Cell key={key} index={index} />;
                })}
              </Table.Summary.Row>
            </Table.Summary>
          );
        }}
      />
    </Modal>
  );
}
