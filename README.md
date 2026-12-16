# gdt-invoice-fetch

Agent Skill hướng dẫn AI viết phần mềm lấy **hoá đơn đầu vào** (hoá đơn mua vào) từ cổng [hoadondientu.gdt.gov.vn](https://hoadondientu.gdt.gov.vn).

Skill không tự tải hoá đơn. Sau khi cài, bạn nhờ agent dựng CLI, thư viện, job đồng bộ hoặc app. Agent đăng nhập bằng MST và mật khẩu cổng, lấy danh sách, chi tiết JSON và XML.

Trang giới thiệu: [hddt.dev/skill/hoa-don-dau-vao](https://hddt.dev/skill/hoa-don-dau-vao)

## Cài đặt

Tên thư mục phải trùng `name` trong `SKILL.md`: `gdt-invoice-fetch`.

**Cursor** — chép cả thư mục này vào một trong hai chỗ:

- Dự án: `.cursor/skills/gdt-invoice-fetch/`
- Máy: `~/.cursor/skills/gdt-invoice-fetch/`

**Claude Code** — chép vào `~/.claude/skills/gdt-invoice-fetch/` hoặc `.claude/skills/gdt-invoice-fetch/` của dự án.

**Claude** — nén thư mục `gdt-invoice-fetch` thành file ZIP (thư mục nằm ở cấp ngoài cùng), rồi tải ZIP lên phần Skills.

Giữ nguyên `SKILL.md`, `reference.md`, `examples.md` và `scripts/`.

## Nhờ agent viết phần mềm

Nói rõ ngôn ngữ, dạng phần mềm và khoảng ngày. Ví dụ:

- Viết CLI Python lấy hoá đơn mua vào từ 01/11/2026 đến 30/11/2026, gồm XML.
- Thêm job đồng bộ hoá đơn đầu vào vào app Go đang có, lưu file theo MST người bán, ký hiệu và số hoá đơn.
- Tạo thư viện TypeScript gọi cả hoá đơn thường và hoá đơn máy tính tiền.

Agent đọc `SKILL.md`, port captcha từ `scripts/solve-gdt-captcha.mjs` sang ngôn ngữ bạn chọn, và bám hợp đồng API trong `reference.md`.

Khi chạy phần mềm vừa tạo, cần MST, mật khẩu cổng hoá đơn điện tử, và máy gọi được cổng thuế. Không ghi mật khẩu hay token vào source hoặc log.

## Phần mềm làm được gì

1. Lấy captcha SVG và giải trong chính ngôn ngữ của app.
2. Đăng nhập, giữ token, đăng nhập lại khi token bị từ chối.
3. Lấy danh sách theo cửa sổ khoảng 30 ngày, từ cả nguồn hoá đơn thường và hoá đơn máy tính tiền, rồi gộp dòng trùng.
4. Tải chi tiết JSON và XML đúng nguồn của từng hoá đơn.

## Tệp trong gói

| Tệp | Vai trò |
|---|---|
| `SKILL.md` | Việc agent phải làm: thứ tự gọi cổng, captcha, gộp danh sách, lỗi |
| `reference.md` | Field, URL mẫu, cách tách XML, hàm captcha cần port |
| `examples.md` | Thư viện theo ngôn ngữ, bố cục module, test không cần mạng |
| `scripts/solve-gdt-captcha.mjs` | Bản mẫu giải captcha, chỉ dùng thư viện chuẩn Node.js 18 |
| `scripts/gdt-captcha-glyphs.json` | Bảng ký tự SVG, copy nguyên vào app |

Captcha không dùng OCR. App Node hoặc TypeScript có thể dùng hàm `solveSvgCaptcha` trong bản mẫu. Ngôn ngữ khác viết lại cùng thuật toán.
