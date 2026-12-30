"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Modal, Table, Select, Input, Button, Space, Checkbox, InputNumber, Pagination, App } from "antd";
import type { ColumnsType } from "antd/es/table";
import { IconPlus, IconX } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useTranslation } from "@/locales/LanguageContext";
import { invoicesApi } from "../api";
import { PaymentPrepItem } from "../types";
import ResizableTitle from "@/components/table/ResizableTitle";

const STORAGE_KEY_ADD_IPC_ITEMS_COL_WIDTHS = "ADD_IPC_ITEMS_COL_WIDTHS";

const defaultColWidths: Record<string, number> = {
  ApprovedWorkCat: 125,
  OrderCode: 145,
  DocNo: 145,
  SubmissionDate: 95,
  WorkName: 200,
  SubmissionName: 230,
  Unit: 55,
  ApprovedQnty: 90,
  InvoicedQnty: 100,
  BillQnty: 105,
  ApprovedUnitPrice: 100,
  ApprovedAmount: 120,
  selection: 45,
};

interface AddIpcItemsModalProps {
  open: boolean;
  onClose: () => void;
  contractId: number | string;
  paymentId: number | string;
  contractType?: string;
  onSuccess: () => void;
}

export const AddIpcItemsModal: React.FC<AddIpcItemsModalProps> = ({
  open,
  onClose,
  contractId,
  paymentId,
  contractType,
  onSuccess,
}) => {
  const { message } = App.useApp();
  const { t, language } = useTranslation();

  const [items, setItems] = useState<PaymentPrepItem[]>([]);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [pageNum, setPageNum] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [workType, setWorkType] = useState<string>("ALL");
  const [workTypeOptions, setWorkTypeOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [loadingWorkTypes, setLoadingWorkTypes] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>("");
  const [keyword, setKeyword] = useState<string>("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return defaultColWidths;
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ADD_IPC_ITEMS_COL_WIDTHS);
      if (saved) return { ...defaultColWidths, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return defaultColWidths;
  });

  const handleResize = useCallback(
    (colKey: string) => (_: any, { size }: { size: { width: number } }) => {
      setColWidths((prev) => {
        const updated = { ...prev, [colKey]: Math.max(size.width, 40) };
        try {
          localStorage.setItem(STORAGE_KEY_ADD_IPC_ITEMS_COL_WIDTHS, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    []
  );

  const isSubContract = String(contractType || "").toLowerCase() === "sub_contract";

  const fetchItems = useCallback(
    async (opts?: { workGroup?: string; keyword?: string; pageNum?: number; pageSize?: number }) => {
      if (!contractId) return;
      const nextWorkGroup = opts?.workGroup ?? workType;
      const nextKeyword = opts?.keyword ?? keyword;
      const nextPageNum = opts?.pageNum ?? pageNum;
      const nextPageSize = opts?.pageSize ?? pageSize;

      setLoading(true);
      try {
        const res = await invoicesApi.getItemsForIpc(contractId, {
          DisplayMode: "available_for_add",
          PaymentId: paymentId,
          WorkGroup: nextWorkGroup,
          Keyword: nextKeyword,
          PageNum: nextPageNum,
          PageSize: nextPageSize,
          Language: language,
        });
        setItems(res.items || []);
        setTotalRows(res.totalRows || 0);
        setPageNum(res.pageNum || nextPageNum);
        setPageSize(res.pageSize || nextPageSize);
        setSelectedRowKeys([]);
      } catch (err: any) {
        console.warn("Lỗi tải danh sách hạng mục từ get-item-for-ipc:", err?.message || err);
        message.error(
          language === "en" ? "Unable to load eligible IPC items." : "Không thể tải danh sách hạng mục đủ điều kiện lập IPC."
        );
      } finally {
        setLoading(false);
      }
    },
    [contractId, workType, keyword, pageNum, pageSize, language, message]
  );

  useEffect(() => {
    if (!open) return;
    setPageNum(1);
    setWorkType("ALL");
    setSearchInput("");
    setKeyword("");
    setSelectedRowKeys([]);
    fetchItems({ workGroup: "ALL", keyword: "", pageNum: 1, pageSize: 50 });
  }, [open, contractId]);

  useEffect(() => {
    if (!open) return;
    let isMounted = true;
    const loadWorkTypes = async () => {
      setLoadingWorkTypes(true);
      try {
        const list = await invoicesApi.getWorkTypes(language);
        if (isMounted) {
          setWorkTypeOptions(
            list
              .filter((it) => it.Alias)
              .map((it) => ({
                value: it.Alias,
                label: it.Description || it.Alias,
              }))
          );
        }
      } finally {
        if (isMounted) setLoadingWorkTypes(false);
      }
    };
    loadWorkTypes();
    return () => {
      isMounted = false;
    };
  }, [open, language]);

  const formatVnd = (num?: number | null) => {
    if (num === undefined || num === null) return "0";
    return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(num);
  };

  const formatNumber = (num?: number | null) => {
    if (num === undefined || num === null) return "0";
    return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 }).format(num);
  };

  const handleQuantityChange = (id: React.Key, val: number | null) => {
    const rawVal = Number(val) || 0;
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const maxAllowed = Number(it.RemainingQnty ?? it.ApprovedQnty ?? 0);
        const nextVal = Math.min(Math.max(0, rawVal), maxAllowed > 0 ? maxAllowed : rawVal);
        const unitPrice = Number(it.ApprovedUnitPrice ?? it.UnitPrice ?? 0);
        const newAmount =
          it.RemainingQnty !== undefined &&
          nextVal === Number(it.RemainingQnty) &&
          it.RemainingAmount !== undefined
            ? Number(it.RemainingAmount)
            : Number((nextVal * unitPrice).toFixed(2));
        return {
          ...it,
          BillQnty: nextVal,
          InvoiceQty: nextVal,
          ApprovedAmount: newAmount,
          Amount: newAmount,
        };
      })
    );
  };

  const isAllSelected = items.length > 0 && selectedRowKeys.length === items.length;
  const isIndeterminate = selectedRowKeys.length > 0 && selectedRowKeys.length < items.length;

  const handleAddSelected = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning(t("invoices.messages.selectAtLeastOne"));
      return;
    }
    const selected = items.filter((it) => selectedRowKeys.includes(it.id));
    const apiSelectedItems = selected.map((it) => {
      const workTypeVal = it.WorkType || it.ApprovedWorkCat || "construction_work";
      const invoicedQnty = Number(it.BillQnty ?? it.RemainingQnty ?? it.ApprovedQnty ?? 0);
      const unitPrice = Number(it.ApprovedUnitPrice ?? it.UnitPrice ?? 0);
      const amount = Number(it.ApprovedAmount ?? it.RemainingAmount ?? Number((invoicedQnty * unitPrice).toFixed(2)));
      const payload: any = {
        WorkType: workTypeVal,
        SubmissionId: Number(it.SubmissionId || it.id || 0),
        Amount: amount,
        Remarks: it.Remarks || "",
      };
      if (String(workTypeVal).toLowerCase() !== "deduction") {
        payload.InvoicedQnty = invoicedQnty;
        payload.UnitPrice = unitPrice;
      }
      if (it.TransactionId !== undefined && it.TransactionId !== null) {
        payload.TransactionId = Number(it.TransactionId) || it.TransactionId;
      }
      if (it.MaterialId !== undefined && it.MaterialId !== null) {
        payload.MaterialId = Number(it.MaterialId) || it.MaterialId;
      }
      return payload;
    });

    setSubmitting(true);
    try {
      const res: any = await invoicesApi.addIpcItems({
        PaymentId: paymentId,
        SelectedItems: apiSelectedItems,
        Language: language,
      });
      if (res?.Success === "false" || res?.success === false) {
        message.error(
          res?.Message ||
            res?.message ||
            (language === "en" ? "Failed to add items to IPC." : "Thêm dữ liệu vào IPC thất bại.")
        );
        return;
      }
      message.success(
        res?.Message ||
          (language === "en" ? "Added items to IPC successfully." : "Thêm dữ liệu vào IPC thành công.")
      );
      onClose();
      onSuccess();
    } catch (err: any) {
      console.warn("Lỗi thêm dữ liệu vào IPC:", err?.message || err);
      message.error(
        err?.message ||
          (language === "en" ? "Failed to add items to IPC." : "Thêm dữ liệu vào IPC thất bại.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const allColumns: ColumnsType<PaymentPrepItem> = [
    {
      title: language === "vi" ? "Phân loại CV" : "WorkType",
      dataIndex: "ApprovedWorkCat",
      key: "ApprovedWorkCat",
      width: 125,
      align: "left",
      render: (val: string, r: any) => {
        const isDeduction = Number(r.Multiplier) < 0 || String(r.CostType || "").toLowerCase() === "deduction";
        return (
          <span style={{ color: isDeduction ? "#dc2626" : "#123443" }}>
            {val || r.WorkType || "---"}
          </span>
        );
      },
    },
    {
      title: language === "vi" ? "Đơn hàng" : "OrderCode",
      dataIndex: "OrderCode",
      key: "OrderCode",
      width: 145,
      align: "left",
      render: (val: string) => <span style={{ fontFamily: "monospace" }}>{val || "---"}</span>,
    },
    {
      title: language === "vi" ? "Số phiếu" : "DocNo",
      dataIndex: "DocNo",
      key: "DocNo",
      width: 145,
      align: "left",
      render: (val: string) => <span style={{ fontFamily: "monospace" }}>{val || "---"}</span>,
    },
    {
      title: language === "vi" ? "Ngày" : "Date",
      dataIndex: "SubmissionDate",
      key: "SubmissionDate",
      width: 95,
      align: "center",
      render: (val: string) => (
        <span>{val && val !== "---" ? (dayjs(val).isValid() ? dayjs(val).format("YYYY-MM-DD") : String(val).split("T")[0]) : "---"}</span>
      ),
    },
    {
      title: language === "vi" ? "Hạng mục" : "OrgName",
      dataIndex: "WorkName",
      key: "WorkName",
      width: 200,
      align: "left",
      render: (val: string, r: any) => {
        const name = val || (r.OrgName && r.OrgName !== "---" ? r.OrgName : "---");
        const wbs = r.Code || (r.OrgCode && r.OrgCode !== "---" ? r.OrgCode : "");
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1.25 }}>
            <span title={name}>{name}</span>
            {wbs && (
              <span style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11.5 }}>{wbs}</span>
            )}
          </div>
        );
      },
    },
    {
      title: "SubmissionName",
      dataIndex: "SubmissionName",
      key: "SubmissionName",
      width: 230,
      align: "left",
      render: (val: string, r: any) => (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1.25 }}>
          <span>{val || (r.MaterialName && r.MaterialName !== "---" ? r.MaterialName : "---")}</span>
          {r.ItemCode && (
            <span style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11.5 }}>{r.ItemCode}</span>
          )}
        </div>
      ),
    },
    {
      title: language === "vi" ? "Đvt" : "Unit",
      dataIndex: "Unit",
      key: "Unit",
      width: 55,
      align: "center",
      render: (val: string) => <span>{val || "---"}</span>,
    },
    {
      title: language === "vi" ? "SL duyệt" : "ApprovedQnty",
      dataIndex: "ApprovedQnty",
      key: "ApprovedQnty",
      width: 90,
      align: "right",
      render: (val: number) => <span>{formatNumber(val ?? 0)}</span>,
    },
    {
      title: t("invoices.table.approvedQty"),
      dataIndex: "InvoicedQnty",
      key: "InvoicedQnty",
      width: 100,
      align: "right",
      render: (val: number) => <span>{formatNumber(val ?? 0)}</span>,
    },
    {
      title: language === "vi" ? "SL lên bill" : "BillQnty",
      dataIndex: "BillQnty",
      key: "BillQnty",
      width: 105,
      align: "center",
      render: (val: number, record: PaymentPrepItem) => {
        const maxAllowed = Number(record.RemainingQnty ?? record.ApprovedQnty ?? 0);
        const currentQty = val !== undefined ? val : (record.RemainingQnty ?? record.ApprovedQnty ?? 0);
        return (
          <InputNumber
            size="small"
            min={0}
            max={maxAllowed > 0 ? maxAllowed : undefined}
            value={currentQty}
            onChange={(newVal) => handleQuantityChange(record.id, newVal)}
            style={{ width: "100%", backgroundColor: "#f0fdfa", borderColor: "#99f6e4", textAlign: "right" }}
          />
        );
      },
    },
    {
      title: language === "vi" ? "ĐG bill" : "UnitPrice",
      dataIndex: "ApprovedUnitPrice",
      key: "ApprovedUnitPrice",
      width: 100,
      align: "right",
      render: (val: number, r: any) => <span>{formatVnd(val !== undefined ? val : (r.UnitPrice ?? 0))}</span>,
    },
    {
      title: language === "vi" ? "Thành tiền" : "RemainingAmount",
      dataIndex: "ApprovedAmount",
      key: "ApprovedAmount",
      width: 120,
      align: "right",
      render: (val: number, r: any) => {
        const price = Number(r.ApprovedUnitPrice ?? r.UnitPrice ?? 0);
        const qty = Number(r.BillQnty ?? r.RemainingQnty ?? r.ApprovedQnty ?? 0);
        const amt = val !== undefined ? val : Number((qty * price).toFixed(2));
        const isDeduction = Number(r.Multiplier) < 0 || String(r.CostType || "").toLowerCase() === "deduction";
        return (
          <span style={{ color: isDeduction ? "#dc2626" : "#008f89", fontWeight: 400 }}>
            {isDeduction && amt > 0 ? `-${formatVnd(amt)}` : formatVnd(amt)}
          </span>
        );
      },
    },
    {
      title: (
        <Checkbox
          checked={isAllSelected}
          indeterminate={isIndeterminate}
          onChange={(e) => setSelectedRowKeys(e.target.checked ? items.map((it) => it.id) : [])}
        />
      ),
      key: "selection",
      width: 45,
      align: "center",
      render: (_: any, record: PaymentPrepItem) => (
        <Checkbox
          checked={selectedRowKeys.includes(record.id)}
          onChange={(e) =>
            setSelectedRowKeys((prev) =>
              e.target.checked ? [...prev, record.id] : prev.filter((k) => k !== record.id)
            )
          }
        />
      ),
    },
  ];

  const filteredColumns = isSubContract
    ? allColumns.filter((c: any) =>
        new Set([
          "ApprovedWorkCat",
          "SubmissionDate",
          "WorkName",
          "SubmissionName",
          "Unit",
          "ApprovedQnty",
          "ApprovedUnitPrice",
          "ApprovedAmount",
          "selection",
        ]).has(String(c.key || c.dataIndex))
      )
    : allColumns;

  const columns = filteredColumns.map((col: any) => {
    const colKey = String(col.key || col.dataIndex);
    const currentWidth = colWidths[colKey] || col.width || 100;
    return {
      ...col,
      width: currentWidth,
      onHeaderCell: (column: any) => ({
        width: column.width,
        onResize: handleResize(colKey),
      }),
    };
  });

  const totalScrollX = columns.reduce((sum, c: any) => sum + (Number(c.width) || 100), 0);

  return (
    <Modal
      title={
        <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
          {language === "en" ? "Add Eligible IPC Items" : "Thêm dữ liệu vào IPC"}
        </span>
      }
      open={open}
      onCancel={onClose}
      centered
      width={1260}
      style={{ maxWidth: "calc(100vw - 80px)" }}
      styles={{ wrapper: { paddingLeft: 60, boxSizing: "border-box" } }}
      footer={[
        <Button
          key="close"
          icon={<IconX size={14} />}
          onClick={onClose}
          style={{ borderRadius: 6, height: 32 }}
        >
          {language === "en" ? "Close" : "Đóng"}
        </Button>,
        <Button
          key="add"
          type="primary"
          icon={<IconPlus size={14} />}
          loading={submitting}
          disabled={selectedRowKeys.length === 0}
          onClick={handleAddSelected}
          style={{
            backgroundColor: "#008f89",
            borderColor: "#008f89",
            borderRadius: 6,
            height: 32,
            fontWeight: 600,
          }}
        >
          {language === "en"
            ? `Add Selected (${selectedRowKeys.length})`
            : `Thêm vào IPC (${selectedRowKeys.length})`}
        </Button>,
      ]}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Space wrap size={8}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>{t("invoices.filter.workType")}</span>
            <Select
              size="small"
              value={workType}
              loading={loadingWorkTypes}
              popupMatchSelectWidth={false}
              style={{ minWidth: 160, maxWidth: 240 }}
              onChange={(val) => {
                setWorkType(val);
                setPageNum(1);
                fetchItems({ workGroup: val, pageNum: 1 });
              }}
              options={[
                { value: "ALL", label: t("invoices.filter.allWorkTypes") },
                ...workTypeOptions,
              ]}
            />
          </div>

          <Input.Search
            size="small"
            allowClear
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) {
                setKeyword("");
                setPageNum(1);
                fetchItems({ keyword: "", pageNum: 1 });
              }
            }}
            onSearch={(val) => {
              const trimmed = val.trim();
              setKeyword(trimmed);
              setPageNum(1);
              fetchItems({ keyword: trimmed, pageNum: 1 });
            }}
            placeholder={language === "en" ? "Search WBS, item, doc..." : "Tìm WBS, hạng mục, số phiếu..."}
            style={{ width: 240 }}
          />
        </Space>

        <Table<PaymentPrepItem>
          className="erp-detail-table"
          bordered
          components={{ header: { cell: ResizableTitle } }}
          columns={columns}
          dataSource={items}
          rowKey="id"
          size="small"
          loading={loading}
          pagination={false}
          scroll={{ x: totalScrollX, y: 400 }}
        />

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Pagination
            size="small"
            current={pageNum}
            pageSize={pageSize}
            total={totalRows}
            showSizeChanger
            pageSizeOptions={["20", "50", "100", "200"]}
            showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
            onChange={(nextPage, nextSize) => {
              setPageNum(nextPage);
              setPageSize(nextSize);
              fetchItems({ pageNum: nextPage, pageSize: nextSize });
            }}
          />
        </div>
      </div>
    </Modal>
  );
};

export default AddIpcItemsModal;
