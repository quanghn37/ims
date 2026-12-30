"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal, Button, Input, Table, Space, Typography, App } from "antd";
import type { ColumnsType } from "antd/es/table";
import { LockOutlined, UnlockOutlined, CheckCircleOutlined, ExclamationCircleOutlined, HistoryOutlined } from "@ant-design/icons";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import {
  WarehousePeriodControlItem,
  formatPeriodDisplay,
  formatAuditDateTime,
  isWeightedAverageCosting,
} from "./types";

const { Text } = Typography;

interface ClosePeriodModalProps {
  open: boolean;
  targets: WarehousePeriodControlItem[];
  submitting: boolean;
  isEn: boolean;
  onCancel: () => void;
  onConfirm: (remarks: string) => Promise<void> | void;
}

export function ClosePeriodModal({
  open,
  targets,
  submitting,
  isEn,
  onCancel,
  onConfirm,
}: ClosePeriodModalProps) {
  const [remarks, setRemarks] = useState("");
  const numLocale = isEn ? "en-US" : "vi-VN";

  useEffect(() => {
    if (open) setRemarks("");
  }, [open]);

  const isBulk = targets.length > 1;
  const firstPeriod = targets[0] ? formatPeriodDisplay(targets[0].Period) : "";

  const baseColumns: ColumnsType<WarehousePeriodControlItem> = useMemo(
    () => [
      {
        title: isEn ? "Period" : "Kỳ kho",
        dataIndex: "Period",
        key: "Period",
        width: 88,
        align: "center",
        render: (val: string) => (
          <span style={{ fontFamily: "monospace", fontWeight: 600, color: "#008f89" }}>
            {formatPeriodDisplay(val)}
          </span>
        ),
      },
      {
        title: isEn ? "Warehouse" : "Kho",
        key: "warehouse",
        width: 240,
        render: (_: any, r: WarehousePeriodControlItem) => (
          <div>
            <span style={{ fontFamily: "monospace", color: "#1e293b", marginRight: 6 }}>
              {r.WarehouseCode}
            </span>
            <span style={{ color: "#123443" }}>{r.WarehouseName}</span>
          </div>
        ),
      },
      {
        title: isEn ? "Materials" : "SL VT",
        dataIndex: "TotalMaterials",
        key: "TotalMaterials",
        width: 75,
        align: "right",
        render: (v: number) => Number(v || 0).toLocaleString(numLocale),
      },
      {
        title: isEn ? "Closing Value" : "Giá trị tồn cuối",
        dataIndex: "TotalClosingValue",
        key: "TotalClosingValue",
        width: 135,
        align: "right",
        render: (v: number) => Number(v || 0).toLocaleString(numLocale),
      },
    ],
    [isEn, numLocale]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns({
    tableKey: "warehouse_period_close_modal_v1",
    columns: baseColumns,
    defaultScrollX: 540,
  });

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      centered
      width={620}
      title={
        <Space size={8}>
          <LockOutlined style={{ color: "#008f89" }} />
          <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
            {isBulk
              ? isEn
                ? `Confirm Bulk Close (${targets.length} periods)`
                : `Xác nhận Đóng kỳ hàng loạt (${targets.length} kỳ kho)`
              : isEn
              ? `Confirm Close Period ${firstPeriod}`
              : `Xác nhận Đóng kỳ ${firstPeriod}`}
          </span>
        </Space>
      }
      footer={
        <Space size={8}>
          <Button
            onClick={onCancel}
            style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6" }}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button
            type="primary"
            icon={<LockOutlined />}
            loading={submitting}
            onClick={() => onConfirm(remarks.trim())}
            style={{
              background: "#008f89",
              borderColor: "#008f89",
              height: 32,
              borderRadius: 6,
              fontWeight: 500,
            }}
          >
            {isEn
              ? `Confirm Close (${targets.length})`
              : `Xác nhận Đóng kỳ (${targets.length})`}
          </Button>
        </Space>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            background: "#eef8f6",
            border: "1px solid #b2ded9",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 12.5,
            color: "#008f89",
          }}
        >
          <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
            <CheckCircleOutlined />
            <span>
              {isEn
                ? "Passed all 3 Pre-check validations:"
                : "Đã đạt 3/3 điều kiện kiểm tra trước đóng kỳ (Pre-check):"}
            </span>
          </div>
          <div style={{ marginTop: 2, color: "#123443" }}>
            {isEn
              ? "Pending Docs = 0 · Negative Stock = 0 · Unpriced Avg Issues = 0"
              : "Phiếu chờ duyệt = 0 · Vật tư tồn âm = 0 · Xuất chưa áp giá BQ = 0"}
          </div>
        </div>

        <Table
          className="erp-detail-table"
          tableLayout="fixed"
          components={{ header: { cell: ResizableTitle } }}
          size="small"
          bordered
          pagination={false}
          rowKey="key"
          dataSource={targets}
          scroll={{ x: scrollX, y: 220 }}
          columns={tableColumns}
        />

        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 6 }}>
            {isEn ? "Closing Remarks" : "Ghi chú đóng kỳ (Remarks)"}
          </div>
          <Input.TextArea
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={
              isEn
                ? "Optional closing remarks..."
                : "VD: Đã hoàn tất kiểm kê và đối chiếu sổ sách cuối kỳ..."
            }
            style={{ borderRadius: 6, borderColor: "#dce5e6" }}
          />
        </div>
      </div>
    </Modal>
  );
}

