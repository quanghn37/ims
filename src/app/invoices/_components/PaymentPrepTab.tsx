"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  App,
  Table,
  Select,
  Button,
  Space,
  InputNumber,
  Checkbox,
  Row,
  Col,
  Modal,
  Form,
  Input,
  DatePicker,
  Pagination,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { IconChartBar, IconPlus, IconMinus, IconCash, IconSearch } from "@tabler/icons-react";
import { useTranslation } from "@/locales/LanguageContext";
import { invoicesApi } from "../api";
import { PaymentPrepItem, IpcRecord } from "../types";
import ContractLovModal from "./ContractLovModal";
import ResizableTitle from "@/components/table/ResizableTitle";
import {
  usePaymentTerms,
  formatPaymentTermLabel,
  normalizePaymentTermSearch,
} from "@/hooks/usePaymentTerms";

const STORAGE_KEY_PREP_COL_WIDTHS = "PAYMENT_PREP_COL_WIDTHS";

const defaultColWidths: Record<string, number> = {
  ApprovedWorkCat: 130,
  OrderCode: 155,
  DocNo: 155,
  SubmissionDate: 100,
  WorkName: 210,
  SubmissionName: 250,
  Unit: 60,
  ApprovedQnty: 95,
  InvoicedQnty: 105,
  BillQnty: 110,
  ApprovedUnitPrice: 110,
  ApprovedAmount: 130,
  selection: 45,
};

interface PaymentPrepTabProps {
  items: PaymentPrepItem[];
  totalRows?: number;
  loading: boolean;
  contracts: Array<{
    ContractId: number | string;
    ContractCode: string;
    VenName?: string;
    Venname?: string;
    MainCode?: string;
    OwnerContractCode?: string;
    CurrentAssignee?: string;
    PayTerms?: string;
    [key: string]: any;
  }>;
  onCreateDraftIpc: (reference: {
    paymentId?: number | string;
    ipcCode?: string;
    contractId?: number | string;
  }) => Promise<IpcRecord | null>;
}

