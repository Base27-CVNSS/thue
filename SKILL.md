---
name: gdt-invoice-fetch
description: >-
  Guides an agent to build apps, CLIs, libraries, or sync jobs that download
  Vietnam GDT purchase e-invoices (hoá đơn đầu vào, hoá đơn mua vào) from
  hoadondientu.gdt.gov.vn: taxpayer login, captcha, query and sco-query lists,
  detail JSON, and XML. Use when the user asks to create, scaffold, or extend
  software that lấy hoá đơn đầu vào, đồng bộ hoá đơn mua vào, tải XML hoá đơn
  từ cổng thuế, or calls the GDT purchase-invoice APIs.
license: Proprietary. Dùng kèm dịch vụ hddt.dev.
compatibility: Phần mềm phải gọi được https://hoadondientu.gdt.gov.vn. Captcha viết cùng ngôn ngữ với app, theo script mẫu Node.js (không thư viện OCR). Tài khoản là MST và mật khẩu cổng hoá đơn điện tử do người vận hành cung cấp.
metadata:
  author: hddt.dev
  version: "1.0.0"
  homepage: https://hddt.dev/skill/hoa-don-dau-vao
---

# Dựng phần mềm lấy hoá đơn đầu vào

Hoá đơn đầu vào trong skill này là hoá đơn mua vào trên cổng `https://hoadondientu.gdt.gov.vn`. Phần mềm đăng nhập bằng MST và mật khẩu cổng của người vận hành, lấy danh sách, rồi tải chi tiết JSON và XML.

Đọc [reference.md](reference.md) trước khi viết request. Đọc [examples.md](examples.md) khi chọn thư viện và bố cục thư mục. Trước khi viết captcha, đọc `scripts/solve-gdt-captcha.mjs`.

Skill này hướng dẫn **viết phần mềm**. Cổng thuế không có SDK. Viết client bằng ngôn ngữ user yêu cầu, bám path, header, và thứ tự bên dưới.

## Việc cần làm trước khi viết code

1. Xác định đích: script một lần, CLI, thư viện, job đồng bộ, hay app có giao diện. User không nói thì làm **thư viện + CLI ghi file**.
2. Viết toàn bộ client, kể cả captcha, bằng ngôn ngữ user chỉ định. User không chọn thì theo ngôn ngữ repo đích. Repo trống thì TypeScript trên Node.js 18+.
3. Đọc mục Captcha và script mẫu, rồi port thuật toán. Không nhúng tiến trình Node vào app Python, Go, C#, Java, hay PHP.
4. Hỏi thêm chỉ khi thiếu phạm vi dữ liệu hoặc nơi lưu kết quả. Thiếu thông tin thì mặc định: danh sách + chi tiết JSON + XML, ghi ra thư mục.

Phần mềm chỉ dùng tài khoản cổng mà người vận hành đưa cho phiên đó. MST và mật khẩu lấy từ biến môi trường hoặc hộp thoại nhập. Không ghi vào source, fixture, log, báo cáo, hay commit.

## Pipeline bắt buộc

```
captcha → đăng nhập → token
với mỗi cửa sổ ngày:
  phân trang query
  captcha mới cho từng request sco-query → phân trang sco-query
  gộp hai nguồn
với mỗi dòng hợp lệ:
  chi tiết JSON và/hoặc XML đúng nguồn của dòng
ghi list, detail, xml, report
```

Base URL: `https://hoadondientu.gdt.gov.vn`.

| Bước | Method và path | Captcha |
|---|---|---|
| Captcha | `GET /api/captcha` | Giải SVG trong process, trả `ckey`, `cvalue`, `cookie` |
| Đăng nhập | `POST /api/security-taxpayer/authenticate` | Body `username`, `password`, `cvalue`, `ckey`. Cookie của đúng lần captcha đó |
| Danh sách thường | `GET /api/query/invoices/purchase` | Không |
| Danh sách máy tính tiền | `GET /api/sco-query/invoices/purchase` | Captcha mới **mỗi request**, kể cả từng trang |
| Chi tiết | `GET /api/query/invoices/detail` hoặc `GET /api/sco-query/invoices/detail` | Không |
| XML | `GET /api/query/invoices/export-xml` hoặc `GET /api/sco-query/invoices/export-xml` | Không |

Login thành công trả `{ token }`. Gửi `Authorization: Bearer <token>` cho mọi gọi sau login. Token dùng khoảng 24 giờ. `401` hoặc `403` thì đăng nhập lại một lần rồi gọi lại request đó. Lần thứ hai vẫn `401`/`403` thì dừng job.

Body đăng nhập:

```json
{
  "username": "<MST>",
  "password": "<mật khẩu cổng>",
  "cvalue": "<captcha>",
  "ckey": "<key>"
}
```

## Header

