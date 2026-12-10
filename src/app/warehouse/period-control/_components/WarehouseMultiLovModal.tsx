"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Modal, Table, Input, Button, Space, Typography } from "antd";
import type { ColumnType } from "antd/es/table";
import { IconBuildingWarehouse, IconSearch, IconRefresh } from "@tabler/icons-react";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { WarehouseOption } from "./types";

const { Text } = Typography;

interface WarehouseMultiLovModalProps {
  open: boolean;
  onClose: () => void;
  warehouses: WarehouseOption[];
  loading: boolean;
  selectedIds: (string | number)[];
  onConfirm: (nextIds: (string | number)[]) => void;
  onRefresh?: () => void;
  isEn: boolean;
}

export default function WarehouseMultiLovModal({
  open,
  onClose,
  warehouses,
  loading,
  selectedIds,
  onConfirm,
  onRefresh,
  isEn,
}: WarehouseMultiLovModalProps) {
  const [searchText, setSearchText] = useState("");
  const [draftIds, setDraftIds] = useState<React.Key[]>([]);

  useEffect(() => {
    if (open) {
      setSearchText("");
      setDraftIds(selectedIds.map((id) => String(id)));
    }
  }, [open, selectedIds]);

  const filteredWarehouses = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    if (!kw) return warehouses;
    return warehouses.filter((w) => {
      const code = String(w.WarehouseCode || "").toLowerCase();
      const name = String(w.WarehouseName || "").toLowerCase();
      return code.includes(kw) || name.includes(kw);
    });
  }, [warehouses, searchText]);

  const rawColumns: (ColumnType<WarehouseOption> & { cannotHide?: boolean })[] = useMemo(
    () => [
      {
        title: isEn ? "No." : "STT",
        key: "stt",
        width: 55,
        align: "center",
        cannotHide: true,
        render: (_v, _r, idx) => idx + 1,
      },
      {
        title: isEn ? "Warehouse Code" : "Mã kho",
        dataIndex: "WarehouseCode",
        key: "WarehouseCode",
        width: 155,
        cannotHide: true,
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#1e293b" : "#94A3B8",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Warehouse Name" : "Tên kho",
        dataIndex: "WarehouseName",
        key: "WarehouseName",
        width: 460,
        cannotHide: true,
        render: (val: string) => (
          <span style={{ color: "#123443", fontSize: 12.5 }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Costing" : "PP tính giá",
        dataIndex: "CostingMethod",
        key: "CostingMethod",
        width: 125,
        align: "center",
        render: (val?: string) => (
          <span style={{ color: val ? "#334155" : "#94A3B8", fontSize: 12.5 }}>
            {val || "---"}
          </span>
        ),
      },
    ],
    [isEn]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<WarehouseOption>({
    tableKey: "warehouse_period_control_lov_wh_v1",
    columns: rawColumns,
    defaultScrollX: 800,
  });

  const handleToggleRow = (whId: string | number) => {
    const keyStr = String(whId);
    setDraftIds((prev) =>
      prev.includes(keyStr) ? prev.filter((k) => k !== keyStr) : [...prev, keyStr]
    );
  };

  const handleApply = () => {
    const mappedBack = draftIds.map((k) => {
      const found = warehouses.find((w) => String(w.WarehouseId) === String(k));
      return found ? found.WarehouseId : !isNaN(Number(k)) ? Number(k) : String(k);
    });
    onConfirm(mappedBack);
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      width={920}
      style={{ maxWidth: "calc(100vw - 48px)" }}
      zIndex={1300}
      title={
        <Space size={8}>
          <IconBuildingWarehouse size={18} strokeWidth={1.8} style={{ color: "#008f89" }} />
          <Text strong style={{ fontSize: 15, color: "#123443" }}>
            {isEn ? "Select Warehouse(s)" : "Chọn Kho (LOV Kho)"}
          </Text>
        </Space>
      }
      footer={
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <Space size={10}>
            <Text type="secondary" style={{ fontSize: 12.5 }}>
              {isEn ? "Selected: " : "Đã chọn: "}
              <strong style={{ color: "#008f89" }}>{draftIds.length}</strong> /{" "}
              {warehouses.length} {isEn ? "warehouses" : "kho"}
            </Text>
            {draftIds.length > 0 && (
              <Button
                type="link"
                size="small"
                onClick={() => setDraftIds([])}
                style={{ padding: 0, height: "auto", fontSize: 12.5, color: "#dc2626" }}
              >
                {isEn ? "Clear selection" : "Bỏ chọn tất cả"}
              </Button>
            )}
          </Space>

          <Space size={8}>
            <Button
              onClick={onClose}
              style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6" }}
            >
              {isEn ? "Cancel" : "Hủy"}
            </Button>
            <Button
              type="primary"
              onClick={handleApply}
              style={{
                background: "#008f89",
                borderColor: "#008f89",
                height: 32,
                borderRadius: 6,
                fontWeight: 500,
              }}
            >
              {draftIds.length > 0
                ? isEn
                  ? `Apply (${draftIds.length})`
                  : `Áp dụng (${draftIds.length} kho)`
                : isEn
                ? "Apply (All)"
                : "Áp dụng (Tất cả kho)"}
            </Button>
          </Space>
        </div>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Input
            placeholder={
              isEn
                ? "Search warehouse code or name..."
                : "Tìm theo mã kho hoặc tên kho..."
            }
            prefix={<IconSearch size={15} strokeWidth={1.8} style={{ color: "#94A3B8" }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ flex: 1, height: 32, borderRadius: 6 }}
          />
          {onRefresh && (
            <Button
              icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
              onClick={onRefresh}
              loading={loading}
              style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6", color: "#334155" }}
            >
              {isEn ? "Refresh" : "Làm mới"}
            </Button>
          )}
        </div>

        <Table
          className="erp-detail-table"
          tableLayout="fixed"
          bordered
          size="small"
          components={{ header: { cell: ResizableTitle } }}
          rowKey={(r) => String(r.WarehouseId)}
          columns={tableColumns}
          dataSource={filteredWarehouses}
          loading={loading}
          pagination={false}
          scroll={{ x: scrollX + 44, y: 380 }}
          rowSelection={{
            preserveSelectedRowKeys: true,
            selectedRowKeys: draftIds,
            onChange: (keys) => setDraftIds(keys),
          }}
          onRow={(record) => ({
            onClick: () => handleToggleRow(record.WarehouseId),
            style: { cursor: "pointer" },
          })}
        />
      </div>
    </Modal>
  );
}
