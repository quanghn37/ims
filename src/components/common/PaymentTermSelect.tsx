"use client";

import { useMemo } from "react";
import { Select } from "antd";
import type { SelectProps } from "antd";
import { CaretDownOutlined } from "@ant-design/icons";
import {
  formatPaymentTermLabel,
  normalizePaymentTermSearch,
  usePaymentTerms,
} from "@/hooks/usePaymentTerms";

export interface PaymentTermSelectProps
  extends Omit<SelectProps<number | string>, "options" | "filterOption" | "loading"> {
  placeholder?: string;
}

interface PaymentTermOption {
  value: number | string;
  label: string;
  code: string;
  description: string;
  searchText: string;
}

export default function PaymentTermSelect({
  value,
  onChange,
  disabled,
  placeholder = "Chọn điều khoản thanh toán...",
  allowClear = true,
  variant = "borderless",
  style,
  dropdownStyle,
  styles,
  ...restProps
}: PaymentTermSelectProps) {
  const { paymentTerms, loading, findTerm } = usePaymentTerms(true);

  const matchedTerm = useMemo(() => findTerm(value), [findTerm, value]);

  const normalizedValue = useMemo<number | string | undefined>(() => {
    if (value === undefined || value === null || String(value).trim() === "") {
      return undefined;
    }
    if (matchedTerm) {
      return matchedTerm.id;
    }
    return value;
  }, [matchedTerm, value]);

  const options = useMemo<PaymentTermOption[]>(() => {
    const mapped: PaymentTermOption[] = paymentTerms.map((item) => {
      const label = formatPaymentTermLabel(item);
      return {
        value: item.id,
        label,
        code: item.PteCode,
        description: item.Description,
        searchText: normalizePaymentTermSearch(`${item.PteCode} ${item.Description} ${item.id}`),
      };
    });

    if (
      normalizedValue !== undefined &&
      !mapped.some((opt) => opt.value === normalizedValue)
    ) {
      const fallbackText = String(normalizedValue).trim();
      mapped.unshift({
        value: normalizedValue,
        label: fallbackText,
        code: "",
        description: fallbackText,
        searchText: normalizePaymentTermSearch(fallbackText),
      });
    }

    return mapped;
  }, [paymentTerms, normalizedValue]);

  const selectedLabel = useMemo(() => {
    if (matchedTerm) return formatPaymentTermLabel(matchedTerm);
    if (normalizedValue !== undefined && normalizedValue !== null) {
      return String(normalizedValue);
    }
    return "";
  }, [matchedTerm, normalizedValue]);

  return (
    <div title={selectedLabel} style={{ width: "100%" }}>
      <Select<number | string, PaymentTermOption>
        {...(restProps as any)}
        value={normalizedValue}
        onChange={(nextVal, option) => {
          onChange?.(nextVal, option as any);
        }}
        disabled={disabled}
        variant={variant}
        showSearch
        allowClear={allowClear && !disabled}
        loading={loading}
        placeholder={placeholder}
        suffixIcon={<CaretDownOutlined style={{ fontSize: 10, color: "#94a3b8" }} />}
        popupMatchSelectWidth={false}
        styles={{
          ...styles,
          popup: {
            ...styles?.popup,
            root: {
              minWidth: 380,
              maxWidth: 540,
              ...dropdownStyle,
              ...styles?.popup?.root,
            },
          },
        }}
        style={{
          padding: 0,
          width: "100%",
          fontWeight: 400,
          fontSize: 12.5,
          color: "#1e293b",
          ...style,
        }}
        options={options}
        optionFilterProp="label"
        filterOption={(input, option) => {
          const normalizedInput = normalizePaymentTermSearch(input);
          if (!normalizedInput) return true;
          return Boolean(option?.searchText?.includes(normalizedInput));
        }}
        optionRender={(option) => {
          const data = option.data;
          if (!data.code) {
            return (
              <div
                title={data.label}
                style={{
                  fontSize: 12.5,
                  color: "#123443",
                  whiteSpace: "normal",
                  lineHeight: 1.35,
                  padding: "2px 0",
                }}
              >
                {data.label}
              </div>
            );
          }
          return (
            <div
              title={data.label}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 12.5,
                lineHeight: 1.35,
                padding: "2px 0",
              }}
            >
              <span
                style={{
                  fontFamily: "monospace",
                  fontWeight: 600,
                  color: "#008f89",
                  flexShrink: 0,
                  minWidth: 64,
                }}
              >
                {data.code}
              </span>
              <span
                style={{
                  color: "#123443",
                  whiteSpace: "normal",
                  wordBreak: "break-word",
                }}
              >
                {data.description || data.code}
              </span>
            </div>
          );
        }}
      />
    </div>
  );
}
