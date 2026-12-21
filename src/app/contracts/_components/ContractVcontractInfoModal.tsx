"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { App, Button, Col, Empty, Modal, Row, Space, Table, Tooltip } from "antd";
import type { ColumnType } from "antd/es/table";
import {
  IconDownload,
  IconMinus,
  IconPlus,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "@/locales/LanguageContext";
import ApprovalBadge from "@/components/common/ApprovalBadge";
import ResizableTitle from "@/components/table/ResizableTitle";
import { usePersistedTableColumns } from "@/components/table/usePersistedTableColumns";
import { contractsApi } from "../api";

interface VcontractContractSummary {
  LocalId?: string;
  ContractId?: string;
  WorkType?: string;
  RequestCode?: string;
  Status?: number;
  ContractStatus?: string;
  DownloadStatus?: number;
  UrlDownloadFile?: string | null;
  LastSyncAt?: string | null;
  LastError?: string | null;
  CreateDate?: string | null;
  ModifinedDate?: string | null;
}

interface VcontractSignerLog {
  Id: number;
  ContractId?: string;
  WorkType?: string;
  RequestCode?: string;
  SignerUsername?: string | null;
  SignerEmail?: string | null;
  SignerPhone?: string | null;
  SignerType?: string | null;
  SignStatus?: string | null;
  SignedAt?: string | null;
  Source?: string | null;
  UserId?: number | null;
  ClientId?: number | null;
  CreatedAt?: string | null;
  ModifiedAt?: string | null;
  EsignStatus?: number | null;
  ContractStatus?: string | null;
  IsCurrent?: boolean;
}

interface SignerLogGroup {
  requestCode: string;
  isCurrent: boolean;
  contractStatus: string;
  createdAt: string | null;
  items: VcontractSignerLog[];
}

interface ContractVcontractInfoModalProps {
  open: boolean;
  requestCode?: string | null;
  onClose: () => void;
}

function formatVcontractDateTime(val: string | null | undefined): string {
  if (!val) return "---";
  // BE SQL Server lưu giờ local VN nhưng driver trả kèm hậu tố 'Z' -> bỏ 'Z' để không bị cộng thêm +7h
  const normalized = String(val).replace(/Z$/i, "");
  const d = dayjs(normalized);
  return d.isValid() ? d.format("DD/MM/YYYY HH:mm:ss") : String(val);
}

function mapStatusBadge(status: string | null | undefined) {
  const upper = String(status || "").trim().toUpperCase();
  if (upper === "DONE" || upper === "FINISHED" || upper === "COMPLETED" || upper === "SIGNED") {
    return { val: "approved", label: upper };
  }
  if (upper === "PROCESSING" || upper === "WAITING" || upper === "PENDING") {
    return { val: "in_progress", label: upper };
  }
  if (
    upper === "REJECTED" ||
    upper === "CANCELLED" ||
    upper === "CANCEL" ||
    upper === "ERROR" ||
    upper === "FAILED"
  ) {
    return { val: "error", label: upper };
  }
  return { val: upper || "default", label: upper || "---" };
}

export default function ContractVcontractInfoModal({
  open,
  requestCode,
  onClose,
}: ContractVcontractInfoModalProps) {
  const { language } = useTranslation();
  const isEn = language === "en";
  const { message } = App.useApp();

  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<VcontractContractSummary | null>(null);
  const [logs, setLogs] = useState<VcontractSignerLog[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const normalizedRequestCode = String(requestCode || "").replace(/\s+/g, "").trim();

  const fetchContractLogs = useCallback(
    async (
      code: string,
      options?: { syncRequestCode?: string | null }
    ) => {
      if (!code) {
        setSummary(null);
        setLogs([]);
        return;
      }
      setLoading(true);
      try {
        if (options?.syncRequestCode) {
          try {
            await contractsApi.syncVcontractContract(options.syncRequestCode);
          } catch (syncErr: any) {
            console.warn("Đồng bộ trạng thái ký Vcontract:", syncErr?.message || syncErr);
          }
        }
        const res: any = await contractsApi.getVcontractContractLogs(code);
        const payload = res?.Data ?? res?.data ?? res ?? {};
        const nextSummary = payload?.contract ?? res?.contract ?? null;
        const nextLogs: VcontractSignerLog[] = Array.isArray(payload?.logs)
          ? payload.logs
          : Array.isArray(res?.logs)
          ? res.logs
          : [];
        setSummary(nextSummary);
        setLogs(nextLogs);

        // Mặc định mở nhóm IsCurrent = true (hoặc nhóm đầu tiên nếu không có cờ IsCurrent)
        const nextExpanded: Record<string, boolean> = {};
        let hasCurrent = false;
        nextLogs.forEach((l) => {
          const code = l.RequestCode || nextSummary?.RequestCode || "DEFAULT";
          if (l.IsCurrent) {
            nextExpanded[code] = true;
            hasCurrent = true;
          } else if (!(code in nextExpanded)) {
            nextExpanded[code] = false;
          }
        });
        if (!hasCurrent && nextLogs.length > 0) {
          const firstCode = nextLogs[0].RequestCode || nextSummary?.RequestCode || "DEFAULT";
          nextExpanded[firstCode] = true;
        }
        setExpandedGroups(nextExpanded);
      } catch (err: any) {
        console.warn("Không thể tải thông tin ký số Vcontract:", err?.message || err);
        message.error(
          err?.message ||
            (isEn ? "Failed to load digital signature info." : "Không thể tải thông tin ký số.")
        );
      } finally {
        setLoading(false);
      }
    },
    [isEn, message]
  );

  useEffect(() => {
    if (open && normalizedRequestCode) {
      fetchContractLogs(normalizedRequestCode);
    } else if (!open) {
      setSummary(null);
      setLogs([]);
      setExpandedGroups({});
    }
  }, [open, normalizedRequestCode, fetchContractLogs]);

  // Nhóm logs theo RequestCode, ưu tiên IsCurrent = true lên đầu
  const logGroups = useMemo<SignerLogGroup[]>(() => {
    const map = new Map<string, SignerLogGroup>();
    logs.forEach((item) => {
      const code = item.RequestCode || summary?.RequestCode || "---";
      const existing = map.get(code);
      if (existing) {
        existing.items.push(item);
        if (item.IsCurrent) existing.isCurrent = true;
      } else {
        map.set(code, {
          requestCode: code,
          isCurrent: Boolean(item.IsCurrent),
          contractStatus: item.ContractStatus || (item.IsCurrent ? summary?.ContractStatus || "" : ""),
          createdAt: item.CreatedAt || null,
          items: [item],
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
  }, [logs, summary?.RequestCode, summary?.ContractStatus]);

  const toggleGroup = (code: string) => {
    setExpandedGroups((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const rawColumns = useMemo<ColumnType<VcontractSignerLog>[]>(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 56,
        align: "center",
        render: (_v, _r, idx) => idx + 1,
      },
      {
        title: isEn ? "Signer" : "Người / Đơn vị ký",
        dataIndex: "SignerUsername",
        key: "SignerUsername",
        width: 260,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string | null) => (
          <Tooltip title={val || ""}>
            <span style={{ color: "#123443" }}>{val || "---"}</span>
          </Tooltip>
        ),
      },
      {
        title: isEn ? "Type" : "Loại",
        dataIndex: "SignerType",
        key: "SignerType",
        width: 110,
        align: "center",
        render: (val: string | null) => {
          const lower = String(val || "").trim().toLowerCase();
          if (lower === "client") return isEn ? "Organization" : "Đơn vị";
          if (lower === "user") return isEn ? "User" : "Cá nhân";
          return val || "---";
        },
      },
      {
        title: "Email",
        dataIndex: "SignerEmail",
        key: "SignerEmail",
        width: 175,
        align: "left",
        ellipsis: { showTitle: false },
        render: (val: string | null) => val || "---",
      },
      {
        title: isEn ? "Phone" : "Số điện thoại",
        dataIndex: "SignerPhone",
        key: "SignerPhone",
        width: 120,
        align: "center",
        render: (val: string | null) => val || "---",
      },
      {
        title: isEn ? "Sign Status" : "Trạng thái ký",
        dataIndex: "SignStatus",
        key: "SignStatus",
        width: 135,
        align: "left",
        render: (val: string | null) => {
          const mapped = mapStatusBadge(val);
          return <ApprovalBadge val={mapped.val} customLabel={mapped.label} />;
        },
      },
      {
        title: isEn ? "Signed At" : "Thời gian ký",
        dataIndex: "SignedAt",
        key: "SignedAt",
        width: 150,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
      {
        title: isEn ? "Updated At" : "Cập nhật lúc",
        dataIndex: "ModifiedAt",
        key: "ModifiedAt",
        width: 150,
        align: "center",
        render: (val: string | null) => formatVcontractDateTime(val),
      },
    ],
    [isEn]
  );

  const { tableColumns, scrollX } = usePersistedTableColumns<VcontractSignerLog>({
    tableKey: "CONTRACT_VCONTRACT_LOGS_V1",
    columns: rawColumns,
    defaultScrollX: 1120,
  });

  const contractStatusBadge = mapStatusBadge(summary?.ContractStatus);
  const processingRequestCode = useMemo(() => {
    if (
      summary?.RequestCode &&
      String(summary?.ContractStatus || "").trim().toUpperCase() === "PROCESSING"
    ) {
      return summary.RequestCode;
    }
    const processingGroup = logGroups.find(
      (g) => String(g.contractStatus || "").trim().toUpperCase() === "PROCESSING"
    );
    return processingGroup?.requestCode || null;
  }, [summary?.RequestCode, summary?.ContractStatus, logGroups]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      destroyOnHidden
      width={1180}
      style={{ maxWidth: "calc(100vw - 48px)" }}
      title={
        <span
          style={{
            color: "#008f89",
            fontWeight: 700,
            fontSize: 14,
            textTransform: "uppercase",
          }}
        >
          {isEn ? "Digital Signature Information" : "Thông tin Ký số"}
        </span>
      }
      footer={
        <Space size={8}>
          <Button
            icon={<IconRefresh size={15} strokeWidth={1.8} style={{ color: "#008f89" }} />}
            loading={loading}
            onClick={() =>
              fetchContractLogs(summary?.RequestCode || normalizedRequestCode, {
                syncRequestCode: processingRequestCode,
              })
            }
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
            {isEn ? "Sync Status" : "Đồng bộ trạng thái"}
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
      {summary && (
        <div className="erp-general-info-card" style={{ marginBottom: 12 }}>
          <Row gutter={[0, 0]} align="middle">
            <Col span={6} className="erp-info-cell">
              <span className="erp-info-label">
                {isEn ? "Request Code" : "Mã yêu cầu"}
              </span>
              <div className="erp-info-value mono">{summary.RequestCode || "---"}</div>
            </Col>
            <Col span={5} className="erp-info-cell">
              <span className="erp-info-label">
                {isEn ? "Vcontract Status" : "Trạng thái ký số"}
              </span>
              <div className="erp-info-value">
                <ApprovalBadge
                  val={contractStatusBadge.val}
                  customLabel={contractStatusBadge.label}
                />
              </div>
            </Col>
            <Col span={4} className="erp-info-cell">
              <span className="erp-info-label">
                {isEn ? "Last Sync" : "Đồng bộ gần nhất"}
              </span>
              <div className="erp-info-value">
                {formatVcontractDateTime(summary.LastSyncAt)}
              </div>
            </Col>
            <Col span={4} className="erp-info-cell">
              <span className="erp-info-label">
                {isEn ? "Created Date" : "Ngày tạo"}
              </span>
              <div className="erp-info-value">
                {formatVcontractDateTime(summary.CreateDate)}
              </div>
            </Col>
            <Col span={5} className="erp-info-cell" style={{ borderRight: "none" }}>
              <span className="erp-info-label">
                {isEn ? "Signed File / Last Error" : "Tệp đã ký / Lỗi gần nhất"}
              </span>
              <div className="erp-info-value">
                {summary.UrlDownloadFile ? (
                  <a
                    href={summary.UrlDownloadFile}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: "#008f89",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <IconDownload size={14} />
                    <span>{isEn ? "Download" : "Tải file"}</span>
                  </a>
                ) : summary.LastError ? (
                  <Tooltip title={summary.LastError}>
                    <span style={{ color: "#dc2626" }}>{summary.LastError}</span>
                  </Tooltip>
                ) : (
                  "---"
                )}
              </div>
            </Col>
          </Row>
        </div>
      )}

      {logGroups.length === 0 ? (
        <Table
          className="erp-detail-table"
          tableLayout="fixed"
          bordered
          size="small"
          rowKey="Id"
          loading={loading}
          columns={tableColumns}
          dataSource={[]}
          pagination={false}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <span style={{ color: "#64748b", fontSize: 13 }}>
                    {isEn
                      ? "No digital signature log records yet."
                      : "Chưa có dữ liệu lịch sử ký số."}
                  </span>
                }
              />
            ),
          }}
        />
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            maxHeight: 440,
            overflowY: "auto",
          }}
        >
          {logGroups.map((group) => {
            const isExpanded = Boolean(expandedGroups[group.requestCode]);
            const groupBadge = mapStatusBadge(group.contractStatus);

            return (
              <div
                key={group.requestCode}
                style={{
                  border: `1px solid ${group.isCurrent ? "#b2ded9" : "#dce5e6"}`,
                  borderRadius: 8,
                  overflow: "hidden",
                  background: "#ffffff",
                }}
              >
                <div
                  onClick={() => toggleGroup(group.requestCode)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "7px 12px",
                    background: group.isCurrent ? "#eef8f6" : "#f8fafc",
                    borderBottom: isExpanded ? "1px solid #dce5e6" : "none",
                    cursor: "pointer",
                    userSelect: "none",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        border: "1px solid #008f89",
                        color: "#008f89",
                        background: "#ffffff",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {isExpanded ? <IconMinus size={12} /> : <IconPlus size={12} />}
                    </span>
                    <span
                      style={{
                        fontFamily: "monospace",
                        fontWeight: 700,
                        fontSize: 12.5,
                        color: group.isCurrent ? "#008f89" : "#475569",
                      }}
                    >
                      {group.requestCode}
                    </span>
                    {group.contractStatus && (
                      <ApprovalBadge
                        val={groupBadge.val}
                        customLabel={groupBadge.label}
                      />
                    )}
                  </div>

                  {group.createdAt && (
                    <div
                      style={{
                        fontSize: 12,
                        color: "#64748b",
                        flexShrink: 0,
                      }}
                    >
                      {formatVcontractDateTime(group.createdAt)}
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <Table
                    className="erp-detail-table"
                    tableLayout="fixed"
                    bordered
                    size="small"
                    rowKey="Id"
                    loading={loading}
                    components={{ header: { cell: ResizableTitle } }}
                    columns={tableColumns}
                    dataSource={group.items}
                    scroll={{ x: scrollX }}
                    pagination={false}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