interface ReopenPeriodModalProps {
  open: boolean;
  target: WarehousePeriodControlItem | null;
  submitting: boolean;
  isEn: boolean;
  onCancel: () => void;
  onConfirm: (remarks: string) => Promise<void> | void;
}

export function ReopenPeriodModal({
  open,
  target,
  submitting,
  isEn,
  onCancel,
  onConfirm,
}: ReopenPeriodModalProps) {
  const { message } = App.useApp();
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (open) setRemarks("");
  }, [open]);

  const handleOk = () => {
    if (!remarks.trim()) {
      message.warning(
        isEn
          ? "Please enter a reason for reopening this period!"
          : "Vui lòng nhập lý do mở lại kỳ!"
      );
      return;
    }
    onConfirm(remarks.trim());
  };

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      centered
      width={480}
      title={
        <Space size={8}>
          <UnlockOutlined style={{ color: "#d97706" }} />
          <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
            {isEn
              ? `Reopen Period ${formatPeriodDisplay(target?.Period)}`
              : `Xác nhận Mở lại kỳ ${formatPeriodDisplay(target?.Period)}`}
          </span>
        </Space>
      }
      footer={
        <Space size={8}>
          <Button
            onClick={onCancel}
            style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6" }}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button
            type="primary"
            icon={<UnlockOutlined />}
            loading={submitting}
            onClick={handleOk}
            style={{
              background: "#008f89",
              borderColor: "#008f89",
              height: 32,
              borderRadius: 6,
              fontWeight: 500,
            }}
          >
            {isEn ? "Confirm Reopen" : "Xác nhận Mở lại"}
          </Button>
        </Space>
      }
    >
      {target && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            style={{
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 6,
              padding: "10px 12px",
              fontSize: 12.5,
              color: "#92400e",
              display: "flex",
              gap: 8,
              alignItems: "flex-start",
            }}
          >
            <ExclamationCircleOutlined style={{ marginTop: 2, fontSize: 15 }} />
            <div>
              <div>
                <strong>{isEn ? "Warehouse:" : "Kho:"}</strong>{" "}
                <span style={{ fontFamily: "monospace" }}>{target.WarehouseCode}</span> —{" "}
                {target.WarehouseName}
              </div>
              <div style={{ marginTop: 2 }}>
                {isEn
                  ? `Reopening period ${formatPeriodDisplay(target.Period)} allows posting/adjusting inventory transactions in this month.`
                  : `Sau khi mở lại kỳ ${formatPeriodDisplay(target.Period)}, kế toán có thể phát sinh/điều chỉnh chứng từ kho trong tháng này.`}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "#334155", marginBottom: 6 }}>
              {isEn ? "Reason for Reopening (Remarks)" : "Lý do mở lại kỳ (Remarks)"}{" "}
              <span style={{ color: "#ef4444" }}>*</span>
            </div>
            <Input.TextArea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={
                isEn
                  ? "Required: enter audit reason for reopening..."
                  : "Bắt buộc nhập lý do mở lại sổ để lưu dấu vết kiểm toán..."
              }
              style={{ borderRadius: 6, borderColor: "#dce5e6" }}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}

interface PeriodAuditModalProps {
  open: boolean;
  record: WarehousePeriodControlItem | null;
  isEn: boolean;
  onClose: () => void;
}

