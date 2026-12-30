"use client";

import React, { useState, useRef, useEffect } from "react";
import { App, Button, Drawer, FloatButton, Input, Space, Spin, Tooltip, Typography } from "antd";
import { RobotOutlined, SendOutlined, ClearOutlined, GlobalOutlined } from "@ant-design/icons";
import { usePathname } from "next/navigation";
import { contractsApi } from "@/app/contracts/api";
import { purchaseOrdersApi } from "@/app/purchase-orders/api";

interface ChatSource {
  title: string;
  uri: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
}

const INITIAL_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Xin chào! Mình là Trợ lý ảo ERP (ConsIMS Copilot). Bạn có thể hỏi về quy trình duyệt, cách thao tác trên màn hình hiện tại, hoặc nhờ tóm tắt thông tin.",
};

export function ErpAiCopilot() {
  const { message } = App.useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  if (pathname === "/login") {
    return null;
  }

  const extractList = (res: any) =>
    Array.isArray(res)
      ? res
      : Array.isArray(res?.Data)
      ? res.Data
      : Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.items)
      ? res.items
      : Array.isArray(res?.Table)
      ? res.Table
      : [];

  const executeTool = async (name: string, args: Record<string, unknown>) => {
    if (name === "search_contracts") {
      const keyword = typeof args?.keyword === "string" ? args.keyword.trim() : "";
      const contractsRes = await contractsApi.getContracts({
        DisplayMode: "mat_equip",
        Keyword: keyword || undefined,
        PageNum: 1,
        PageSize: 100,
      });
      const rawList = extractList(contractsRes);
      return {
        keyword,
        totalFound: rawList.length,
        contracts: rawList.slice(0, 100),
      };
    }

    if (name === "search_purchase_orders") {
      const keyword = typeof args?.keyword === "string" ? args.keyword.trim() : "";
      const poRes = await purchaseOrdersApi.getPurchaseOrders({
        DisplayMode: "purchase_order",
        Keyword: keyword || undefined,
        PageNum: 1,
        PageSize: 100,
      });
      const rawList = extractList(poRes);
      return {
        keyword,
        totalFound: rawList.length,
        purchaseOrders: rawList.slice(0, 100),
      };
    }

    if (name === "get_current_approval_workflow") {
      const params =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const currentId = params?.get("id");
      if (!currentId) {
        return { error: "Không tìm thấy ID phiếu trên URL hiện tại." };
      }

      if (pathname.startsWith("/contracts")) {
        const statusRes = await contractsApi.getContractStatus({ ContractId: currentId });
        const workflow = extractList(statusRes);
        return { module: "contracts", id: currentId, workflow };
      }

      if (pathname.startsWith("/purchase-orders")) {
        const subRes = await purchaseOrdersApi.getSubmissions({
          ContractType: "purchase_order",
          ContractId: Number(currentId),
          Stage: "plan",
          FromDate: "2020-01-01",
          ToDate: "2030-12-31",
          LocalId: "",
          Keyword: "",
          PageNum: 1,
          PageSize: 100,
        });
        const items = extractList(subRes);
        const subIds = Array.from(
          new Set(items.map((it: any) => it.SubmissionId).filter(Boolean))
        ).slice(0, 5);

        const workflows = await Promise.all(
          subIds.map(async (subId) => {
            const st = await purchaseOrdersApi.getSubmissionStatus({
              SubmissionId: Number(subId),
              PageNum: 1,
              PageSize: 20,
            });
            return { submissionId: subId, steps: extractList(st) };
          })
        );
        return { module: "purchase-orders", id: currentId, workflows };
      }

      return { error: `Chưa hỗ trợ lấy quy trình duyệt tự động cho trang ${pathname}.` };
    }

    return { error: `Unknown tool: ${name}` };
  };

  const getScreenContext = () => {
    if (typeof document === "undefined") return "";
    const detailCards = Array.from(document.querySelectorAll(".erp-general-info-card, .erp-detail-table"));
    if (detailCards.length > 0) {
      const text = detailCards
        .map((el) => (el as HTMLElement).innerText?.trim())
        .filter(Boolean)
        .join("\n\n");
      return text.slice(0, 6000);
    }
    const mainEl = document.querySelector("main") || document.querySelector(".ant-layout-content");
    if (mainEl) {
      return ((mainEl as HTMLElement).innerText || "").trim().slice(0, 6000);
    }
    return "";
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    const fullPath =
      typeof window !== "undefined" ? `${pathname}${window.location.search}` : pathname;
    const screenContext = getScreenContext();

    try {
      const recentMessages = nextMessages.slice(-10);
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: recentMessages,
          currentPath: fullPath,
          screenContext,
          webSearch,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        message.error(data?.error || "Không thể kết nối tới trợ lý AI.");
        return;
      }

      if (data?.functionCall?.name) {
        const toolOutput = await executeTool(data.functionCall.name, data.functionCall.args || {});
        const followUpRes = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: recentMessages,
            currentPath: fullPath,
            screenContext,
            toolResult: {
              name: data.functionCall.name,
              args: data.functionCall.args || {},
              result: toolOutput,
              modelContent: data.modelContent,
            },
          }),
        });
        const followUpData = await followUpRes.json();
        if (!followUpRes.ok) {
          message.error(followUpData?.error || "Không thể xử lý kết quả từ hệ thống.");
          return;
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: followUpData.reply || "Không có phản hồi." },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "Không có phản hồi.",
          sources: Array.isArray(data.sources) ? data.sources : undefined,
        },
      ]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn("AI Copilot request failed:", errMsg);
      message.error("Lỗi kết nối tới server AI.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <FloatButton
        icon={<RobotOutlined />}
        type="primary"
        tooltip="Trợ lý ảo ERP (AI)"
        onClick={() => setOpen(true)}
        style={{
          right: 24,
          bottom: 24,
          backgroundColor: "#008f89",
        }}
      />

      <Drawer
        title={
          <Space>
            <RobotOutlined style={{ color: "#008f89", fontSize: 18 }} />
            <span style={{ color: "#123443", fontWeight: 700 }}>ConsIMS AI Copilot</span>
          </Space>
        }
        placement="right"
        width={420}
        open={open}
        onClose={() => setOpen(false)}
        extra={
          <Button
            size="small"
            icon={<ClearOutlined />}
            onClick={() => setMessages([INITIAL_MESSAGE])}
          >
            Làm mới
          </Button>
        }
        styles={{
          body: {
            display: "flex",
            flexDirection: "column",
            padding: 16,
            background: "#f7fbfa",
          },
        }}
      >
        <div style={{ flex: 1, overflowY: "auto", paddingRight: 4 }}>
          {messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  justifyContent: isUser ? "flex-end" : "flex-start",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "10px 14px",
                    borderRadius: 10,
                    fontSize: 13,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                    background: isUser ? "#008f89" : "#ffffff",
                    color: isUser ? "#ffffff" : "#123443",
                    border: isUser ? "none" : "1px solid #dce5e6",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                  }}
                >
                  {msg.content}
                  {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTop: "1px dashed #dce5e6",
                        fontSize: 11.5,
                      }}
                    >
                      <div style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                        Nguồn tham khảo:
                      </div>
                      {msg.sources.slice(0, 4).map((src, sIdx) => (
                        <div key={sIdx} style={{ marginBottom: 2 }}>
                          <a
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#008f89", textDecoration: "underline" }}
                          >
                            {src.title}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {loading && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px" }}>
              <Spin size="small" />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                AI đang suy nghĩ...
              </Typography.Text>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: "1px solid #dce5e6",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Tooltip title="Bật để AI tìm thông tin công khai trên Google (tra cứu MST, thông tin công ty...)">
              <Button
                size="small"
                type={webSearch ? "primary" : "default"}
                icon={<GlobalOutlined />}
                onClick={() => setWebSearch((prev) => !prev)}
                style={
                  webSearch
                    ? { backgroundColor: "#008f89", borderColor: "#008f89" }
                    : { color: "#475569", borderColor: "#dce5e6" }
                }
              >
                {webSearch ? "Đang bật: Tìm kiếm Google" : "Tìm kiếm Google"}
              </Button>
            </Tooltip>
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              {webSearch ? "Tra cứu web công khai" : "Tra cứu dữ liệu ERP"}
            </Typography.Text>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Input.TextArea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPressEnter={(e) => {
                if (!e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                webSearch
                  ? "Nhập thông tin cần tìm trên Google... (Enter để gửi)"
                  : "Nhập câu hỏi về ERP... (Enter để gửi)"
              }
              autoSize={{ minRows: 1, maxRows: 4 }}
              disabled={loading}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              loading={loading}
              style={{ backgroundColor: "#008f89", height: "auto" }}
            />
          </div>
        </div>
      </Drawer>
    </>
  );
}