Mỗi request có `request-id` là UUID mới.

Captcha và đăng nhập:

```
accept: application/json, text/plain, */*
end-point: /
Origin: https://hoadondientu.gdt.gov.vn
Referer: https://hoadondientu.gdt.gov.vn/
```

Danh sách, chi tiết, XML đổi `end-point` thành `/tra-cuu/tra-cuu-hoa-don` và thêm `accept-language: vi` cùng Bearer token.

Riêng danh sách thêm header `action` với giá trị URL-encode của `Tìm kiếm (hóa đơn mua vào)`.

XML dùng `accept: application/zip,application/xml,text/xml,*/*`.

Cookie của captcha chỉ đi kèm request dùng đúng `ckey` đó: đăng nhập, hoặc đúng một lần `sco-query`.

## Captcha

Viết hàm giải trong ngôn ngữ của app. Bản mẫu để đọc và port là [scripts/solve-gdt-captcha.mjs](scripts/solve-gdt-captcha.mjs).

Captcha **không dùng thư viện**. Không dùng OCR, Tesseract, dịch vụ giải captcha, hay parser SVG. Bản mẫu chỉ dùng thư viện chuẩn Node.js 18: `fetch`, `node:fs`, `node:path`, `node:url`, `crypto.randomUUID`.

Copy nguyên [scripts/gdt-captcha-glyphs.json](scripts/gdt-captcha-glyphs.json) vào project. Mọi ngôn ngữ dùng cùng file. Mỗi phần tử là `{ char, w, h, sig }`.

Port đúng các bước của bản mẫu:

1. `GET /api/captcha` trả `{ key, content }`. `content` là SVG. `ckey` là `key`.
2. Cookie: mỗi `Set-Cookie` chỉ lấy `name=value` (cắt tại dấu `;` đầu tiên), nối bằng `"; "`.
3. Lấy mọi thẻ `<path>` không có thuộc tính `stroke`. Path có `stroke` là nét nhiễu, bỏ. Đọc thuộc tính `d`.
4. `sig` là các chữ `A–Z` và `a–z` trong `d`. Bỏ số, dấu, khoảng trắng.
5. Bounds: tách mọi số trong `d`, ghép lần lượt thành cặp `(x, y)`. `w = maxX - minX`, `h = maxY - minY`. Đo theo cách này. Đừng diễn giải lệnh SVG (`C`, `Q`, `A`…), vì bảng glyph được đo bằng cặp số thô.
6. Tìm glyph có cùng `sig`. Một glyph thì lấy `char`. Nhiều glyph thì chọn glyph có `|glyph.w - w| + |glyph.h - h|` nhỏ nhất.
7. Một path không đo được hoặc không khớp glyph thì cả captcha thất bại. Lấy captcha mới.
8. Sắp ký tự theo `minX` tăng dần rồi nối thành `cvalue`.

Node hoặc TypeScript: đưa `solveSvgCaptcha` vào module của app. File mẫu là CLI khi chạy trực tiếp và export hàm khi được import. Ngôn ngữ khác: viết lại `extractCaptchaCharPaths`, `pathSignature`, `pathBounds`, `matchGlyph`, `solveSvgCaptcha`.

Thử tối đa 4 lần (`DEFAULT_RETRIES` trong bản mẫu). Hết 4 lần vẫn không ra chữ thì dừng và báo SVG captcha của cổng đã đổi, đừng đoán ký tự.

Một lần giải thành công trả `{ ckey, cvalue, cookie }` cho đúng một request.

## Danh sách

Gọi **cả hai** nguồn. Query string:

- `sort=tdlap:desc`
- `size`: mặc định 50, tối đa 100
- `search=tdlap=ge=<DD/MM/YYYY>T00:00:00;tdlap=le=<DD/MM/YYYY>T23:59:59`
- trang sau: `state=<cursor nguyên văn từ response>`
- `sco-query` thêm `ckey` và `cvalue`

Dựng `search` rồi encode bằng `URLSearchParams` (hoặc tương đương). Ngày trong `search` là `DD/MM/YYYY`.

Response: `{ datas, total, state, time }`. `state` rỗng, null, hoặc trùng `state` vừa gửi thì hết trang.

Khoảng ngày dài cắt thành cửa sổ **tối đa 30 ngày lịch**, inclusive, nối tiếp, không chồng. `01/11/2026`–`31/12/2026` thành `01/11`–`30/11`, `01/12`–`30/12`, và `31/12`–`31/12`.

Chỉ thêm `ttxly==5`, `ttxly==6`, hoặc `ttxly==8` vào `search` (nối bằng `;`) khi user yêu cầu lọc. Mặc định không lọc. `ttxly == 8` là hoá đơn máy tính tiền.

### Gộp