export const PaymentPrepTab: React.FC<PaymentPrepTabProps> = ({
  items: initialItems,
  totalRows: initialTotalRows = 0,
  loading,
  contracts,
  onCreateDraftIpc,
}) => {
  const { message } = App.useApp();
  const { t, language } = useTranslation();
  const [form] = Form.useForm();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isContractLovOpen, setIsContractLovOpen] = useState(false);
  const [submittingIpc, setSubmittingIpc] = useState(false);
  const {
    paymentTerms,
    loading: loadingPaymentTerms,
    findTerm: findPaymentTerm,
  } = usePaymentTerms(isCreateModalOpen);

  const [selectedContract, setSelectedContract] = useState<string>("");
  const [items, setItems] = useState<PaymentPrepItem[]>(initialItems);
  const [totalRows, setTotalRows] = useState<number>(initialTotalRows || initialItems.length);
  const [pageNum, setPageNum] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [fetchingSubmissions, setFetchingSubmissions] = useState<boolean>(false);
  const [workType, setWorkType] = useState<string>("ALL");
  const [workTypeOptions, setWorkTypeOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [loadingWorkTypes, setLoadingWorkTypes] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>("");
  const [keyword, setKeyword] = useState<string>("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Tải danh sách Loại CV từ API api/get-work-type
  useEffect(() => {
    let isMounted = true;
    const loadWorkTypes = async () => {
      setLoadingWorkTypes(true);
      try {
        const list = await invoicesApi.getWorkTypes(language);
        if (isMounted) {
          setWorkTypeOptions(
            list
              .filter((item) => item.Alias)
              .map((item) => ({
                value: item.Alias,
                label: item.Description || item.Alias,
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
  }, [language]);

  // Tải danh sách hạng mục từ API get-item-for-ipc
  const fetchItemsForContract = useCallback(
    async (
      contractId: string,
      opts?: {
        workGroup?: string;
        keyword?: string;
        pageNum?: number;
        pageSize?: number;
      }
    ) => {
      if (!contractId) {
        setItems([]);
        setTotalRows(0);
        setSelectedRowKeys([]);
        return;
      }
      const nextWorkGroup = opts?.workGroup ?? workType;
      const nextKeyword = opts?.keyword ?? keyword;
      const nextPageNum = opts?.pageNum ?? pageNum;
      const nextPageSize = opts?.pageSize ?? pageSize;

      setFetchingSubmissions(true);
      try {
        const res = await invoicesApi.getItemsForIpc(contractId, {
          DisplayMode: "available_for_create",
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
        console.warn("Lỗi khi tải danh sách hạng mục lập IPC:", err?.message || err);
        message.error("Không thể tải danh sách hạng mục cho hợp đồng đã chọn");
      } finally {
        setFetchingSubmissions(false);
      }
    },
    [workType, keyword, pageNum, pageSize, language, message]
  );

  const handleContractChange = (val: string) => {
    setSelectedContract(val);
    setPageNum(1);
    fetchItemsForContract(val, { pageNum: 1 });
  };

  const handleWorkTypeChange = (val: string) => {
    setWorkType(val);
    setPageNum(1);
    if (selectedContract) {
      fetchItemsForContract(selectedContract, { workGroup: val, pageNum: 1 });
    }
  };

  const handleSearchKeyword = (val: string) => {
    const trimmed = val.trim();
    setKeyword(trimmed);
    setPageNum(1);
    if (selectedContract) {
      fetchItemsForContract(selectedContract, { keyword: trimmed, pageNum: 1 });
    }
  };

  const handlePageChange = (nextPage: number, nextSize: number) => {
    setPageNum(nextPage);
    setPageSize(nextSize);
    if (selectedContract) {
      fetchItemsForContract(selectedContract, { pageNum: nextPage, pageSize: nextSize });
    }
  };

  // Update internal items whenever initialItems changes
  useEffect(() => {
    setItems(initialItems || []);
    setTotalRows(initialTotalRows || initialItems?.length || 0);
    setPageNum(1);
    setSelectedRowKeys([]);
  }, [initialItems, initialTotalRows]);

  const formatVnd = (num?: number | null) => {
    if (num === undefined || num === null) return "0";
    return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(num);
  };

  const formatNumber = (num?: number | null) => {
    if (num === undefined || num === null) return "0";
    return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 }).format(num);
  };

  // Quản lý độ rộng cột ResizableTitle & lưu localStorage
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return defaultColWidths;
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PREP_COL_WIDTHS);
      if (saved) return { ...defaultColWidths, ...JSON.parse(saved) };
    } catch (e) {
      console.warn("Lỗi đọc cấu hình kích thước cột lập thanh toán:", (e as { message?: unknown })?.message || e);
    }
    return defaultColWidths;
  });

  const handleResize = useCallback(
    (colKey: string) => (_: any, { size }: { size: { width: number } }) => {
      setColWidths((prev) => {
        const updated = { ...prev, [colKey]: Math.max(size.width, 40) };
        try {
          localStorage.setItem(STORAGE_KEY_PREP_COL_WIDTHS, JSON.stringify(updated));
        } catch {
          // Best-effort: Lưu độ rộng cột vào localStorage
        }
        return updated;
      });
    },
    []
  );

  // Handle live edit of "SL lên bill" (BillQnty <= RemainingQnty)
  const handleQuantityChange = (id: React.Key, val: number | null) => {
    const rawVal = Number(val) || 0;
    setItems((prev) =>
      prev.map((it) => {
        if (it.id === id) {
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
            ApprovedUnitPrice: it.ApprovedUnitPrice ?? unitPrice,
            ApprovedAmount: newAmount,
            Amount: newAmount,
          };
        }
        return it;
      })
    );
  };

  // Filter items by selected contract
  const contractFilteredItems = useMemo(() => {
    return items.filter((it) => {
      if (selectedContract) {
        if (
          String(it.ContractId) !== selectedContract &&
          it.ContractCode !== selectedContract
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, selectedContract]);

  // Financial KPIs dynamically computed from selected rows using CostType / WorkType / Multiplier
  const financialSummary = useMemo(() => {
    const selectedItems = contractFilteredItems.filter((it) =>
      selectedRowKeys.includes(it.id)
    );
    let performed = 0;
    let added = 0;
    let deducted = 0;

    selectedItems.forEach((it) => {
      const price = Number(it.ApprovedUnitPrice ?? it.UnitPrice ?? 0);
      const qty = Number(it.BillQnty ?? it.RemainingQnty ?? it.ApprovedQnty ?? 0);
      const amt = Number(it.ApprovedAmount ?? it.RemainingAmount ?? it.Amount ?? Number((qty * price).toFixed(2)));
      const workTypeLower = String(it.WorkType || "").toLowerCase();
      const costTypeLower = String(it.CostType || "").toLowerCase();
      const isDeduction = Number(it.Multiplier) < 0 || costTypeLower === "deduction";
      const isAddition = !isDeduction && (workTypeLower === "deduction" || workTypeLower === "addition");

      if (isDeduction) {
        deducted += Math.abs(amt);
      } else if (isAddition) {
        added += amt;
      } else {
        performed += amt;
      }
    });

    const payable = Math.max(0, performed + added - deducted);

    return {
      performed,
      added,
      deducted,
      payable,
      count: selectedItems.length,
    };
  }, [contractFilteredItems, selectedRowKeys]);

  // Checkbox handlers
  const isAllSelected =
    contractFilteredItems.length > 0 &&
    selectedRowKeys.length === contractFilteredItems.length;
  const isIndeterminate =
    selectedRowKeys.length > 0 &&
    selectedRowKeys.length < contractFilteredItems.length;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRowKeys(contractFilteredItems.map((it) => it.id));
    } else {
      setSelectedRowKeys([]);
    }
  };

  const handleRowCheck = (id: React.Key, checked: boolean) => {
    if (checked) {
      setSelectedRowKeys((prev) => [...prev, id]);
    } else {
      setSelectedRowKeys((prev) => prev.filter((k) => k !== id));
    }
  };

  const currentContract = useMemo(() => {
    return contracts.find(
      (c) =>
        String(c.ContractId) === String(selectedContract) ||
        String(c.ContractCode) === String(selectedContract)
    );
  }, [contracts, selectedContract]);

  const isSubContract =
    String(currentContract?.ContractType || currentContract?.Type || "").toLowerCase() === "sub_contract";

  const handleOpenCreateModal = () => {
    const selectedItems = contractFilteredItems.filter((it) =>
      selectedRowKeys.includes(it.id)
    );
    if (selectedItems.length === 0) {
      message.warning(t("invoices.messages.selectAtLeastOne"));
      return;
    }
    // Gán trực tiếp dữ liệu từ get-contract-list (currentContract) vào form
    const matchedTerm = currentContract?.PayTerms ? findPaymentTerm(currentContract.PayTerms) : undefined;
    form.setFieldsValue({
      ContractCode: currentContract?.ContractCode || "",
      VendorName: currentContract?.Venname || currentContract?.VenName || "",
      OwnerContractCode: currentContract?.MainCode || currentContract?.OwnerContractCode || "",
      DocDate: dayjs(),
      PaymentDate: dayjs(),
      PaymentTerms: matchedTerm ? (matchedTerm.PteCode || String(matchedTerm.id)) : (currentContract?.PayTerms || undefined),
      IsEContract: false,
      Description: `Thanh toán vật tư theo ${selectedItems.length} phiếu nhập đã chọn`,
      CurrentAssignee: currentContract?.CurrentAssignee || "",
    });
    setIsCreateModalOpen(true);
  };

  useEffect(() => {
    if (isCreateModalOpen) {
      const matchedTerm = currentContract?.PayTerms ? findPaymentTerm(currentContract.PayTerms) : undefined;
      form.setFieldsValue({
        ContractCode: currentContract?.ContractCode || "",
        VendorName: currentContract?.Venname || currentContract?.VenName || "",
        OwnerContractCode: currentContract?.MainCode || currentContract?.OwnerContractCode || "",
        DocDate: form.getFieldValue("DocDate") || dayjs(),
        PaymentDate: form.getFieldValue("PaymentDate") || dayjs(),
        PaymentTerms:
          form.getFieldValue("PaymentTerms") ||
          (matchedTerm ? (matchedTerm.PteCode || String(matchedTerm.id)) : (currentContract?.PayTerms || undefined)),
        IsEContract: form.getFieldValue("IsEContract") !== undefined ? form.getFieldValue("IsEContract") : false,
        Description: form.getFieldValue("Description") || `Thanh toán vật tư theo ${financialSummary.count} phiếu nhập đã chọn`,
        CurrentAssignee: currentContract?.CurrentAssignee || "",
      });
    }
  }, [isCreateModalOpen, currentContract, financialSummary.count, form, findPaymentTerm]);

  const handleModalSubmit = async (values: any) => {
    const selectedItems = contractFilteredItems.filter((it) =>
      selectedRowKeys.includes(it.id)
    );

    const paymentDateStr = values.PaymentDate ? values.PaymentDate.format("YYYY-MM-DD") : dayjs().add(15, "day").format("YYYY-MM-DD");
    const contractId = Number(currentContract?.ContractId || selectedContract || 0);
    if (!contractId) {
      message.warning("Vui lòng chọn hợp đồng trước khi tạo đề nghị thanh toán!");
      return;
    }
    const poName = values.Description || `Thanh toán ${selectedItems.length} phiếu nhập đã chọn`;
    const remarks = values.Description || "";

    // Chuẩn bị danh sách SelectedItems theo đúng API create-ipc-direct
    const apiSelectedItems = selectedItems.map((it) => {
      const workTypeVal = it.WorkType || it.ApprovedWorkCat || "Inventory_receipt";
      const invoicedQnty = Number(it.BillQnty !== undefined ? it.BillQnty : (it.RemainingQnty ?? it.ApprovedQnty ?? it.InvoiceQty ?? 0));
      const unitPrice = Number(it.ApprovedUnitPrice ?? it.SubmittedUnitPrice ?? it.UnitPrice ?? 0);
      const amount = Number(it.ApprovedAmount !== undefined ? it.ApprovedAmount : Number((invoicedQnty * unitPrice).toFixed(2)));
      const itemPayload: {
        WorkType: string;
        SubmissionId: number | string;
        TransactionId?: number | string | null;
        MaterialId?: number | string | null;
        InvoicedQnty?: number;
        UnitPrice?: number;
        Amount: number;
        Remarks?: string;
      } = {
        WorkType: workTypeVal,
        SubmissionId: Number(it.SubmissionId || it.id || 0),
        Amount: amount,
        Remarks: it.Remarks || "",
      };

      if (String(workTypeVal).toLowerCase() !== "deduction") {
        itemPayload.InvoicedQnty = invoicedQnty;
        itemPayload.UnitPrice = unitPrice;
      }
      if (it.TransactionId !== undefined && it.TransactionId !== null) {
        itemPayload.TransactionId = Number(it.TransactionId) || it.TransactionId;
      }
      if (it.MaterialId !== undefined && it.MaterialId !== null) {
        itemPayload.MaterialId = Number(it.MaterialId) || it.MaterialId;
      }
      return itemPayload;
    });

    setSubmittingIpc(true);
    let createdIpcCode = "";
    let createdPaymentId: number | string | undefined = undefined;
    try {
      const res: any = await invoicesApi.createIpc({
        ContractId: contractId,
        POName: poName,
        PaymentDate: paymentDateStr,
        Remarks: remarks,
        PerformedAmount: financialSummary.performed,
        AddedAmount: financialSummary.added,
        DeductedAmount: financialSummary.deducted,
        AdvPaymentDeduction: 0,
        RetentionAmount: 0,
        OtherDeduct: 0,
        TotalAmount: financialSummary.payable,
        IsVContract: values.IsEContract ? 1 : 0,
        Language: language,
        SelectedItems: apiSelectedItems,
      });
      if (res) {
        const responseData = Array.isArray(res)
          ? res[0]
          : Array.isArray(res?.Data)
            ? res.Data[0]
            : Array.isArray(res?.data)
              ? res.data[0]
              : res?.Data || res?.data || res;
        const rawIpcCode =
          responseData?.POCode ??
          responseData?.IpcCode ??
          responseData?.IPCId ??
          responseData?.IpcId;
        if (rawIpcCode !== undefined && rawIpcCode !== null) {
          createdIpcCode = String(rawIpcCode).trim();
        }
        const rawPaymentId =
          responseData?.PaymentId ??
          responseData?.PaymentID ??
          res?.PaymentId ??
          res?.PaymentID;
        if (rawPaymentId !== undefined && rawPaymentId !== null && String(rawPaymentId).trim() !== "") {
          createdPaymentId = !isNaN(Number(rawPaymentId)) ? Number(rawPaymentId) : rawPaymentId;
        }
      }
    } catch (err: any) {
      console.warn("Lỗi gọi API create-ipc:", err?.message || err);
      message.error(err?.message || "Tạo đề nghị thanh toán thất bại.");
      setSubmittingIpc(false);
      return;
    } finally {
      setSubmittingIpc(false);
    }

    setIsCreateModalOpen(false);
    const createdIpc = await onCreateDraftIpc({
      paymentId: createdPaymentId,
      ipcCode: createdIpcCode || undefined,
      contractId,
    });
    const actualIpcCode = createdIpc?.IpcId || createdIpcCode;
    if (actualIpcCode) {
      message.success(
        t("invoices.messages.createSuccess").replace("{code}", actualIpcCode)
      );
    } else {
      message.success(t("invoices.messages.createSuccessNoCode"));
    }
  };

  const baseColumns: ColumnsType<PaymentPrepItem> = [
    {
      title: language === "vi" ? "Phân loại CV" : "WorkType",
      dataIndex: "ApprovedWorkCat",
      key: "ApprovedWorkCat",
      width: defaultColWidths.ApprovedWorkCat,
      align: "left",
      render: (val: string, r: any) => {
        const isDeduction = Number(r.Multiplier) < 0 || String(r.CostType || "").toLowerCase() === "deduction";
        return (
          <span style={{ color: isDeduction ? "#dc2626" : "#123443", fontWeight: 400 }}>
            {val || r.WorkType || "---"}
          </span>
        );
      },
    },
    {
      title: language === "vi" ? "Đơn hàng" : "OrderCode",
      dataIndex: "OrderCode",
      key: "OrderCode",
      width: defaultColWidths.OrderCode,
      align: "left",
      render: (val: string) => (
        <span style={{ color: "#123443", fontFamily: "monospace", fontWeight: 400 }}>
          {val || "---"}
        </span>
      ),
    },
    {
      title: language === "vi" ? "Số phiếu" : "DocNo",
      dataIndex: "DocNo",
      key: "DocNo",
      width: defaultColWidths.DocNo,
      align: "left",
      render: (val: string) => (
        <span style={{ color: "#123443", fontFamily: "monospace", fontWeight: 400 }}>
          {val || "---"}
        </span>
      ),
    },
    {
      title: language === "vi" ? "Ngày" : "Date",
      dataIndex: "SubmissionDate",
      key: "SubmissionDate",
      width: defaultColWidths.SubmissionDate,
      align: "center",
      render: (val: string, r: any) => {
        const d = val || r.ReceiptDate;
        return (
          <span style={{ color: "#123443", fontWeight: 400 }}>
            {d && d !== "---" ? (dayjs(d).isValid() ? dayjs(d).format("YYYY-MM-DD") : String(d).split("T")[0]) : "---"}
          </span>
        );
      },
    },
    {
      title: language === "vi" ? "Hạng mục" : "OrgName",
      dataIndex: "WorkName",
      key: "WorkName",
      width: defaultColWidths.WorkName,
      align: "left",
      render: (val: string, r: any) => {
        const name = val || (r.OrgName && r.OrgName !== "---" ? r.OrgName : "---");
        const wbs = r.Code || (r.OrgCode && r.OrgCode !== "---" ? r.OrgCode : "");
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1.25 }}>
            <span style={{ color: "#123443", fontWeight: 400 }} title={name}>
              {name}
            </span>
            {wbs && (
              <span
                style={{
                  color: "#64748b",
                  fontFamily: "monospace",
                  fontSize: 11.5,
                  fontWeight: 400,
                }}
                title={wbs}
              >
                {wbs}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: "SubmissionName",
      dataIndex: "SubmissionName",
      key: "SubmissionName",
      width: defaultColWidths.SubmissionName,
      align: "left",
      render: (val: string, r: any) => {
        const name = val || (r.MaterialName && r.MaterialName !== "---" ? r.MaterialName : "---");
        const code = r.ItemCode || (r.MaterialCode && r.MaterialCode !== "---" ? r.MaterialCode : "");
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1.25 }}>
            <span style={{ color: "#123443", fontWeight: 400 }} title={name}>
              {name}
            </span>
            {code && (
              <span
                style={{
                  color: "#64748b",
                  fontFamily: "monospace",
                  fontSize: 11.5,
                  fontWeight: 400,
                }}
                title={code}
              >
                {code}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: language === "vi" ? "Đvt" : "Unit",
      dataIndex: "Unit",
      key: "Unit",
      width: defaultColWidths.Unit,
      align: "center",
      render: (val: string) => <span style={{ color: "#123443", fontWeight: 400 }}>{val || "---"}</span>,
    },
    {
      title: language === "vi" ? "SL duyệt" : "ApprovedQnty",
      dataIndex: "ApprovedQnty",
      key: "ApprovedQnty",
      width: defaultColWidths.ApprovedQnty,
      align: "right",
      render: (val: number) => (
        <span style={{ color: "#123443", fontWeight: 400 }}>
          {formatNumber(val ?? 0)}
        </span>
      ),
    },
    {
      title: t("invoices.table.approvedQty"),
      dataIndex: "InvoicedQnty",
      key: "InvoicedQnty",
      width: defaultColWidths.InvoicedQnty,
      align: "right",
      render: (val: number) => (
        <span style={{ color: "#123443", fontWeight: 400 }}>
          {formatNumber(val ?? 0)}
        </span>
      ),
    },
    {
      title: language === "vi" ? "SL lên bill" : "BillQnty",
      dataIndex: "BillQnty",
      key: "BillQnty",
      width: defaultColWidths.BillQnty,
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
            style={{
              width: "100%",
              backgroundColor: "#f0fdfa",
              borderColor: "#99f6e4",
              fontWeight: 500,
              color: "#123443",
              textAlign: "right",
            }}
          />
        );
      },
    },
    {
      title: language === "vi" ? "ĐG bill" : "UnitPrice",
      dataIndex: "ApprovedUnitPrice",
      key: "ApprovedUnitPrice",
      width: defaultColWidths.ApprovedUnitPrice,
      align: "right",
      render: (val: number, r: any) => {
        const price = val !== undefined ? val : (r.UnitPrice ?? 0);
        return <span style={{ color: "#123443", fontWeight: 400 }}>{formatVnd(price)}</span>;
      },
    },
    {
      title: language === "vi" ? "Thành tiền" : "RemainingAmount",
      dataIndex: "ApprovedAmount",
      key: "ApprovedAmount",
      width: defaultColWidths.ApprovedAmount,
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
    // Checkbox column at the very right
    {
      title: (
        <Checkbox
          checked={isAllSelected}
          indeterminate={isIndeterminate}
          onChange={(e) => handleSelectAll(e.target.checked)}
        />
      ),
      key: "selection",
      width: defaultColWidths.selection,
      align: "center",
      render: (_: any, record: PaymentPrepItem) => (
        <Checkbox
          checked={selectedRowKeys.includes(record.id)}
          onChange={(e) => handleRowCheck(record.id, e.target.checked)}
        />
      ),
    },
  ];

  // Ẩn/hiện cột linh hoạt theo ContractType (sub_contract chỉ hiện 9 cột nội dung + checkbox)
  const visibleColumns = useMemo(() => {
    if (!isSubContract) return baseColumns;
    const subContractKeys = new Set([
      "ApprovedWorkCat",
      "SubmissionDate",
      "WorkName",
      "SubmissionName",
      "Unit",
      "ApprovedQnty",
      "ApprovedUnitPrice",
      "ApprovedAmount",
      "selection",
    ]);
    return baseColumns.filter((col: any) =>
      subContractKeys.has(String(col.key || col.dataIndex))
    );
  }, [baseColumns, isSubContract]);

  // Hợp nhất độ rộng cột đã lưu & gắn sự kiện kéo resize
  const mergedColumns = visibleColumns.map((col: any) => {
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

  const totalScrollX = mergedColumns.reduce(
    (sum, col: any) => sum + (Number(col.width) || 100),
    0
  );

  const totalApprovedQnty = useMemo(
    () => contractFilteredItems.reduce((sum, it) => sum + Number(it.ApprovedQnty ?? 0), 0),
    [contractFilteredItems]
  );
  const totalInvoicedQnty = useMemo(
    () => contractFilteredItems.reduce((sum, it) => sum + Number(it.InvoicedQnty ?? 0), 0),
    [contractFilteredItems]
  );
  const totalBillQnty = useMemo(
    () => contractFilteredItems.reduce((sum, it) => sum + Number(it.BillQnty ?? it.RemainingQnty ?? 0), 0),
    [contractFilteredItems]
  );
  const totalApprovedAmount = useMemo(
    () =>
      contractFilteredItems.reduce((sum, it) => {
        const price = Number(it.ApprovedUnitPrice ?? it.UnitPrice ?? 0);
        const qty = Number(it.BillQnty ?? it.RemainingQnty ?? 0);
        const amt = Number(it.ApprovedAmount ?? it.RemainingAmount ?? Number((qty * price).toFixed(2)));
        const mult = Number(it.Multiplier) < 0 || String(it.CostType || "").toLowerCase() === "deduction" ? -1 : 1;
        return sum + amt * mult;
      }, 0),
    [contractFilteredItems]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 10 }}>
      {/* Filter Bar (Đồng bộ chuẩn LOV và Button size như Tab 1) */}
      <div
        style={{
          background: "#fafcfb",
          border: "1px solid #dce5e6",
          borderRadius: 8,
          padding: "8px 12px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Space wrap size={8}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {t("invoices.filter.contractReq")}
            </span>
            <div
              onClick={() => setIsContractLovOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                height: 24,
                padding: "0 8px",
                border: "1px solid #d9d9d9",
                borderRadius: 4,
                backgroundColor: "#ffffff",
                cursor: "pointer",
                width: 330,
                fontSize: 12,
                boxShadow: "0 1px 2px rgba(0,0,0,0.02)",
              }}
              title={
                currentContract
                  ? `${currentContract.ContractCode}${currentContract.Venname || currentContract.VenName ? ` - ${currentContract.Venname || currentContract.VenName}` : ""}`
                  : (language === "en" ? "Select Contract..." : "Chọn hợp đồng...")
              }
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: currentContract ? "#1e293b" : "#94a3b8",
                  maxWidth: 290,
                }}
              >
                {currentContract
                  ? `${currentContract.ContractCode}${currentContract.Venname || currentContract.VenName ? ` - ${currentContract.Venname || currentContract.VenName}` : ""}`
                  : (language === "en" ? "Select Contract..." : "Chọn hợp đồng...")}
              </span>
              <IconSearch size={14} style={{ color: "#008f89", flexShrink: 0 }} />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {t("invoices.filter.workType")}
            </span>
            <Select
              size="small"
              value={workType}
              onChange={handleWorkTypeChange}
              loading={loadingWorkTypes}
              popupMatchSelectWidth={false}
              style={{ minWidth: 160, maxWidth: 240 }}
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
              if (!e.target.value) handleSearchKeyword("");
            }}
            onSearch={handleSearchKeyword}
            placeholder={language === "en" ? "Search WBS, item, doc..." : "Tìm WBS, hạng mục, số phiếu..."}
            style={{ width: 220 }}
          />
        </Space>

        <Space size={8}>
          <Button
            size="small"
            type="primary"
            icon={<IconPlus size={14} />}
            onClick={handleOpenCreateModal}
            disabled={selectedRowKeys.length === 0}
            style={{
              backgroundColor: "#008f89",
              borderColor: "#008f89",
            }}
          >
            {t("invoices.filter.createIpc")}
          </Button>
        </Space>
      </div>

      {/* 4 Financial KPI Summary Cards */}
      <Row gutter={[8, 8]}>
        <Col xs={12} sm={6}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: "8px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#64748b" }}>
                {t("invoices.kpi.performed")}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#1e293b", marginTop: 2 }}>
                {formatVnd(financialSummary.performed)}
              </div>
            </div>
            <IconChartBar size={20} color="#94a3b8" />
          </div>
        </Col>

        <Col xs={12} sm={6}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: "8px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#64748b" }}>
                {t("invoices.kpi.added")}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#1e293b", marginTop: 2 }}>
                {formatVnd(financialSummary.added)}
              </div>
            </div>
            <IconPlus size={20} color="#94a3b8" />
          </div>
        </Col>

        <Col xs={12} sm={6}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              padding: "8px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#64748b" }}>
                {t("invoices.kpi.deducted")}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#dc2626", marginTop: 2 }}>
                -{formatVnd(financialSummary.deducted)}
              </div>
            </div>
            <IconMinus size={20} color="#f87171" />
          </div>
        </Col>

        <Col xs={12} sm={6}>
          <div
            style={{
              background: "#f0fdfa",
              border: "1.5px solid #008f89",
              borderRadius: 8,
              padding: "8px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#008f89", fontWeight: 600 }}>
                {t("invoices.kpi.payable")}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#008f89", marginTop: 2 }}>
                {formatVnd(financialSummary.payable)}
              </div>
            </div>
            <IconCash size={22} color="#008f89" />
          </div>
        </Col>
      </Row>

      {/* Selectable Table */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <Table<PaymentPrepItem>
          className="erp-detail-table erp-full-table"
          bordered
          components={{
            header: {
              cell: ResizableTitle,
            },
          }}
          columns={mergedColumns}
          dataSource={contractFilteredItems}
          rowKey="id"
          size="small"
          loading={loading || fetchingSubmissions}
          pagination={false}
          scroll={{ x: totalScrollX, y: "100%" }}
          summary={() => (
            <Table.Summary fixed>
              {isSubContract ? (
                <Table.Summary.Row style={{ backgroundColor: "#f7fbfa", fontWeight: 700 }}>
                  <Table.Summary.Cell index={0} colSpan={5} align="left">
                    <span style={{ color: "#008f89", fontWeight: 700 }}>Σ {t("invoices.table.totalSummary")}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <span style={{ color: "#123443", fontWeight: 700 }}>{formatNumber(totalApprovedQnty)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} />
                  <Table.Summary.Cell index={3} align="right">
                    <span style={{ color: "#008f89", fontWeight: 700 }}>{formatVnd(totalApprovedAmount)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} />
                </Table.Summary.Row>
              ) : (
                <Table.Summary.Row style={{ backgroundColor: "#f7fbfa", fontWeight: 700 }}>
                  <Table.Summary.Cell index={0} colSpan={7} align="left">
                    <span style={{ color: "#008f89", fontWeight: 700 }}>Σ {t("invoices.table.totalSummary")}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <span style={{ color: "#123443", fontWeight: 700 }}>{formatNumber(totalApprovedQnty)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <span style={{ color: "#123443", fontWeight: 700 }}>{formatNumber(totalInvoicedQnty)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <span style={{ color: "#123443", fontWeight: 700 }}>{formatNumber(totalBillQnty)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} />
                  <Table.Summary.Cell index={5} align="right">
                    <span style={{ color: "#008f89", fontWeight: 700 }}>{formatVnd(totalApprovedAmount)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} />
                </Table.Summary.Row>
              )}
            </Table.Summary>
          )}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <Pagination
            size="small"
            current={pageNum}
            pageSize={pageSize}
            total={totalRows}
            showSizeChanger
            pageSizeOptions={["20", "50", "100", "200"]}
            showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
            onChange={handlePageChange}
          />
        </div>
      </div>
      {/* Modal Popup Nhập Thông Tin Chung IPC */}
      <Modal
        title={
          <span style={{ fontSize: 15, fontWeight: 700, color: "#123443" }}>
            {language === "en" ? "Create IPC" : "Tạo mới IPC"}
          </span>
        }
        open={isCreateModalOpen}
        onCancel={() => setIsCreateModalOpen(false)}
        forceRender
        width={1200}
        style={{ top: 50, maxWidth: "calc(100vw - 100px)", paddingBottom: 50 }}
        styles={{
          wrapper: { paddingLeft: 60, boxSizing: "border-box" },
          content: {
            minHeight: "calc(100vh - 120px)",
            display: "flex",
            flexDirection: "column",
          },
          body: {
            flex: 1,
            display: "flex",
            flexDirection: "column",
          },
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => setIsCreateModalOpen(false)}
            style={{ height: 34, padding: "0 18px", borderRadius: 6 }}
          >
            {language === "en" ? "Cancel" : "Hủy"}
          </Button>,
          <Button
            key="submit"
            type="primary"
            icon={<IconPlus size={15} />}
            loading={submittingIpc}
            onClick={() => form.submit()}
            style={{
              backgroundColor: "#008f89",
              borderColor: "#008f89",
              borderRadius: 6,
              fontWeight: 600,
              height: 34,
              padding: "0 18px",
            }}
          >
            {language === "en" ? "Create IPC" : "Tạo IPC"}
          </Button>,
        ]}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingTop: 8 }}>
          {/* 4 Financial KPI Summary Cards */}
          <Row gutter={[12, 12]}>
            <Col span={6}>
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 6,
                  padding: "14px 18px",
                }}
              >
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  {t("invoices.kpi.performed")}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#1e293b", marginTop: 4 }}>
                  {formatVnd(financialSummary.performed)}
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 6,
                  padding: "14px 18px",
                }}
              >
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  {t("invoices.kpi.added")}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#1e293b", marginTop: 4 }}>
                  {formatVnd(financialSummary.added)}
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 6,
                  padding: "14px 18px",
                }}
              >
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  {t("invoices.kpi.deducted")}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#dc2626", marginTop: 4 }}>
                  {financialSummary.deducted > 0 ? `-${formatVnd(financialSummary.deducted)}` : "0"}
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div
                style={{
                  background: "#f0fdfa",
                  border: "1.5px solid #008f89",
                  borderRadius: 6,
                  padding: "14px 18px",
                }}
              >
                <div style={{ fontSize: 12, color: "#008f89", fontWeight: 600 }}>
                  {t("invoices.kpi.payable")}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#008f89", marginTop: 4 }}>
                  {formatVnd(financialSummary.payable)}
                </div>
              </div>
            </Col>
          </Row>

          {/* Form Thông Tin Chung chuẩn ERP (Layout giống màn hình chi tiết, kích thước thoáng đãng) */}
          <Form
            form={form}
            layout="vertical"
            onFinish={handleModalSubmit}
            style={{ flex: 1, display: "flex", flexDirection: "column" }}
          >
            <div
              className="erp-general-info-card"
              style={{
                padding: "20px 22px",
                marginTop: 2,
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {/* Hàng 1: 3 Cột (Đã bỏ cột Mã IPC) */}
              <Row gutter={[0, 0]} align="middle">
                <Col span={7} className="erp-info-cell" style={{ padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.ownerContract")}
                  </span>
                  <Form.Item name="OwnerContractCode" style={{ margin: 0 }}>
                    <Input
                      style={{ fontSize: 13, height: 38, fontFamily: "monospace", borderColor: "#dce5e6" }}
                    />
                  </Form.Item>
                </Col>
                <Col span={9} className="erp-info-cell" style={{ padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.vendor")}
                  </span>
                  <Form.Item name="VendorName" style={{ margin: 0 }} rules={[{ required: true }]}>
                    <Input style={{ fontSize: 13, height: 38, borderColor: "#dce5e6" }} />
                  </Form.Item>
                </Col>
                <Col span={8} className="erp-info-cell" style={{ borderRight: "none", padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.vendorContract")}
                  </span>
                  <Form.Item name="ContractCode" style={{ margin: 0 }} rules={[{ required: true }]}>
                    <Input
                      style={{ fontSize: 13, height: 38, fontFamily: "monospace", borderColor: "#dce5e6" }}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <div className="erp-info-divider" style={{ margin: "16px 0" }} />

              {/* Hàng 2: 4 Cột (Bỏ cột Trạng thái) */}
              <Row gutter={[0, 0]} align="middle">
                <Col span={6} className="erp-info-cell" style={{ padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.paymentTerms")}
                  </span>
                  <Form.Item name="PaymentTerms" style={{ margin: 0 }}>
                    <Select
                      showSearch
                      allowClear
                      loading={loadingPaymentTerms}
                      placeholder={language === "en" ? "Select payment term..." : "Chọn điều khoản thanh toán..."}
                      style={{ width: "100%", height: 38 }}
                      popupMatchSelectWidth={false}
                      filterOption={(input, option) =>
                        normalizePaymentTermSearch(String(option?.label ?? "")).includes(
                          normalizePaymentTermSearch(input)
                        )
                      }
                      options={paymentTerms.map((pt) => ({
                        value: pt.PteCode || String(pt.id),
                        label: formatPaymentTermLabel(pt),
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={8} className="erp-info-cell" style={{ padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.paymentDate")}
                  </span>
                  <Form.Item name="PaymentDate" style={{ margin: 0 }} rules={[{ required: true }]}>
                    <DatePicker
                      format="DD/MM/YYYY"
                      style={{ width: "100%", fontSize: 13, height: 38, borderColor: "#dce5e6" }}
                    />
                  </Form.Item>
                </Col>
                <Col span={6} className="erp-info-cell" style={{ padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.amount")}
                  </span>
                  <div
                    className="erp-info-value"
                    style={{
                      color: "#008f89",
                      fontWeight: 700,
                      height: 38,
                      display: "flex",
                      alignItems: "center",
                      fontSize: 15,
                    }}
                  >
                    {formatVnd(financialSummary.payable)}
                  </div>
                </Col>
                <Col span={4} className="erp-info-cell" style={{ borderRight: "none", padding: "8px 16px" }}>
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.format")}
                  </span>
                  <div className="erp-info-value" style={{ height: 38, display: "flex", alignItems: "center" }}>
                    <Form.Item name="IsEContract" valuePropName="checked" style={{ margin: 0 }} initialValue={false}>
                      <Checkbox style={{ fontSize: 13, color: "#123443" }}>
                        E-Contract
                      </Checkbox>
                    </Form.Item>
                  </div>
                </Col>
              </Row>

              <div className="erp-info-divider" style={{ margin: "16px 0" }} />

              {/* Hàng 3: Diễn giải */}
              <Row gutter={[0, 0]} align="top" style={{ flex: 1, display: "flex" }}>
                <Col
                  span={24}
                  className="erp-info-cell"
                  style={{
                    borderRight: "none",
                    padding: "8px 16px",
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                  }}
                >
                  <span className="erp-info-label" style={{ marginBottom: 6 }}>
                    {t("invoices.drawer.desc")}
                  </span>
                  <Form.Item
                    name="Description"
                    style={{ margin: 0, flex: 1, display: "flex", flexDirection: "column" }}
                  >
                    <Input.TextArea
                      rows={8}
                      style={{
                        fontSize: 13,
                        borderColor: "#dce5e6",
                        borderRadius: 4,
                        resize: "vertical",
                        minHeight: 180,
                      }}
                      placeholder="Nội dung diễn giải..."
                    />
                  </Form.Item>
                </Col>
              </Row>
            </div>
          </Form>
        </div>
      </Modal>

      {/* Contract LOV Popup Modal */}
      <ContractLovModal
        open={isContractLovOpen}
        onClose={() => setIsContractLovOpen(false)}
        contracts={contracts}
        loading={loading}
        onSelectContract={(contract) => {
          const cId = String(contract.ContractId || contract.ContractCode);
          handleContractChange(cId);
        }}
      />
    </div>
  );
};
export default PaymentPrepTab;
