"use client";

import { useMemo } from "react";
import { FileTextOutlined } from "@ant-design/icons";
import BaseLovModal from "@/components/lov/BaseLovModal";
import { parseDateSafe } from "./types";
import { useTranslation } from "@/locales/LanguageContext";

interface ContractLovModalProps {
  open: boolean;
  onClose: () => void;
  contractList: any[];
  loadingContracts: boolean;
  contractSearchInput: string;
  setContractSearchInput: (v: string) => void;
  onSearchContracts: (keyword: string) => void;
  pagination: {
    current: number;
    pageSize: number;
    total: number;
  };
  onPageChange: (page: number, pageSize: number) => void;
  onSelectContract: (record: any) => void;
}

export default function ContractLovModal({
  open,
  onClose,
  contractList,
  loadingContracts,
  contractSearchInput,
  setContractSearchInput,
  onSearchContracts,
  pagination,
  onPageChange,
  onSelectContract,
}: ContractLovModalProps) {
  const { t, language } = useTranslation();

  const columns = useMemo(
    () => [
      {
        title: t.contract.mainContract,
        dataIndex: "MainCode",
        key: "MainCode",
        width: 250,
        render: (val: any) => (
          <span
            style={{
              color: "#262626",
              fontWeight: 400,
              fontSize: 12.5,
            }}
          >
            {val || "---"}
          </span>
        ),
      },
      {
        title: t.table.vendorName,
        dataIndex: "CompanyName",
        key: "CompanyName",
        width: 250,
        render: (val: any, r: any) => (
          <span style={{ color: "#262626", fontWeight: 400 }}>
            {val || r.Venname || r.ClientName || r.VendorName || "---"}
          </span>
        ),
      },
      {
        title: t.table.contractCode,
        dataIndex: "ContractCode",
        key: "ContractCode",
        width: 200,
        render: (val: any, r: any) => (
          <span
            style={{
              color: "#1e293b",
              fontWeight: 400,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              fontSize: 12.5,
            }}
          >
            {val || `#${r.ContractId}`}
          </span>
        ),
      },
      {
        title: t.table.description,
        dataIndex: "Description",
        key: "Description",
        width: 250,
        render: (val: any) => (
          <span style={{ color: "#262626", fontWeight: 400 }}>
            {val || "---"}
          </span>
        ),
      },
      {
        title: language === "en" ? "Contract Date" : "Ngày HĐ",
        dataIndex: "ContractDate",
        key: "ContractDate",
        width: 130,
        align: "center" as const,
        render: (val: any, r: any) => {
          const raw = val || r.Contractdate || r.StartDate;
          const d = parseDateSafe(raw);
          return (
            <span style={{ color: "#262626", fontWeight: 400 }}>
              {d ? d.format("DD/MM/YYYY") : raw || "---"}
            </span>
          );
        },
      },
    ],
    [t, language]
  );

  return (
    <BaseLovModal
      open={open}
      onClose={onClose}
      title={language === "en" ? "Contract Directory (LOV)" : "Danh sách Hợp đồng"}
      icon={<FileTextOutlined style={{ color: "#008f89", fontSize: 18 }} />}
      searchPlaceholder={language === "en" ? "Enter contract code, description, remarks..." : "Nhập mã hợp đồng, diễn giải, ghi chú..."}
      searchInput={contractSearchInput}
      setSearchInput={setContractSearchInput}
      onSearch={onSearchContracts}
      onSelectRow={onSelectContract}
      dataSource={contractList}
      loading={loadingContracts}
      columns={columns}
      rowKey={(r) => r.ContractId ?? r.Id ?? r.ContractCode ?? JSON.stringify(r)}
      width={1100}
      primaryColor="#008f89"
      pagination={
        pagination.total > pagination.pageSize
          ? {
              ...pagination,
              showSizeChanger: false,
              onChange: (page: number, pageSize: number) => onPageChange(page, pageSize),
            }
          : false
      }
    />
  );
}
