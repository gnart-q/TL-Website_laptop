// Xử lý nghiệp vụ Chatbot AI tư vấn cấu hình & gợi ý laptop (/api/chatbot)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const QUICK_PROMPTS = [
  'Laptop văn phòng dưới 15 triệu',
  'Laptop gaming đồ họa',
  'Tư vấn laptop dưới 25 triệu để lập trình',
  'So sánh cấu hình các mẫu laptop hiện có',
];

// Định dạng tiền tệ VND để hiển thị trong câu trả lời tư vấn.
const formatVnd = (amount) =>
  `${Number(amount).toLocaleString('vi-VN')} VNĐ`;

// Phân tích ngân sách (VND) từ câu hỏi tiếng Việt (ví dụ: "dưới 20 triệu", "tầm 15tr", "20-30 ...
const extractBudgetRange = (text) => {
  const lower = text.toLowerCase();
  const rangeMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:-|đến|tới)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|trieu)/);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1].replace(',', '.')) * 1_000_000;
    const max = parseFloat(rangeMatch[2].replace(',', '.')) * 1_000_000;
    return { min: Math.min(min, max), max: Math.max(min, max) };
  }

  const underMatch = lower.match(/(?:dưới|tối đa|không quá|tầm|khoảng|<)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|trieu)/);
  if (underMatch) {
    const val = parseFloat(underMatch[1].replace(',', '.')) * 1_000_000;
    if (lower.includes('tầm') || lower.includes('khoảng')) {
      return { min: val * 0.75, max: val * 1.15 };
    }
    return { min: null, max: val };
  }

  const aboveMatch = lower.match(/(?:trên|từ|>)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|trieu)/);
  if (aboveMatch) {
    const val = parseFloat(aboveMatch[1].replace(',', '.')) * 1_000_000;
    return { min: val, max: null };
  }

  return { min: null, max: null };
};

// Tư vấn dự phòng dựa trên dữ liệu thực tế trong MySQL khi chưa có LLM Key hoặc LLM gặp sự cố.
const buildCatalogFallbackReply = (message, products) => {
  if (products.length === 0) {
    return {
      reply:
        'Hiện tại cửa hàng chưa có mẫu laptop nào còn hàng trong hệ thống. Bạn vui lòng quay lại sau hoặc liên hệ nhân viên hỗ trợ.',
      recommendedIds: [],
    };
  }

  const lower = message.toLowerCase();
  const budget = extractBudgetRange(lower);

  const scored = products.map((p) => {
    let score = 0;
    const searchable = [
      p.name,
      p.brand_name,
      p.category_name,
      p.cpu,
      p.ram,
      p.storage,
      p.gpu,
      p.screen,
      p.desc,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (budget.max !== null) {
      if (p.price <= budget.max) score += 4;
      else score -= 4;
    }
    if (budget.min !== null) {
      if (p.price >= budget.min) score += 3;
      else score -= 2;
    }

    const keywords = [
      'gaming', 'game', 'đồ họa', 'render', '3d', 'văn phòng', 'sinh viên', 'học tập',
      'lập trình', 'code', 'ultrabook', 'mỏng nhẹ', 'pin', 'oled',
      'dell', 'asus', 'apple', 'macbook', 'lenovo', 'hp', 'acer',
      'rtx', 'i5', 'i7', 'm2', '16gb', '8gb', '1tb', '512gb',
    ];

    for (const kw of keywords) {
      if (lower.includes(kw) && searchable.includes(kw)) {
        score += 3;
      }
    }

    if ((lower.includes('lập trình') || lower.includes('code')) && (searchable.includes('16gb') || searchable.includes('m2'))) {
      score += 2;
    }
    if ((lower.includes('văn phòng') || lower.includes('sinh viên')) && p.price <= 25_000_000) {
      score += 2;
    }
    if ((lower.includes('gaming') || lower.includes('đồ họa')) && searchable.includes('rtx')) {
      score += 3;
    }

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score || a.product.price - b.product.price);
  const top = scored.slice(0, 3).map((item) => item.product);

  const lines = top.map(
    (p, idx) =>
      `${idx + 1}. **${p.name}** (${p.brand_name} - ${p.category_name}): Giá **${formatVnd(p.price)}** | CPU: ${p.cpu || 'N/A'} | RAM: ${p.ram || 'N/A'} | Ổ cứng: ${p.storage || 'N/A'} | GPU: ${p.gpu || 'N/A'} (Còn ${p.stock_quantity} máy).`
  );

  const reply =
    `Dựa trên nhu cầu "${message}" và các mẫu laptop đang sẵn hàng tại cửa hàng, mình gợi ý cho bạn các lựa chọn phù hợp sau:\n\n` +
    lines.join('\n') +
    '\n\nBạn có thể nhấn vào thẻ sản phẩm bên dưới để xem chi tiết thông số hoặc đặt mua ngay!';

  return {
    reply,
    recommendedIds: top.map((p) => p.id),
  };
};

// Gọi Google Gemini API với Context Injection từ bảng products.
const callGeminiApi = async (systemPrompt, history, message) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  for (const turn of history.slice(-6)) {
    if (turn && turn.content) {
      contents.push({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(turn.content) }],
      });
    }
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini API không trả về nội dung.');
  }

  return JSON.parse(rawText);
};

