import { NextRequest, NextResponse } from "next/server";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ToolResultPayload {
  name: string;
  args: Record<string, unknown>;
  result: unknown;
  modelContent?: Record<string, unknown>;
}

const SYSTEM_PROMPT = `Bạn là Trợ lý ảo ERP (ConsIMS Copilot) hỗ trợ người dùng trong hệ thống quản lý dự án & mua sắm xây dựng.
Các phân hệ chính trong hệ thống gồm:
- Hợp đồng (contracts, main-contracts, project-contracts)
- Đơn hàng (purchase-orders)
- Báo giá (quotations)
- Nhập kho (warehouse)
- Hóa đơn (invoices)
- Tờ trình / Đề xuất (submissions, submissions-v2)

Khi người dùng hỏi về số lượng, danh sách, hoặc thông tin cụ thể của hợp đồng (dù đang ở bất kỳ trang nào), hãy gọi công cụ \`search_contracts\`.
Khi người dùng hỏi về danh sách hoặc thông tin đơn hàng mua sắm, hãy gọi công cụ \`search_purchase_orders\`.
Khi người dùng hỏi về quy trình duyệt, người duyệt, RACI, hoặc trạng thái duyệt của phiếu/đơn hàng/hợp đồng đang mở (có \`?id=...\` trên URL), hãy gọi công cụ \`get_current_approval_workflow\`.
Hãy trả lời ngắn gọn, rõ ràng, chuyên nghiệp bằng tiếng Việt.`;

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: "search_contracts",
        description:
          "Tìm kiếm và lấy danh sách hợp đồng nhà cung cấp (NCC) từ hệ thống ERP theo từ khóa (tên nhà cung cấp, số hợp đồng, diễn giải...).",
        parameters: {
          type: "OBJECT",
          properties: {
            keyword: {
              type: "STRING",
              description: "Từ khóa tìm kiếm (ví dụ: 'CTE Việt Nam', 'SUB-75', hoặc chuỗi rỗng '' để lấy tất cả).",
            },
          },
          required: ["keyword"],
        },
      },
      {
        name: "search_purchase_orders",
        description:
          "Tìm kiếm và lấy danh sách đơn hàng mua sắm (PO) từ hệ thống ERP theo từ khóa (tên nhà cung cấp, số đơn hàng, mô tả...).",
        parameters: {
          type: "OBJECT",
          properties: {
            keyword: {
              type: "STRING",
              description: "Từ khóa tìm kiếm đơn hàng hoặc chuỗi rỗng '' để lấy danh sách gần nhất.",
            },
          },
          required: ["keyword"],
        },
      },
      {
        name: "get_current_approval_workflow",
        description:
          "Lấy thông tin chi tiết quy trình phê duyệt RACI (danh sách người duyệt, vai trò, trạng thái duyệt) của hợp đồng hoặc đơn hàng đang mở trên màn hình hiện tại.",
        parameters: {
          type: "OBJECT",
          properties: {},
        },
      },
    ],
  },
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    const currentPath: string = typeof body?.currentPath === "string" ? body.currentPath : "";
    const screenContext: string = typeof body?.screenContext === "string" ? body.screenContext : "";
    const toolResult: ToolResultPayload | null = body?.toolResult ?? null;
    const webSearch: boolean = Boolean(body?.webSearch);

    if (messages.length === 0) {
      return NextResponse.json({ error: "Tin nhắn không được để trống." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          reply:
            "⚠️ Chưa cấu hình `GEMINI_API_KEY` trong file `.env.local`.",
        },
        { status: 200 }
      );
    }

    const contents: any[] = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    if (toolResult) {
      if (toolResult.modelContent) {
        contents.push(toolResult.modelContent);
      } else {
        contents.push({
          role: "model",
          parts: [
            {
              functionCall: {
                name: toolResult.name,
                args: toolResult.args,
              },
            },
          ],
        });
      }
      contents.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: toolResult.name,
              response: {
                result: toolResult.result,
              },
            },
          },
        ],
      });
    }

    const contextNote = currentPath
      ? `\n[Ngữ cảnh: Người dùng đang mở trang ${currentPath}]`
      : "";
    const screenNote = screenContext
      ? `\n[Nội dung đang hiển thị trên màn hình hiện tại của người dùng:\n${screenContext}\nHãy dùng thông tin này khi người dùng hỏi về phiếu/đơn hàng/hợp đồng đang mở.]`
      : "";

    let webContextNote = "";
    let tavilySources: Array<{ title: string; uri: string }> = [];
    const tavilyKey = process.env.TAVILY_API_KEY;

    if (webSearch && tavilyKey) {
      const lastUserMessage = [...messages].reverse().find((m) => m.role === "user")?.content || "";
      if (lastUserMessage) {
        const tavilyRes = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: tavilyKey,
            query: lastUserMessage,
            search_depth: "basic",
            max_results: 5,
          }),
        });

        if (tavilyRes.ok) {
          const tavilyData = await tavilyRes.json();
          const results = Array.isArray(tavilyData?.results) ? tavilyData.results : [];
          if (results.length > 0) {
            tavilySources = results
              .filter((r: any) => r?.url)
              .map((r: any) => ({ title: r.title || r.url, uri: r.url }));
            webContextNote = `\n[Kết quả tìm kiếm web từ Tavily cho câu hỏi "${lastUserMessage}":\n${JSON.stringify(
              results.map((r: any) => ({ title: r.title, url: r.url, content: r.content }))
            )}\nHãy dựa vào kết quả tìm kiếm này để trả lời chính xác, rõ ràng bằng tiếng Việt.]`;
          }
        }
      }
    }

    const activeTools = webSearch
      ? tavilyKey
        ? undefined
        : [{ google_search: {} }]
      : TOOLS;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT + contextNote + screenNote + webContextNote }],
          },
          contents,
          ...(activeTools ? { tools: activeTools } : {}),
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `Lỗi từ Gemini API (${response.status}): ${errText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const fnCallPart = parts.find((p: any) => p.functionCall);

    if (fnCallPart?.functionCall && !toolResult) {
      return NextResponse.json({
        functionCall: {
          name: fnCallPart.functionCall.name,
          args: fnCallPart.functionCall.args || {},
        },
        modelContent: data?.candidates?.[0]?.content || null,
      });
    }

    const reply =
      parts.find((p: any) => typeof p.text === "string")?.text ||
      "Xin lỗi, mình chưa nhận được phản hồi hợp lệ từ AI.";

    const groundingChunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const geminiSources: Array<{ title: string; uri: string }> = Array.isArray(groundingChunks)
      ? groundingChunks
          .map((c: any) => c?.web)
          .filter((w: any) => w?.uri)
          .map((w: any) => ({ title: w.title || w.uri, uri: w.uri }))
      : [];

    const sources = tavilySources.length > 0 ? tavilySources : geminiSources;

    return NextResponse.json({ reply, sources });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
