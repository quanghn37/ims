"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import { App, Button, Input, Modal, Select, Space, Table, Tooltip } from "antd";
import type { ColumnType } from "antd/es/table";
import {
  IconBan,
  IconDownload,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconSend,
  IconSettings,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { ErpPageContainer } from "@/components/layout/ErpPageContainer";
import { useTranslation } from "@/locales/LanguageContext";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ActionIconButton from "@/components/common/ActionIconButton";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { vcontractHistoryApi, VcontractHistoryItem } from "./api";
import VcontractApiLogsModal from "./_components/VcontractApiLogsModal";

function isVcontractSuccess(res: any): boolean {
  if (!res) return false;
  return (
    res.Success === "true" ||
    res.Success === true ||
    res.success === true ||
    res.ok === true
  );
}

function formatVcontractDateTime(val: string | null | undefined): string {
  if (!val) return "---";
  const normalized = String(val).replace(/Z$/i, "");
  const d = dayjs(normalized);
  return d.isValid() ? d.format("DD/MM/YYYY HH:mm:ss") : String(val);
}

function mapVcontractStatusBadge(status: string | null | undefined, isEn: boolean) {
  const upper = String(status || "").trim().toUpperCase();
  switch (upper) {
    case "FINISHED":
    case "COMPLETED":
      return { val: "approved", label: upper };
    case "PROCESSING":
    case "WAITING":
    case "PENDING":
      return { val: "in_progress", label: upper };
    case "REJECTED":
    case "CANCELLED":
    case "ERROR":
    case "FAILED":
      return { val: "error", label: upper };
    default:
      return { val: upper || "default", label: upper || (isEn ? "Unknown" : "---") };
  }
}

export default function VcontractHistoryPage() {
  const { language } = useTranslation();
  const isEn = language === "en";
  const numLocale = isEn ? "en-US" : "vi-VN";
  const { message, modal } = App.useApp();

  const [workType, setWorkType] = useState<string>("sub_contract");
  const [contractStatus, setContractStatus] = useState<string>("");
  const [keyword, setKeyword] = useState<string>("");

  const [items, setItems] = useState<VcontractHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });

  const [selectedLogRecord, setSelectedLogRecord] = useState<VcontractHistoryItem | null>(null);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [selectedRows, setSelectedRows] = useState<VcontractHistoryItem[]>([]);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [resending, setResending] = useState(false);
  const [isResubmitModalOpen, setIsResubmitModalOpen] = useState(false);
  const [resubmitReason, setResubmitReason] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  const fetchList = useCallback(
    async (page = 1, pageSize = 20, nextWorkType = workType, nextStatus = contractStatus) => {
      setLoading(true);
      try {
        const res = await vcontractHistoryApi.getContracts({
          WorkType: nextWorkType,
          ContractStatus: nextStatus,
          Page: page,
          PageSize: pageSize,
        });
        const list = Array.isArray(res?.Data)
          ? res.Data
          : Array.isArray(res?.data)
          ? res.data
          : [];
        const total = Number(res?.TotalRows ?? res?.total ?? list.length);
        setItems(list);
        setSelectedRowKeys([]);
        setSelectedRows([]);
        setPagination({
          current: Number(res?.PageNum ?? res?.page ?? page),
          pageSize: Number(res?.PageSize ?? res?.pageSize ?? pageSize),
          total,
        });
      } catch (err: any) {
        console.warn("Không thể tải danh sách lịch sử Vcontract:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load Vcontract history." : "Không thể tải danh sách lịch sử Vcontract.")
        );
      } finally {
        setLoading(false);
      }
    },
    [workType, contractStatus, isEn, message]
  );

  useEffect(() => {
    fetchList(1, pagination.pageSize, workType, contractStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workType, contractStatus]);

  const filteredItems = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    if (!kw) return items;
    return items.filter(
      (it) =>
        String(it.RequestCode || "").toLowerCase().includes(kw) ||
        String(it.ContractId || "").toLowerCase().includes(kw) ||
        String(it.ContractStatus || "").toLowerCase().includes(kw) ||
        String(it.LastError || "").toLowerCase().includes(kw)
    );
  }, [items, keyword]);

  const handleOpenLogs = useCallback((record: VcontractHistoryItem) => {
    setSelectedLogRecord(record);
    setIsLogsModalOpen(true);
  }, []);

  const handleCancelSign = () => {
    if (selectedRows.length === 0) return;
    setCancelReason("");
    setIsCancelModalOpen(true);
  };

  const handleOpenResubmit = () => {
    if (selectedRows.length === 0) return;
    setResubmitReason("");
    setIsResubmitModalOpen(true);
  };

  const handleConfirmResubmit = async () => {
    const trimmedReason = resubmitReason.trim();
    if (!trimmedReason) {
      message.warning(
        isEn
          ? "Please enter a reason for cancelling & re-signing."
          : "Vui lòng nhập lý do hủy & ký lại."
      );
      return;
    }
    if (selectedRows.length === 0) return;

    setResubmitting(true);
    let successCount = 0;
    const newCodes: string[] = [];
    const errors: string[] = [];

    try {
      for (const row of selectedRows) {
        try {
          const res = await vcontractHistoryApi.resubmitContract({
            RequestCode: row.RequestCode,
            Reason: trimmedReason,
          });
          if (isVcontractSuccess(res)) {
            successCount += 1;
            const newCode = res?.Data?.newRequestCode ?? res?.newRequestCode;
            if (newCode) newCodes.push(newCode);
          } else {
            const errMsg =
              res?.Message ||
              res?.message ||
              res?.Data?.message ||
              res?.data?.message ||
              (isEn ? "Cancel & re-sign failed." : "Hủy & ký lại thất bại.");
            errors.push(`${row.RequestCode}: ${errMsg}`);
          }
        } catch (err: any) {
          const errMsg =
            err?.message ||
            (isEn ? "Cancel & re-sign failed." : "Hủy & ký lại thất bại.");
          errors.push(`${row.RequestCode}: ${errMsg}`);
        }
      }

      if (successCount > 0) {
        const suffix = newCodes.length > 0 ? ` (${newCodes.join(", ")})` : "";
        message.success(
          isEn
            ? `Cancelled & re-submitted ${successCount}/${selectedRows.length} contract(s)${suffix}.`
            : `Đã hủy & ký lại thành công ${successCount}/${selectedRows.length} chứng từ${suffix}.`
        );
        setIsResubmitModalOpen(false);
        setResubmitReason("");
        await fetchList(pagination.current, pagination.pageSize);
      }
      if (errors.length > 0) {
        message.error(
          errors.length === 1
            ? errors[0]
            : `${isEn ? "Failed" : "Thất bại"} (${errors.length}): ${errors.join("; ")}`
        );
      }
    } finally {
      setResubmitting(false);
    }
  };

  const handleConfirmCancelSign = async () => {
    const trimmedReason = cancelReason.trim();
    if (!trimmedReason) {
      message.warning(
        isEn ? "Please enter a cancellation reason." : "Vui lòng nhập lý do hủy ký."
      );
      return;
    }
    if (selectedRows.length === 0) return;

    setCancelling(true);
    let successCount = 0;
    const errors: string[] = [];

    try {
      for (const row of selectedRows) {
        try {
          const res = await vcontractHistoryApi.cancelContract({
            RequestCode: row.RequestCode,
            Reason: trimmedReason,
          });
          if (isVcontractSuccess(res)) {
            successCount += 1;
          } else {
            const errMsg =
              res?.Message ||
              res?.message ||
              res?.Data?.message ||
              res?.data?.message ||
              (isEn ? "Cancel signing failed." : "Không thể hủy hợp đồng/văn bản");
            errors.push(`${row.RequestCode}: ${errMsg}`);
          }
        } catch (err: any) {
          const errMsg =
            err?.message ||
            (isEn ? "Cancel signing failed." : "Không thể hủy hợp đồng/văn bản");
          errors.push(`${row.RequestCode}: ${errMsg}`);
        }
      }

      if (successCount > 0) {
        message.success(
          isEn
            ? `Cancelled signing for ${successCount}/${selectedRows.length} contract(s).`
            : `Đã hủy ký thành công ${successCount}/${selectedRows.length} chứng từ.`
        );
      }
      if (errors.length > 0) {
        message.error(
          errors.length === 1
            ? errors[0]
            : `${isEn ? "Failed" : "Thất bại"} (${errors.length}): ${errors.join("; ")}`
        );
      }

      if (successCount > 0) {
        setIsCancelModalOpen(false);
        setCancelReason("");
        await fetchList(pagination.current, pagination.pageSize);
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleResendVcontract = () => {
    if (selectedRows.length === 0) return;
    modal.confirm({
      title: isEn ? "Resend to Vcontract" : "Xác nhận Đẩy lại Vcontract",
      content: isEn
        ? `Resend ${selectedRows.length} selected contract(s) (${selectedRows.map((r) => r.RequestCode).join(", ")}) to Vcontract?`
        : `Bạn có chắc chắn muốn đẩy lại ${selectedRows.length} chứng từ (${selectedRows.map((r) => r.RequestCode).join(", ")}) sang Vcontract?`,
      okText: isEn ? "Resend" : "Đẩy lại",
      cancelText: isEn ? "Cancel" : "Hủy",
      centered: true,
      onOk: async () => {
        setResending(true);
        let successCount = 0;
        const errors: string[] = [];

        try {
          for (const row of selectedRows) {
            try {
              const res = await vcontractHistoryApi.postContract({
                RequestCode: row.RequestCode,
              });
              if (isVcontractSuccess(res)) {
                successCount += 1;
              } else {
                const errMsg =
                  res?.Message ||
                  res?.message ||
                  res?.Data?.message ||
                  res?.data?.message ||
                  (isEn ? "Failed to resend to Vcontract." : "Đẩy lại Vcontract thất bại.");
                errors.push(`${row.RequestCode}: ${errMsg}`);
              }
            } catch (err: any) {
              const errMsg =
                err?.message ||
                (isEn ? "Failed to resend to Vcontract." : "Đẩy lại Vcontract thất bại.");
              errors.push(`${row.RequestCode}: ${errMsg}`);
            }
          }

          if (successCount > 0) {
            message.success(
              isEn
                ? `Resent ${successCount}/${selectedRows.length} contract(s) to Vcontract successfully.`
                : `Đã đẩy lại Vcontract thành công ${successCount}/${selectedRows.length} chứng từ.`
            );
            await fetchList(pagination.current, pagination.pageSize);
          }
          if (errors.length > 0) {
            message.error(
              errors.length === 1
                ? errors[0]
                : `${isEn ? "Failed" : "Thất bại"} (${errors.length}): ${errors.join("; ")}`
            );
          }
        } finally {
          setResending(false);
        }
      },
    });
  };

  const rawColumns = useMemo<ColumnType<VcontractHistoryItem>[]>(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 56,
        align: "center",
        render: (_v, _r, idx) => (pagination.current - 1) * pagination.pageSize + idx + 1,
      },
      {
        title: isEn ? "Request Code" : "Mã yêu cầu",
        dataIndex: "RequestCode",
        key: "RequestCode",
        width: 230,
        align: "left",
        render: (val: string) => (
          <span style={{ fontFamily: "monospace", color: "#1e293b", fontWeight: 500 }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: isEn ? "Contract ID" : "ID Hợp đồng",
        dataIndex: "ContractId",
        key: "ContractId",
        width: 115,
        align: "left",
        render: (val: string) => (
          <span style={{ fontFamily: "monospace", color: "#475569" }}>{val || "---"}</span>
        ),
      },
      {
        title: isEn ? "Work Type" : "Loại chứng từ",
        dataIndex: "WorkType",
        key: "WorkType",
        width: 130,
        align: "left",
        render: (val: string) => val || "---",
      },
      {
        title: isEn ? "Vcontract Status" : "Trạng thái Vcontract",
        dataIndex: "ContractStatus",
        key: "ContractStatus",
        width: 165,
        align: "left",
        render: (val: string) => {
          const mapped = mapVcontractStatusBadge(val, isEn);
          return <ApprovalBadge val={mapped.val} customLabel={mapped.label} />;
        },
      },
      {
        title: isEn ? "File Download" : "Tệp đã ký",
        dataIndex: "DownloadStatus",
        key: "DownloadStatus",
        width: 135,
        align: "center",
        render: (_val: number, row: VcontractHistoryItem) =>
          row.UrlDownloadFile ? (
            <a
              href={row.UrlDownloadFile}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                color: "#008f89",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 12.5,
              }}
            >
              <IconDownload size={14} />
              <span>{isEn ? "Download" : "Tải file"}</span>
            </a>
          ) : (
            <span style={{ color: "#94a3b8" }}>---</span>
          ),
      },
      {
        title: isEn ? "Sync Count" : "Số lần đồng bộ",
        dataIndex: "Count",
        key: "Count",
        width: 120,
        align: "right",
        render: (val: number) => Number(val || 0).toLocaleString(numLocale),
      },
      {
        title: isEn ? "Last Sync" : "Đồng bộ gần nhất",
        dataIndex: "LastSyncAt",
        key: "LastSyncAt",
        width: 155,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
      {
        title: isEn ? "Last Error" : "Lỗi gần nhất",
        dataIndex: "LastError",
        key: "LastError",
        width: 220,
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
        title: isEn ? "Created Date" : "Ngày tạo",
        dataIndex: "CreateDate",
        key: "CreateDate",
        width: 155,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
      {
        title: isEn ? "Modified Date" : "Ngày cập nhật",
        dataIndex: "ModifinedDate",
        key: "ModifinedDate",
        width: 155,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
      {
        title: (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
            <IconSettings size={16} strokeWidth={1.8} style={{ color: "#008f89" }} />
          </div>
        ),
        key: "action",
        width: 64,
        align: "center",
        fixed: "right",
        render: (_v, record) => (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
          >
            <ActionIconButton
              action="view"
              tooltip={isEn ? "View API Logs" : "Xem lịch sử gọi API"}
              size="small"
              onClick={() => handleOpenLogs(record)}
            />
          </div>
        ),
      },
    ],
    [isEn, numLocale, pagination.current, pagination.pageSize, handleOpenLogs]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<VcontractHistoryItem>({
    tableKey: "VCONTRACT_HISTORY_LIST_V1",
    columns: rawColumns,
    actionColumnKey: "action",
    defaultScrollX: 1620,
  });

  const handleRefreshAndSync = async () => {
    if (selectedRows.length > 0) {
      setLoading(true);
      try {
        await Promise.allSettled(
          selectedRows.map((row) =>
            vcontractHistoryApi.syncContract({ RequestCode: row.RequestCode })
          )
        );
      } finally {
        await fetchList(pagination.current, pagination.pageSize);
      }
      return;
    }
    await fetchList(pagination.current, pagination.pageSize);
  };

  return (
    <ErpPageContainer>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 10,
          flexWrap: "nowrap",
        }}
      >
        <Space size={8} wrap={false}>
          <Select
            value={workType}
            onChange={(val) => setWorkType(val)}
            style={{ width: 170 }}
            options={[
              { value: "sub_contract", label: isEn ? "Sub-Contract" : "Hợp đồng NCC" },
              { value: "", label: isEn ? "All Work Types" : "Tất cả loại" },
            ]}
          />
          <Select
            value={contractStatus}
            onChange={(val) => setContractStatus(val)}
            style={{ width: 185 }}
            options={[
              { value: "", label: isEn ? "All Statuses" : "Tất cả trạng thái" },
              { value: "PROCESSING", label: "PROCESSING" },
              { value: "WAITING", label: "WAITING" },
              { value: "FINISHED", label: "FINISHED" },
              { value: "REJECTED", label: "REJECTED" },
              { value: "ERROR", label: "ERROR" },
            ]}
          />
          <Input
            allowClear
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            prefix={<IconSearch size={15} style={{ color: "#94a3b8" }} />}
            placeholder={isEn ? "Search request code, contract ID..." : "Tìm mã yêu cầu, ID hợp đồng..."}
            style={{ width: 260, borderRadius: 6 }}
          />
        </Space>

        <Space size={8} wrap={false}>
          <Button
            danger
            icon={<IconBan size={15} strokeWidth={1.8} />}
            disabled={selectedRowKeys.length === 0 || resending || resubmitting}
            onClick={handleCancelSign}
            style={{
              height: 32,
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {isEn ? "Cancel Signing" : "Hủy ký"}
            {selectedRowKeys.length > 0 ? ` (${selectedRowKeys.length})` : ""}
          </Button>
          <Button
            icon={
              <IconRotateClockwise
                size={15}
                strokeWidth={1.8}
                style={{ color: selectedRowKeys.length > 0 ? "#d97706" : undefined }}
              />
            }
            disabled={selectedRowKeys.length === 0 || cancelling || resending}
            onClick={handleOpenResubmit}
            style={{
              height: 32,
              borderRadius: 6,
              borderColor: selectedRowKeys.length > 0 ? "#f59e0b" : undefined,
              color: selectedRowKeys.length > 0 ? "#b45309" : undefined,
              background: selectedRowKeys.length > 0 ? "#fffbeb" : undefined,
              fontSize: 13,
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {isEn ? "Cancel & Re-sign" : "Hủy & Ký lại"}
            {selectedRowKeys.length > 0 ? ` (${selectedRowKeys.length})` : ""}
          </Button>
          <Button
            type="primary"
            icon={<IconSend size={15} strokeWidth={1.8} />}
            loading={resending}
            disabled={selectedRowKeys.length === 0 || cancelling || resubmitting}
            onClick={handleResendVcontract}
            style={{
              height: 32,
              borderRadius: 6,
              background: selectedRowKeys.length > 0 ? "#008f89" : undefined,
              borderColor: selectedRowKeys.length > 0 ? "#008f89" : undefined,
              fontSize: 13,
              fontWeight: 500,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {isEn ? "Resend Vcontract" : "Đẩy lại Vcontract"}
            {selectedRowKeys.length > 0 ? ` (${selectedRowKeys.length})` : ""}
          </Button>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={handleRefreshAndSync}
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
        </Space>
      </div>

      <Table
        className="erp-full-table"
        tableLayout="fixed"
        bordered
        size="small"
        rowKey={(r) => `${r.LocalId}-${r.RequestCode}`}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys, rows) => {
            setSelectedRowKeys(keys);
            setSelectedRows(rows);
          },
          columnWidth: 44,
        }}
        loading={loading}
        components={{ header: { cell: ResizableTitle } }}
        columns={tableColumns}
        dataSource={filteredItems}
        scroll={{ x: scrollX, y: "100%" }}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          pageSizeOptions: ["20", "50", "100"],
          showTotal: (total, range) =>
            isEn
              ? `${range[0]}–${range[1]} of ${total}`
              : `${range[0]}–${range[1]} / ${total} bản ghi`,
          onChange: (page, pageSize) => fetchList(page, pageSize),
        }}
      />

      <VcontractApiLogsModal
        open={isLogsModalOpen}
        record={selectedLogRecord}
        onClose={() => setIsLogsModalOpen(false)}
      />

      <Modal
        open={isCancelModalOpen}
        onCancel={() => {
          if (!cancelling) setIsCancelModalOpen(false);
        }}
        centered
        destroyOnHidden
        width={520}
        title={
          <span
            style={{
              color: "#dc2626",
              fontWeight: 700,
              fontSize: 14,
              textTransform: "uppercase",
            }}
          >
            {isEn ? "Cancel Vcontract Signing" : "Xác nhận Hủy ký Vcontract"}
          </span>
        }
        footer={
          <Space size={8}>
            <Button
              danger
              type="primary"
              icon={<IconBan size={15} strokeWidth={1.8} />}
              loading={cancelling}
              onClick={handleConfirmCancelSign}
              style={{
                height: 32,
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Confirm Cancel" : "Xác nhận hủy ký"}
            </Button>
            <Button
              disabled={cancelling}
              onClick={() => setIsCancelModalOpen(false)}
              style={{
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {isEn ? "Close" : "Đóng"}
            </Button>
          </Space>
        }
      >
        <div style={{ marginBottom: 10, fontSize: 13, color: "#334155" }}>
          {isEn
            ? `Selected ${selectedRows.length} contract(s) to cancel signing:`
            : `Bạn đang chọn hủy ký ${selectedRows.length} chứng từ:`}
          <div
            style={{
              marginTop: 6,
              padding: "6px 10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 6,
              maxHeight: 96,
              overflowY: "auto",
              fontFamily: "monospace",
              fontSize: 12,
              color: "#1e293b",
            }}
          >
            {selectedRows.map((r) => r.RequestCode).join(", ")}
          </div>
        </div>
        <div>
          <div className="erp-info-label" style={{ marginBottom: 4 }}>
            {isEn ? "Cancellation Reason" : "Lý do hủy ký"}{" "}
            <span style={{ color: "#ef4444" }}>*</span>
          </div>
          <Input.TextArea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder={
              isEn
                ? "Enter reason for cancelling signing..."
                : "VD: Sai thông tin hợp đồng, hủy để trình lại"
            }
            maxLength={500}
          />
        </div>
      </Modal>

      <Modal
        open={isResubmitModalOpen}
        onCancel={() => {
          if (!resubmitting) setIsResubmitModalOpen(false);
        }}
        centered
        destroyOnHidden
        width={520}
        title={
          <span
            style={{
              color: "#d97706",
              fontWeight: 700,
              fontSize: 14,
              textTransform: "uppercase",
            }}
          >
            {isEn ? "Cancel & Re-sign Vcontract" : "Xác nhận Hủy & Ký lại Vcontract"}
          </span>
        }
        footer={
          <Space size={8}>
            <Button
              type="primary"
              icon={<IconRotateClockwise size={15} strokeWidth={1.8} />}
              loading={resubmitting}
              onClick={handleConfirmResubmit}
              style={{
                height: 32,
                borderRadius: 6,
                background: "#d97706",
                borderColor: "#d97706",
                fontSize: 13,
                fontWeight: 500,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {isEn ? "Confirm Cancel & Re-sign" : "Xác nhận Hủy & Ký lại"}
            </Button>
            <Button
              disabled={resubmitting}
              onClick={() => setIsResubmitModalOpen(false)}
              style={{
                height: 32,
                borderRadius: 6,
                borderColor: "#dce5e6",
                color: "#334155",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {isEn ? "Close" : "Đóng"}
            </Button>
          </Space>
        }
      >
        <div style={{ marginBottom: 10, fontSize: 13, color: "#334155" }}>
          {isEn
            ? `Selected ${selectedRows.length} contract(s) to cancel & re-sign:`
            : `Bạn đang chọn hủy & ký lại ${selectedRows.length} chứng từ:`}
          <div
            style={{
              marginTop: 6,
              padding: "6px 10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 6,
              maxHeight: 96,
              overflowY: "auto",
              fontFamily: "monospace",
              fontSize: 12,
              color: "#1e293b",
            }}
          >
            {selectedRows.map((r) => r.RequestCode).join(", ")}
          </div>
        </div>
        <div>
          <div className="erp-info-label" style={{ marginBottom: 4 }}>
            {isEn ? "Reason" : "Lý do hủy & ký lại"}{" "}
            <span style={{ color: "#ef4444" }}>*</span>
          </div>
          <Input.TextArea
            rows={3}
            value={resubmitReason}
            onChange={(e) => setResubmitReason(e.target.value)}
            placeholder={
              isEn
                ? "Enter reason for cancelling & re-signing..."
                : "VD: Thay đổi GĐ DA, hủy bản cũ và đẩy ký lại"
            }
            maxLength={500}
          />
        </div>
      </Modal>
    </ErpPageContainer>
  );
}