// Gọi OpenAI Chat Completions API với Context Injection từ bảng products.
const callOpenAiApi = async (systemPrompt, history, message) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const messages = [{ role: 'system', content: systemPrompt }];

  for (const turn of history.slice(-6)) {
    if (turn && turn.content) {
      messages.push({
        role: turn.role === 'assistant' ? 'assistant' : 'user',
        content: String(turn.content),
      });
    }
  }
  messages.push({ role: 'user', content: message });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error('OpenAI API không trả về nội dung.');
  }

  return JSON.parse(rawText);
};

// LẤY DANH SÁCH CÂU HỎI GỢI Ý NHANH (Quick Prompts)
const getSuggestions = (req, res) => {
  return res.status(200).json({
    success: true,
    suggestions: QUICK_PROMPTS,
  });
};

// GỬI CÂU HỎI TƯ VẤN LAPTOP ĐẾN CHATBOT AI
const askChatbot = async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || !String(message).trim()) {
      throw new AppError('Vui lòng nhập nội dung câu hỏi tư vấn.', 400);
    }

    const trimmedMessage = String(message).trim();
    if (trimmedMessage.length > 1000) {
      throw new AppError('Nội dung câu hỏi không được vượt quá 1000 ký tự.', 400);
    }

    const safeHistory = Array.isArray(history) ? history : [];

    // Truy vấn toàn bộ laptop đang kinh doanh và còn tồn kho từ MySQL
    const [rows] = await pool.query(
      `SELECT
         p.id, p.name, p.price, p.cpu, p.ram, p.storage, p.gpu, p.screen,
         p.\`desc\`, p.image_url, p.stock_quantity,
         b.name AS brand_name,
         c.name AS category_name
       FROM products p
       INNER JOIN brands b ON p.brand_id = b.id
       INNER JOIN categories c ON p.category_id = c.id
       WHERE p.is_active = TRUE AND p.stock_quantity > 0
       ORDER BY p.price ASC`
    );

    const catalog = rows.map((p) => ({
      ...p,
      price: Number(p.price),
      stock_quantity: Number(p.stock_quantity),
    }));

    const catalogContext = JSON.stringify(
      catalog.map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand_name,
        category: p.category_name,
        price_vnd: p.price,
        cpu: p.cpu,
        ram: p.ram,
        storage: p.storage,
        gpu: p.gpu,
        screen: p.screen,
        stock_quantity: p.stock_quantity,
      }))
    );

    const systemPrompt = `Bạn là trợ lý tư vấn bán laptop chuyên nghiệp của cửa hàng trực tuyến.
Chỉ tư vấn dựa trên danh sách laptop còn hàng thực tế sau đây (định dạng JSON):
${catalogContext}

Quy tắc bắt buộc:
1. Trả lời bằng tiếng Việt tự nhiên, súc tích, thân thiện và chính xác theo cấu hình/giá bán trong dữ liệu.
2. Không tự bịa ra sản phẩm không có trong danh sách. Nếu không có máy khớp hoàn toàn, gợi ý mẫu gần nhất và giải thích rõ.
3. Trả về ĐÚNG định dạng JSON: {"reply": "nội dung tư vấn", "recommended_ids": [danh sách id số nguyên các laptop được gợi ý tối đa 3 máy]}.`;

    const preferredProvider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
    let aiResult = null;
    let source = 'local_catalog';

    try {
      if (preferredProvider === 'openai' && process.env.OPENAI_API_KEY) {
        aiResult = await callOpenAiApi(systemPrompt, safeHistory, trimmedMessage);
        source = 'openai';
      } else if (process.env.GEMINI_API_KEY) {
        aiResult = await callGeminiApi(systemPrompt, safeHistory, trimmedMessage);
        source = 'gemini';
      } else if (process.env.OPENAI_API_KEY) {
        aiResult = await callOpenAiApi(systemPrompt, safeHistory, trimmedMessage);
        source = 'openai';
      }
    } catch (aiErr) {
      console.warn('[Chatbot AI Fallback]:', aiErr.message);
      aiResult = null;
      source = 'local_catalog';
    }

    let finalReply = '';
    let recommendedIds = [];

    if (aiResult && typeof aiResult.reply === 'string' && aiResult.reply.trim()) {
      finalReply = aiResult.reply.trim();
      if (Array.isArray(aiResult.recommended_ids)) {
        recommendedIds = aiResult.recommended_ids
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0);
      }
    } else {
      const fallback = buildCatalogFallbackReply(trimmedMessage, catalog);
      finalReply = fallback.reply;
      recommendedIds = fallback.recommendedIds;
    }

    const catalogMap = new Map(catalog.map((p) => [p.id, p]));
    const recommendedProducts = recommendedIds
      .map((id) => catalogMap.get(id))
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      source,
      reply: finalReply,
      recommended_products: recommendedProducts,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSuggestions,
  askChatbot,
};