export function PeriodAuditModal({
  open,
  record,
  isEn,
  onClose,
}: PeriodAuditModalProps) {
  const numLocale = isEn ? "en-US" : "vi-VN";
  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      width={520}
      title={
        <Space size={8}>
          <HistoryOutlined style={{ color: "#008f89" }} />
          <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
            {isEn ? "Period Audit History — " : "Lịch sử đóng / mở kỳ — "}
            <span style={{ fontFamily: "monospace", color: "#008f89" }}>
              {formatPeriodDisplay(record?.Period)}
            </span>
          </span>
        </Space>
      }
      footer={
        <Button
          onClick={onClose}
          style={{ height: 32, borderRadius: 6, borderColor: "#dce5e6" }}
        >
          {isEn ? "Close" : "Đóng"}
        </Button>
      }
    >
      {record && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 12.5 }}>
          <div
            style={{
              background: "#f7fbfa",
              border: "1px solid #dce5e6",
              borderRadius: 6,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontWeight: 600, color: "#123443" }}>
              {record.WarehouseName}{" "}
              <span style={{ fontFamily: "monospace", color: "#008f89", fontWeight: 500 }}>
                ({record.WarehouseCode})
              </span>
            </div>
            <div style={{ color: "#718894", marginTop: 2 }}>
              {isEn ? "Costing Method: " : "Phương pháp tính giá: "}
              <Text style={{ color: "#123443", fontSize: 12.5 }}>{record.CostingMethod || "---"}</Text>
              {" · "}
              {isEn ? "Materials: " : "SL vật tư: "}
              <Text strong style={{ color: "#123443", fontSize: 12.5 }}>
                {Number(record.TotalMaterials || 0).toLocaleString(numLocale)}
              </Text>
              {" · "}
              {isEn ? "Closing Value: " : "Giá trị tồn: "}
              <Text strong style={{ color: "#008f89", fontSize: 12.5 }}>
                {Number(record.TotalClosingValue || 0).toLocaleString(numLocale)}
              </Text>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div style={{ border: "1px solid #dce5e6", borderRadius: 6, padding: "10px 12px" }}>
              <div style={{ color: "#718894", fontSize: 11.5, marginBottom: 4 }}>
                {isEn ? "Last Closed By" : "Người đóng kỳ gần nhất"}
              </div>
              <div style={{ fontWeight: 600, color: "#123443" }}>{record.ClosedByName || record.ClosedBy || "---"}</div>
              <div style={{ color: "#718894", fontSize: 12 }}>{formatAuditDateTime(record.ClosedDate)}</div>
            </div>
            <div style={{ border: "1px solid #dce5e6", borderRadius: 6, padding: "10px 12px" }}>
              <div style={{ color: "#718894", fontSize: 11.5, marginBottom: 4 }}>
                {isEn ? "Last Reopened By" : "Người mở lại gần nhất"}
              </div>
              <div style={{ fontWeight: 600, color: "#123443" }}>{record.ReopenedByName || record.ReopenedBy || "---"}</div>
              <div style={{ color: "#718894", fontSize: 12 }}>{formatAuditDateTime(record.ReopenedDate)}</div>
            </div>
          </div>

          <div style={{ border: "1px solid #dce5e6", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#718894", fontSize: 11.5, marginBottom: 4 }}>
              {isEn ? "Pre-check Summary" : "Kết quả kiểm tra trước đóng kỳ (Pre-check)"}
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <span>
                {isEn ? "Pending Docs: " : "Chờ duyệt: "}
                <strong style={{ color: record.PendingDocCount > 0 ? "#dc2626" : "#123443" }}>
                  {record.PendingDocCount}
                </strong>
              </span>
              <span>
                {isEn ? "Negative Stock: " : "Tồn âm: "}
                <strong style={{ color: record.NegativeStockCount > 0 ? "#ea580c" : "#123443" }}>
                  {record.NegativeStockCount}
                </strong>
              </span>
              <span>
                {isEn ? "Unpriced Avg Issues: " : "Chưa áp giá BQ: "}
                <strong style={{ color: record.UnpricedAvgIssueCount > 0 ? "#d97706" : "#123443" }}>
                  {isWeightedAverageCosting(record.CostingMethod) ? record.UnpricedAvgIssueCount : "—"}
                </strong>
              </span>
            </div>
          </div>

          <div style={{ border: "1px solid #dce5e6", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#718894", fontSize: 11.5, marginBottom: 4 }}>
              {isEn ? "Remarks" : "Ghi chú (Remarks)"}
            </div>
            <div style={{ color: "#123443", whiteSpace: "pre-wrap" }}>{record.Remarks || "---"}</div>
          </div>
        </div>
      )}
    </Modal>
  );
}
