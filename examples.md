# Khung phần mềm

Dùng khi tạo dự án mới hoặc thêm module vào app có sẵn. Giữ các hàm thuần tách khỏi HTTP để test không cần mạng.

## Thư viện

Captcha không thêm thư viện. Các việc còn lại dùng một thư viện mặc định của ngôn ngữ đó. Project đã có thư viện tương đương thì dùng lại.

| Việc | Node / TypeScript | Python | Go | C# | PHP | Java |
|---|---|---|---|---|---|---|
| HTTP | `fetch` | `httpx` | `net/http` | `HttpClient` | cURL | `java.net.http` |
| ZIP | `fflate` | `zipfile` | `archive/zip` | `ZipArchive` | `ZipArchive` | `ZipInputStream` |
| Captcha | port `solve-gdt-captcha.mjs` | cùng thuật toán | cùng thuật toán | cùng thuật toán | cùng thuật toán | cùng thuật toán |

Glyph JSON nằm cạnh module captcha. Node/TypeScript import `solveSvgCaptcha` từ bản mẫu, hoặc chép hàm sang module app. Ngôn ngữ khác viết module `captcha` theo bảng hàm trong [reference.md](reference.md).

## Thư mục

```
src/gdt/          # hoặc package tương đương
  captcha.*       # solveSvgCaptcha + gọi GET /api/captcha
  client.*        # header, login, GET có Bearer
  purchase.*      # cửa sổ ngày, hai nguồn, gộp, detail, xml
  xml.*           # extractInvoiceXml
gdt-captcha-glyphs.json
```

## Hàm cần có

```ts
type InvoiceSource = "query" | "sco-query";

type DateWindow = { from: string; to: string }; // DD/MM/YYYY

type PurchaseRow = Record<string, unknown> & {
  source: InvoiceSource;
  nbmst?: string;
  khmshdon?: string;
  khhdon?: string;
  shdon?: string | number;
  tdlap?: string;
  ttxly?: number;
  id?: string;
};

function splitDateWindows(from: string, to: string, windowDays = 30): DateWindow[]

function mergePurchaseRows(queryRows: PurchaseRow[], scoRows: PurchaseRow[]): PurchaseRow[]

function resolveInvoiceSource(row: PurchaseRow): InvoiceSource

function invoiceFileStem(row: PurchaseRow): string

function extractInvoiceXml(body: Uint8Array, contentType: string): string
```

`fetchPurchaseInvoices` nhận `{ from, to, outDir, includeDetail = true, includeXml = true, pageSize = 50 }` và trả object cùng dạng `report.json`.

CLI:

```bash
GDT_USERNAME="<MST>" GDT_PASSWORD="<mật khẩu cổng>" \
  npm run fetch -- --from 01/11/2026 --to 30/11/2026 --out ./data
```

`--no-detail` và `--no-xml` tắt từng nhánh. Mặc định ghi cả hai.

## Việc test không cần mạng

`splitDateWindows("01/11/2026", "31/12/2026")` → `01/11/2026`–`30/11/2026`, `01/12/2026`–`30/12/2026`, rồi `31/12/2026`–`31/12/2026`.

`mergePurchaseRows`: cùng `id` ở cả hai nguồn thì còn một dòng `source: "query"`. Dòng chỉ nằm ở `sco-query` giữ `source: "sco-query"`.

`resolveInvoiceSource`: `source: "sco-query"` hoặc `ttxly: 8` ra `sco-query`. Dòng `query` với `ttxly` khác 8 ra `query`.

`extractInvoiceXml`: ZIP có `invoice.xml` chứa `<HDon` và `view.html` thì trả nội dung file XML. Body text bắt đầu bằng `<HDon` thì trả nguyên body.

## Gắn vào app có sẵn

Thêm module `gdt/` và lệnh CLI hoặc job. Đừng đổi pipeline để đi qua API hddt.dev. Skill lập hoá đơn của hddt.dev là luồng khác.

App web: form khoảng ngày gọi server; server giữ MST và mật khẩu trong bộ nhớ tiến trình hoặc biến môi trường, rồi gọi `fetchPurchaseInvoices`. File kết quả nằm ở thư mục `out` trên server hoặc được tải về theo yêu cầu user.
