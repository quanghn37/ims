"use client";

import { useState, useEffect, useCallback } from "react";
import { App } from "antd";
import { IconFileText, IconScale } from "@tabler/icons-react";
import { ErpPageContainer, ErpDetailContainer } from "@/components/layout/ErpPageContainer";
import { useTranslation } from "@/locales/LanguageContext";
import IpcListTab from "./_components/IpcListTab";
import PaymentPrepTab from "./_components/PaymentPrepTab";
import IpcDetailDrawer from "./_components/IpcDetailDrawer";
import { invoicesApi } from "./api";
import { IpcRecord, PaymentPrepItem } from "./types";

export default function InvoicesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(true);

  const [ipcList, setIpcList] = useState<IpcRecord[]>([]);
  const [ipcTotalRows, setIpcTotalRows] = useState<number>(0);
  const [ipcPageNum, setIpcPageNum] = useState<number>(1);
  const [ipcPageSize, setIpcPageSize] = useState<number>(50);
  const [pendingItems, setPendingItems] = useState<PaymentPrepItem[]>([]);
  const [pendingTotalRows, setPendingTotalRows] = useState<number>(0);
  const [contracts, setContracts] = useState<any[]>([]);
  const [tab2Loaded, setTab2Loaded] = useState(false);
  const [tab2Loading, setTab2Loading] = useState(false);

  const [selectedIpc, setSelectedIpc] = useState<IpcRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Chỉ gọi api/get-ipc-list khi vào trang hoặc lọc danh sách IPC
  const fetchIpcList = useCallback(
    async (filterParams?: {
      ApprovalStatus?: string;
      FromDate?: string;
      ToDate?: string;
      Keyword?: string;
      PageNum?: number;
      PageSize?: number;
    }) => {
      setLoading(true);
      try {
        const res = await invoicesApi.getIpcListPaged({
          PageNum: filterParams?.PageNum || 1,
          PageSize: filterParams?.PageSize || 50,
          ...filterParams,
        });
        setIpcList(res.items);
        setIpcTotalRows(res.totalRows);
        setIpcPageNum(res.pageNum);
        setIpcPageSize(res.pageSize);
      } catch (error: any) {
        console.warn("Lỗi tải danh sách Hóa đơn / IPC:", error?.message || error);
        message.error("Không thể tải danh sách hóa đơn/IPC");
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    fetchIpcList();
  }, [fetchIpcList]);

  // Chỉ tải danh sách hợp đồng & dữ liệu Tab 2 khi người dùng chuyển sang Tab Chờ lập hóa đơn
  useEffect(() => {
    if (activeTab !== 2 || tab2Loaded) return;
    let isMounted = true;
    const loadTab2Data = async () => {
      setTab2Loading(true);
      try {
        const contractData = await invoicesApi.getContracts();
        if (!isMounted) return;
        setContracts(contractData);
        setPendingItems([]);
        setPendingTotalRows(0);
        setTab2Loaded(true);
      } catch (error: any) {
        console.warn("Lỗi tải dữ liệu Tab Chờ lập hóa đơn:", error?.message || error);
      } finally {
        if (isMounted) setTab2Loading(false);
      }
    };
    loadTab2Data();
    return () => {
      isMounted = false;
    };
  }, [activeTab, tab2Loaded]);

  // Open detail drawer for an IPC
  const handleSelectIpc = (ipc: IpcRecord) => {
    setSelectedIpc(ipc);
    setDrawerOpen(true);
  };

  // Reload the API list and open the record only when the API identifies it.
  const handleCreateDraftIpc = async (reference: {
    paymentId?: number | string;
    ipcCode?: string;
    contractId?: number | string;
  }): Promise<IpcRecord | null> => {
    const refreshedList = await invoicesApi.getIpcList();
    if (refreshedList.length > 0) {
      setIpcList(refreshedList);
    }

    const previousPaymentIds = new Set(
      ipcList
        .filter((item) => String(item.ContractId) === String(reference.contractId))
        .map((item) => String(item.PaymentId))
    );
    const paymentMatch =
      reference.paymentId !== undefined
        ? refreshedList.find(
            (item) => String(item.PaymentId) === String(reference.paymentId)
          )
        : undefined;
    const codeMatches =
      reference.ipcCode && reference.contractId
        ? refreshedList.filter(
            (item) =>
              String(item.ContractId) === String(reference.contractId) &&
              (item.IpcId === reference.ipcCode ||
                item.POCode === reference.ipcCode)
          )
        : [];
    const newRecords = refreshedList.filter(
      (item) =>
        String(item.ContractId) === String(reference.contractId) &&
        item.PaymentId !== undefined &&
        item.PaymentId !== null &&
        !previousPaymentIds.has(String(item.PaymentId))
    );
    const createdIpc =
      paymentMatch ||
      (codeMatches.length === 1 ? codeMatches[0] : null) ||
      (newRecords.length === 1 ? newRecords[0] : null);

    if (createdIpc) {
      setSelectedIpc(createdIpc);
      setDrawerOpen(true);
    }
    return createdIpc;
  };

  // Submit IPC for approval
  const handleSubmitApproval = (ipcId: string) => {
    const updatedList = ipcList.map((item) => {
      if (item.IpcId === ipcId) {
        return {
          ...item,
          Status: 2,
          StatusName: "Chờ duyệt",
        };
      }
      return item;
    });
    setIpcList(updatedList);
    if (selectedIpc && selectedIpc.IpcId === ipcId) {
      setSelectedIpc({
        ...selectedIpc,
        Status: 2,
        StatusName: "Chờ duyệt",
      });
    }
    message.success(`Đã trình duyệt thành công hồ sơ ${ipcId}`);
  };

  if (drawerOpen && selectedIpc) {
    return (
      <ErpDetailContainer>
        <IpcDetailDrawer
          onClose={() => setDrawerOpen(false)}
          ipc={selectedIpc}
          onSubmitApproval={handleSubmitApproval}
          onRefresh={fetchIpcList}
          contracts={contracts}
        />
      </ErpDetailContainer>
    );
  }

  return (
    <ErpPageContainer>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 8 }}>
        {/* 2 Main Tabs Navigation */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            paddingBottom: 6,
            borderBottom: "1px solid #f1f5f9",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab(1)}
            style={{
              padding: "6px 14px",
              borderRadius: 6,
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s",
              border: activeTab === 1 ? "1.5px solid #008f89" : "1px solid #e2e8f0",
              backgroundColor: activeTab === 1 ? "#008f89" : "#ffffff",
              color: activeTab === 1 ? "#ffffff" : "#475569",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <IconFileText size={15} />
            <span>{t("invoices.tabs.ipcList")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(2)}
            style={{
              padding: "6px 14px",
              borderRadius: 6,
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s",
              border: activeTab === 2 ? "1.5px solid #008f89" : "1px solid #e2e8f0",
              backgroundColor: activeTab === 2 ? "#008f89" : "#ffffff",
              color: activeTab === 2 ? "#ffffff" : "#475569",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <IconScale size={15} />
            <span>{t("invoices.tabs.pendingBilling")}</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div style={{ flex: 1, minHeight: 0 }}>
          {activeTab === 1 ? (
            <IpcListTab
              ipcList={ipcList}
              totalRows={ipcTotalRows}
              pageNum={ipcPageNum}
              pageSize={ipcPageSize}
              loading={loading}
              onRefresh={fetchIpcList}
              onFilterChange={fetchIpcList}
              onSelectIpc={handleSelectIpc}
              onNavigateToTab2={() => setActiveTab(2)}
            />
          ) : (
            <PaymentPrepTab
              items={pendingItems}
              totalRows={pendingTotalRows}
              loading={tab2Loading}
              contracts={contracts}
              onCreateDraftIpc={handleCreateDraftIpc}
            />
          )}
        </div>
      </div>
    </ErpPageContainer>
  );
}
