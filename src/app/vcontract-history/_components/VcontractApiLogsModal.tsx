"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { App, Button, Modal, Space, Table, Tooltip } from "antd";
import type { ColumnType } from "antd/es/table";
import { IconCopy, IconRefresh, IconX } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "@/locales/LanguageContext";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import {
  vcontractHistoryApi,
  VcontractApiLogItem,
  VcontractHistoryItem,
} from "../api";

interface VcontractApiLogsModalProps {
  open: boolean;
  record: VcontractHistoryItem | null;
  onClose: () => void;
}

function formatVcontractDateTime(val: string | null | undefined): string {
  if (!val) return "---";
  const normalized = String(val).replace(/Z$/i, "");
  const d = dayjs(normalized);
  return d.isValid() ? d.format("DD/MM/YYYY HH:mm:ss") : String(val);
}

function formatJsonPretty(raw: string | null | undefined): string {
  if (!raw) return "---";
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

export default function VcontractApiLogsModal({
  open,
  record,
  onClose,
}: VcontractApiLogsModalProps) {
  const { language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";
  const { message } = App.useApp();

  const [logs, setLogs] = useState<VcontractApiLogItem[]>([]);
  const [loading, setLoading] = useState(false);

  const requestCode = record?.RequestCode || "";

  const fetchLogs = useCallback(
    async (code: string) => {
      if (!code) {
        setLogs([]);
        return;
      }
      setLoading(true);
      try {
        const res = await vcontractHistoryApi.getApiLogs({ RequestCode: code });
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.Data)
          ? res.Data
          : [];
        setLogs(list);
      } catch (err: any) {
        console.warn("Không thể tải lịch sử API Vcontract:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load Vcontract API logs." : "Không thể tải lịch sử gọi API Vcontract.")
        );
      } finally {
        setLoading(false);
      }
    },
    [isEn, message]
  );

  useEffect(() => {
    if (open && requestCode) {
      fetchLogs(requestCode);
    } else if (!open) {
      setLogs([]);
    }
  }, [open, requestCode, fetchLogs]);

  const handleCopy = (text: string | null | undefined, label: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(formatJsonPretty(text)).then(
      () =>
        message.success(
          isEn ? `Copied ${label}` : `Đã sao chép ${label}`
        ),
      () => {}
    );
  };

  const rawColumns = useMemo<ColumnType<VcontractApiLogItem>[]>(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 56,
        align: "center",
        render: (_v, _r, idx) => idx + 1,
      },
      {
        title: isEn ? "Time" : "Thời gian",
        dataIndex: "createdAt",
        key: "createdAt",
        width: 155,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
      {
        title: "Method",
        dataIndex: "method",
        key: "method",
        width: 85,
        align: "center",
        render: (val: string) => (
          <span style={{ fontFamily: "monospace", fontWeight: 600, color: "#008f89" }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: "Endpoint",
        dataIndex: "endpoint",
        key: "endpoint",
        width: 280,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string) => (
          <Tooltip title={val}>
            <span style={{ fontFamily: "monospace", color: "#1e293b", fontSize: 12 }}>
              {val || "---"}
            </span>
          </Tooltip>
        ),
      },
      {
        title: "HTTP",
        dataIndex: "statusCode",
        key: "statusCode",
        width: 80,
        align: "center",
        render: (val: number) => (
          <span
            style={{
              fontFamily: "monospace",
              color: val >= 200 && val < 300 ? "#047857" : "#dc2626",
              fontWeight: 600,
            }}
          >
            {val ?? "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Result" : "Kết quả",
        dataIndex: "success",
        key: "success",
        width: 120,
        align: "left",
        render: (val: boolean) => (
          <ApprovalBadge
            val={val ? "approved" : "error"}
            customLabel={
              val
                ? isEn
                  ? "Success"
                  : "Thành công"
                : isEn
                ? "Error"
                : "Lỗi"
            }
          />
        ),
      },
      {
        title: isEn ? "Duration (ms)" : "Thời lượng (ms)",
        dataIndex: "durationMs",
        key: "durationMs",
        width: 125,
        align: "right",
        render: (val: number) =>
          val !== undefined && val !== null
            ? Number(val).toLocaleString(numLocale)
            : "---",
      },
      {
        title: isEn ? "Error Message" : "Thông báo lỗi",
        dataIndex: "errorMessage",
        key: "errorMessage",
        width: 200,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string | null) =>
          val ? (
            <Tooltip title={val}>
              <span style={{ color: "#dc2626" }}>{val}</span>
            </Tooltip>
          ) : (
            <span style={{ color: "#94a3b8" }}>---</span>
          ),
      },
      {
        title: "Request Payload",
        dataIndex: "RequestPayload",
        key: "RequestPayload",
        width: 260,
        align: "left",
        render: (val: string | null) =>
          val ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <Tooltip
                title={
                  <pre
                    style={{
                      margin: 0,
                      maxHeight: 320,
                      maxWidth: 480,
                      overflow: "auto",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      fontSize: 11.5,
                    }}
                  >
                    {formatJsonPretty(val)}
                  </pre>
                }
                styles={{ root: { maxWidth: 520 } }}
              >
                <span
                  style={{
                    fontFamily: "monospace",
                    fontSize: 12,
                    color: "#334155",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {val}
                </span>
              </Tooltip>
              <Button
                type="text"
                size="small"
                icon={<IconCopy size={13} />}
                onClick={() => handleCopy(val, "Request Payload")}
                style={{ color: "#008f89", padding: "0 4px", height: 22, flexShrink: 0 }}
              />
            </div>
          ) : (
            <span style={{ color: "#94a3b8" }}>---</span>
          ),
      },
      {
        title: "Response Payload",
        dataIndex: "ResponsePayload",
        key: "ResponsePayload",
        width: 320,
        align: "left",
        render: (val: string | null) =>
          val ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <Tooltip
                title={
                  <pre
                    style={{
                      margin: 0,
                      maxHeight: 320,
                      maxWidth: 520,
                      overflow: "auto",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      fontSize: 11.5,
                    }}
                  >
                    {formatJsonPretty(val)}
                  </pre>
                }
                styles={{ root: { maxWidth: 560 } }}
              >
                <span
                  style={{
                    fontFamily: "monospace",
                    fontSize: 12,
                    color: "#334155",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {val}
                </span>
              </Tooltip>
              <Button
                type="text"
                size="small"
                icon={<IconCopy size={13} />}
                onClick={() => handleCopy(val, "Response Payload")}
                style={{ color: "#008f89", padding: "0 4px", height: 22, flexShrink: 0 }}
              />
            </div>
          ) : (
            <span style={{ color: "#94a3b8" }}>---</span>
          ),
      },
    ],
    [isEn, numLocale]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<VcontractApiLogItem>({
    tableKey: "VCONTRACT_API_LOGS_V2",
    columns: rawColumns,
    defaultScrollX: 1700,
  });

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      destroyOnHidden
      width={1240}
      style={{ maxWidth: "calc(100vw - 48px)" }}
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              color: "#008f89",
              fontWeight: 700,
              fontSize: 14,
              textTransform: "uppercase",
            }}
          >
            {isEn ? "Vcontract API Logs" : "Lịch sử gọi API Vcontract"}
          </span>
          {requestCode && (
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 12.5,
                color: "#1e293b",
                background: "#eef8f6",
                border: "1px solid #b2ded9",
                borderRadius: 6,
                padding: "1px 8px",
                fontWeight: 600,
              }}
            >
              {requestCode}
            </span>
          )}
        </div>
      }
      footer={
        <Space size={8}>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={() => fetchLogs(requestCode)}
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
            icon={<IconX size={15} strokeWidth={1.8} />}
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
            {isEn ? "Close" : "Đóng"}
          </Button>
        </Space>
      }
    >
      <Table
        className="erp-detail-table"
        tableLayout="fixed"
        bordered
        size="small"
        rowKey="id"
        loading={loading}
        components={{ header: { cell: ResizableTitle } }}
        columns={tableColumns}
        dataSource={logs}
        scroll={{ x: scrollX, y: 460 }}
        pagination={false}
      />
    </Modal>
  );
}
