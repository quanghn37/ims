"use client";

import { useMemo } from "react";
import { Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ActionIconButton from "@/components/common/ActionIconButton";
import { useTranslation } from "@/locales/LanguageContext";
import { formatDateTimeDisplay, PaymentTermRecord } from "../types";

interface PaymentTermsTableProps {
  dataSource: PaymentTermRecord[];
  loading: boolean;
  deletingId?: number | null;
  pagination: {
    current: number;
    pageSize: number;
    total: number;
  };
  onPageChange: (page: number, pageSize: number) => void;
  onEdit: (record: PaymentTermRecord) => void;
  onDelete?: (record: PaymentTermRecord) => Promise<void> | void;
}

export default function PaymentTermsTable({
  dataSource,
  loading,
  pagination,
  onPageChange,
  onEdit,
}: PaymentTermsTableProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const currentPage = pagination.current;
  const pageSize = pagination.pageSize;

  const rawColumns: ColumnsType<PaymentTermRecord> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 60,
        align: "center",
        render: (_v, _r, idx) => (
          <span style={{ color: "#64748b", fontSize: 12.5 }}>
            {(currentPage - 1) * pageSize + idx + 1}
          </span>
        ),
      },
      {
        title: isEn ? "Term Code" : "Mã ĐKTT",
        dataIndex: "PteCode",
        key: "PteCode",
        width: 140,
        align: "left",
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#008f89" : "#94a3b8",
              fontWeight: val ? 500 : 400,
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Payment Term Name" : "Tên điều khoản thanh toán",
        dataIndex: "PteName",
        key: "PteName",
        width: 420,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#123443" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Created By" : "Người tạo",
        dataIndex: "CreatedByName",
        key: "CreatedByName",
        width: 160,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string | null) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#334155" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Created Date" : "Ngày tạo",
        dataIndex: "CreatedDate",
        key: "CreatedDate",
        width: 150,
        align: "center",
        render: (val: string | null) => (
          <span style={{ color: val ? "#475569" : "#94a3b8", fontSize: 12.5 }}>
            {formatDateTimeDisplay(val)}
          </span>
        ),
      },
      {
        title: isEn ? "Modified By" : "Người cập nhật",
        dataIndex: "ModifiedByName",
        key: "ModifiedByName",
        width: 160,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string | null) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#334155" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Modified Date" : "Ngày cập nhật",
        dataIndex: "ModifiedDate",
        key: "ModifiedDate",
        width: 150,
        align: "center",
        render: (val: string | null) => (
          <span style={{ color: val ? "#475569" : "#94a3b8", fontSize: 12.5 }}>
            {formatDateTimeDisplay(val)}
          </span>
        ),
      },
      {
        title: isEn ? "Action" : "Thao tác",
        key: "action",
        width: 64,
        align: "center",
        fixed: "right" as const,
        render: (_v, record) => (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 }}
          >
            <ActionIconButton
              action="edit"
              tooltip={t.common.edit}
              size="small"
              onClick={() => onEdit(record)}
            />
          </div>
        ),
      },
    ],
    [isEn, currentPage, pageSize, t.common.edit, onEdit]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<PaymentTermRecord>({
    tableKey: "declaration_payment_terms_table_v1",
    columns: rawColumns,
    defaultScrollX: 1336,
  });

  return (
    <div style={{ flex: "1 1 0%", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Table<PaymentTermRecord>
        className="erp-full-table erp-detail-table"
        components={{ header: { cell: ResizableTitle } }}
        bordered
        size="small"
        rowKey={(r) => String(r.Id)}
        rowClassName={() => "erp-row"}
        loading={loading}
        columns={tableColumns}
        dataSource={dataSource}
        scroll={{ x: scrollX, y: "100%" }}
        onRow={(record) => ({
          onClick: () => onEdit(record),
          style: { cursor: "pointer" },
        })}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          pageSizeOptions: ["20", "50", "100"],
          onChange: onPageChange,
          showTotal: (total, range) =>
            isEn
              ? `Showing ${range[0]}-${range[1]} of ${total} items`
              : `Hiển thị ${range[0]} - ${range[1]} / ${total} điều khoản`,
        }}
      />
    </div>
  );
}