1. Khoá dòng: `id` nếu có, không thì `nbmst|khmshdon|khhdon|shdon|tdlap`.
2. Trùng khoá thì giữ bản `query` và gắn `source: "query"`.
3. Dòng chỉ có ở `sco-query` gắn `source: "sco-query"`.
4. `sco-query` lỗi khác `401`/`403`: giữ danh sách `query`, ghi cảnh báo vào report. Hoá đơn máy tính tiền có thể thiếu.
5. Sắp `tdlap` giảm dần; dòng không có `tdlap` xuống cuối.

Dòng đưa vào danh sách cần `nbmst`, `khhdon`, `shdon`. Chi tiết và XML cần thêm `khmshdon`. Thiếu `khmshdon` thì vẫn giữ trong danh sách, bỏ qua file chi tiết/XML, ghi vào report.

### Chọn nguồn chi tiết và XML

```
source == "sco-query" hoặc ttxly == 8  →  /api/sco-query/...
ngược lại                               →  /api/query/...
```

Query detail/XML: `nbmst`, `khmshdon`, `khhdon`, `shdon`.

## XML

Cổng có thể trả ZIP (thường kèm HTML), XML thuần, hoặc JSON bọc chuỗi XML / base64. Lấy nội dung có `HDon`, `DLHDon`, `TDiep`, hoặc `TTChung`. Bỏ `.html` và `.pdf`. Quy tắc giải nằm trong [reference.md](reference.md).

Tên file: `{nbmst}_{khhdon}_{shdon}` sau khi đổi `/` và `\` trong `khhdon` thành `_`.

## Lỗi và giới hạn gọi

| Hiện tượng | Cách xử lý |
|---|---|
| Giải SVG thất bại | Lấy captcha mới, tối đa 4 lần. Vẫn thất bại thì dừng, báo SVG captcha đổi |
| Login không có `token`, nội dung cho thấy sai MST, sai mật khẩu, hoặc tài khoản khoá | Dừng. Không thử lại |
| Login không có `token` còn lại | Captcha mới, tối đa 3 lần |
| `401` / `403` sau khi đã có token | Đăng nhập lại một lần, gọi lại đúng request |
| `429` hoặc `5xx` | Chờ rồi thử lại request đó tối đa 3 lần (1s, 2s, 4s) |
| Detail hoặc XML một hoá đơn lỗi | Ghi report, làm tiếp các hoá đơn khác |
| `sco-query` lỗi sau khi đã đăng nhập lại | Giữ phần `query`, ghi cảnh báo |

Timeout mỗi request: 60 giây. Danh sách gọi tuần tự. Chi tiết và XML tối đa 3 request song song. Ghi đè file theo cùng khoá hoá đơn để chạy lại một cửa sổ an toàn.

Job đồng bộ lưu mốc là **ngày cuối của cửa sổ đã xong**. Cửa sổ dở thì chạy lại từ đầu cửa sổ đó.

## Hình thức phần mềm

- **CLI / script:** `fetch --from DD/MM/YYYY --to DD/MM/YYYY --out <thư mục>`. Biến môi trường `GDT_USERNAME` (MST) và `GDT_PASSWORD`.
- **Thư viện:** một hàm `fetchPurchaseInvoices` chạy cùng pipeline. CLI chỉ là lớp mỏng.
- **Job định kỳ:** cùng hàm, thêm file checkpoint.
- **App có giao diện:** gọi cổng từ tiến trình server hoặc máy người dùng. Mật khẩu cổng ở bộ nhớ phiên hoặc biến môi trường của tiến trình đó.

Mặc định thư mục kết quả:

```
<out>/
  list.json
  details/{nbmst}_{khhdon}_{shdon}.json
  xml/{nbmst}_{khhdon}_{shdon}.xml
  report.json
```

`report.json` gồm số cửa sổ, số dòng từng nguồn, số dòng sau gộp, số detail/XML thành công và lỗi, dòng bị bỏ, và cảnh báo `sco-query`.

Chi tiết field, ví dụ URL, và cách mở XML: [reference.md](reference.md). Khung file và test thuần: [examples.md](examples.md).

## Xong việc khi

- Client dùng đúng path và header ở trên, gồm cả hai nguồn danh sách.
- Captcha nằm trong process, cùng ngôn ngữ với app, port từ `scripts/solve-gdt-captcha.mjs`. Mỗi lần `sco-query` dùng một captcha mới.
- Sai mật khẩu hoặc tài khoản khoá thì dừng; log không chứa mật khẩu hay token.
- Có test không mạng cho cắt cửa sổ ngày, gộp trùng, chọn nguồn, và tách XML khỏi ZIP.
- User chưa đưa tài khoản thì chưa gọi cổng. Có tài khoản và user yêu cầu chạy thử thì chạy một cửa sổ ngắn trước khi lấy cả tháng.
