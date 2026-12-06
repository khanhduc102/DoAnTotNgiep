const Anthropic = require('@anthropic-ai/sdk');

// Gọi Claude API (Anthropic) cho trợ lý tìm phòng (UC-23). Chỉ dùng để đổi câu người dùng gõ thành
// bộ lọc dạng JSON theo khuôn cố định (structured outputs); AI không tự viết câu trả lời cho người dùng.
// ANTHROPIC_API_KEY bỏ trống -> trợ lý tắt, bộ lọc thường vẫn chạy.
// ASSISTANT_MODEL: model dùng, mặc định Claude Haiku 5.5 (nhanh, rẻ, đủ cho việc trích bộ lọc).
const DEFAULT_MODEL = 'claude-haiku-5-5';
const REQUEST_TIMEOUT_MS = 20000;
const MAX_OUTPUT_TOKENS = 2000;

class ClaudeClient {
  constructor() {
    this.client = null;
    this.clientKey = null;
  }

  // Đọc biến môi trường mỗi lần gọi để đổi key/model chỉ cần khởi động lại, không phải sửa code
  get apiKey() {
    return (process.env.ANTHROPIC_API_KEY || '').trim();
  }

  get model() {
    return (process.env.ASSISTANT_MODEL || '').trim() || DEFAULT_MODEL;
  }

  isEnabled() {
    return this.apiKey !== '';
  }

  getClient() {
    if (!this.client || this.clientKey !== this.apiKey) {
      this.client = new Anthropic({ apiKey: this.apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
      this.clientKey = this.apiKey;
    }
    return this.client;
  }

  // Gửi một lượt hỏi, trả về object JSON đúng khuôn schema. Lỗi mạng, hết giờ, từ chối hoặc bị cắt giữa chừng -> ném lỗi.
  async extractJson({ system, content, schema }) {
    const response = await this.getClient().messages.create({
      model: this.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system,
      messages: [{ role: 'user', content }],
      // effort thấp: việc trích bộ lọc đơn giản, trả lời nhanh và tốn ít token
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    });
    if (response.stop_reason !== 'end_turn') {
      throw new Error(`Claude dừng bất thường (stop_reason: ${response.stop_reason})`);
    }
    const text = response.content.find((block) => block.type === 'text')?.text;
    if (!text) throw new Error('Claude không trả về nội dung');
    return JSON.parse(text);
  }

  // Dòng log khi khởi động server: trợ lý bật hay tắt (không in key)
  startupReport() {
    if (this.isEnabled()) {
      console.log(`[Trợ lý] Đã bật trợ lý tìm phòng, model ${this.model}`);
    } else {
      console.log('[Trợ lý] Chưa có ANTHROPIC_API_KEY: trợ lý tìm phòng tắt, bộ lọc thường vẫn chạy');
    }
  }
}

module.exports = new ClaudeClient();
