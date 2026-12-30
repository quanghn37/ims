"use client";

import { useMemo } from "react";
import { Table, Tooltip, Empty, Button, Space } from "antd";
import type { ColumnsType } from "antd/es/table";
import { IconPlus, IconFilterOff } from "@tabler/icons-react";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import { useTranslation } from "@/locales/LanguageContext";
import { ClientRecord, getClientGroupLabel } from "../types";

interface ClientsTableProps {
  dataSource: ClientRecord[];
  loading: boolean;
  hasActiveFilters?: boolean;
  searchKeyword?: string;
  onResetFilters?: () => void;
  onCreateFromEmpty?: () => void;
  pagination: {
    current: number;
    pageSize: number;
    total: number;
  };
  onPageChange: (page: number, pageSize: number) => void;
  onEdit: (record: ClientRecord) => void;
}

export default function ClientsTable({
  dataSource,
  loading,
  hasActiveFilters = false,
  searchKeyword = "",
  onResetFilters,
  onCreateFromEmpty,
  pagination,
  onPageChange,
  onEdit,
}: ClientsTableProps) {
  const { t, language } = useTranslation();
  const isEn = language === "en";
  const currentPage = pagination.current;
  const pageSize = pagination.pageSize;

  // Thứ tự cột chính xác: STT / Nhóm / Mã / Mã số thuế / Tên đối tượng / Tên viết tắt / Địa chỉ / Số điện thoại / Email / Hiệu lực / Thao tác
  const rawColumns: ColumnsType<ClientRecord> = useMemo(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 50,
        align: "center",
        render: (_v, _r, idx) => (
          <span style={{ color: "#64748b", fontSize: 12.5 }}>
            {(currentPage - 1) * pageSize + idx + 1}
          </span>
        ),
      },
      {
        title: isEn ? "Group" : "Nhóm",
        dataIndex: "ClientGroup",
        key: "ClientGroup",
        width: 125,
        align: "left",
        render: (val: string | null) => {
          const display = getClientGroupLabel(val, language);
          return (
            <span style={{ color: display ? "#334155" : "#94a3b8" }}>
              {display || "---"}
            </span>
          );
        },
      },
      {
        title: isEn ? "Code" : "Mã",
        dataIndex: "VenCode",
        key: "VenCode",
        width: 105,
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
        title: isEn ? "Tax ID" : "Mã số thuế",
        dataIndex: "TaxID",
        key: "TaxID",
        width: 120,
        align: "left",
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#1e293b" : "#94a3b8",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Partner Name" : "Tên đối tượng",
        dataIndex: "CompanyName",
        key: "CompanyName",
        width: 270,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#123443" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Alias" : "Tên viết tắt",
        dataIndex: "ClientAlias",
        key: "ClientAlias",
        width: 165,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#123443" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Address" : "Địa chỉ",
        dataIndex: "Address",
        key: "Address",
        width: 265,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#475569" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Phone" : "Số điện thoại",
        dataIndex: "PhoneMain",
        key: "PhoneMain",
        width: 120,
        align: "center",
        render: (val: string) => (
          <span
            style={{
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              color: val ? "#1e293b" : "#94a3b8",
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: "Email",
        dataIndex: "EmailMain",
        key: "EmailMain",
        width: 215,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val || ""}>
            <span style={{ color: val ? "#334155" : "#94a3b8" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Status" : "Hiệu lực",
        dataIndex: "IsActive",
        key: "IsActive",
        width: 128,
        align: "left",
        render: (val: boolean) => (
          <ApprovalBadge
            val={val !== false ? "approved" : "draft"}
            customLabel={
              val !== false
                ? isEn
                  ? "Active"
                  : "Đang hiệu lực"
                : isEn
                ? "Inactive"
                : "Không hiệu lực"
            }
          />
        ),
      },
      {
        title: isEn ? "Action" : "Thao tác",
        key: "action",
        width: 72,
        align: "center",
        fixed: "right" as const,
        render: (_v, record) => (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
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
    [isEn, language, currentPage, pageSize, t.common.edit, onEdit]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<ClientRecord>({
    tableKey: "declaration_clients_table_v1",
    columns: rawColumns,
    defaultScrollX: 1640,
  });

  return (
    <div style={{ flex: "1 1 0%", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <style>{`
        .erp-clients-table .ant-table-tbody > tr:nth-child(even) > td {
          background-color: #fafcfd;
        }
        .erp-clients-table .ant-table-tbody > tr:hover > td {
          background-color: #f0f9f8 !important;
        }
      `}</style>
      <Table<ClientRecord>
        className="erp-full-table erp-detail-table erp-clients-table"
        components={{ header: { cell: ResizableTitle } }}
        bordered
        size="small"
        rowKey={(r) => String(r.ClientID)}
        rowClassName={() => "erp-row"}
        loading={loading}
        columns={tableColumns}
        dataSource={dataSource}
        scroll={{ x: scrollX, y: "100%" }}
        locale={{
          emptyText: hasActiveFilters ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <span style={{ color: "#64748b", fontSize: 13 }}>
                  {searchKeyword.trim()
                    ? isEn
                      ? `No business partners matched "${searchKeyword.trim()}"`
                      : `Không tìm thấy đối tượng phù hợp với "${searchKeyword.trim()}"`
                    : isEn
                    ? "No business partners matched current filters"
                    : "Không có đối tượng nào khớp với bộ lọc hiện tại"}
                </span>
              }
            >
              <Space size={8}>
                {onResetFilters && (
                  <Button
                    size="small"
                    icon={<IconFilterOff size={14} />}
                    onClick={onResetFilters}
                    style={{ borderRadius: 6 }}
                  >
                    {isEn ? "Clear filters" : "Xóa bộ lọc"}
                  </Button>
                )}
                {onCreateFromEmpty && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<IconPlus size={14} />}
                    onClick={onCreateFromEmpty}
                    style={{
                      background: "#008f89",
                      borderColor: "#008f89",
                      borderRadius: 6,
                    }}
                  >
                    {isEn ? "Create New" : "Tạo mới"}
                  </Button>
                )}
              </Space>
            </Empty>
          ) : undefined,
        }}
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
              : `Hiển thị ${range[0]} - ${range[1]} / ${total} đối tượng`,
        }}
      />
    </div>
  );
}
