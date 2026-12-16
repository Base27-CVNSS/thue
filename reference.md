# Hợp đồng cổng hoá đơn mua vào

Base: `https://hoadondientu.gdt.gov.vn`

## Captcha

Bản mẫu: `scripts/solve-gdt-captcha.mjs`. Bảng chữ: `scripts/gdt-captcha-glyphs.json`.

Không có dependency npm. Khi port, HTTP và JSON dùng thư viện chuẩn của ngôn ngữ đích. Logic khớp chữ viết lại từ năm hàm trong bản mẫu.

Glyph:

```json
{ "char": "A", "w": 32.54, "h": 29.43, "sig": "MLLQLL..." }
```

`sig` trùng nhau thì phân biệt bằng `w` và `h`. Thiếu `sig` trong bảng nghĩa là font captcha đã đổi: trả lỗi, không suy ký tự.

Hàm cần có sau khi port:

| Hàm mẫu | Việc |
|---|---|
| `extractCaptchaCharPaths(svg)` | Các `d` của `<path>` không có `stroke` |
| `pathSignature(d)` | Chỉ giữ chữ cái |
| `pathBounds(d)` | Cặp số thô → `{ minX, minY, w, h }` |
| `matchGlyph(d)` | `sig`, rồi khoảng cách `|Δw| + |Δh|` |
| `solveSvgCaptcha(svg)` | Ghép chữ theo `minX`, hoặc `null` |
| `collectSetCookie` | `name=value` của từng `Set-Cookie`, nối `"; "` |

CLI của bản mẫu, để đối chiếu khi còn ở Node:

```bash
node scripts/solve-gdt-captcha.mjs
node scripts/solve-gdt-captcha.mjs --retries 4
node scripts/solve-gdt-captcha.mjs --svg captcha.svg --key <ckey>
```

stdout một dòng:

```json
{ "ok": true, "ckey": "...", "cvalue": "...", "cookie": "..." }
```

`cookie` gửi nguyên vào header `Cookie` của request dùng `ckey` đó.

## Đăng nhập

`POST /api/security-taxpayer/authenticate`

```json
{
  "username": "<MST>",
  "password": "<mật khẩu cổng>",
  "cvalue": "<cvalue>",
  "ckey": "<ckey>"
}
```

Thành công: `{ "token": "<jwt>" }`.

## Ví dụ danh sách `query`

```
GET /api/query/invoices/purchase?sort=tdlap%3Adesc&size=50&search=tdlap%3Dge%3D01%2F11%2F2026T00%3A00%3A00%3Btdlap%3Dle%3D30%2F11%2F2026T23%3A59%3A59
Authorization: Bearer <token>
end-point: /tra-cuu/tra-cuu-hoa-don
action: T%C3%ACm%20ki%E1%BA%BFm%20(h%C3%B3a%20%C4%91%C6%A1n%20mua%20v%C3%A0o)
accept-language: vi
```

Chuỗi `search` trước khi encode:

```
tdlap=ge=01/11/2026T00:00:00;tdlap=le=30/11/2026T23:59:59
```

Trang sau thêm `state` bằng đúng chuỗi response trước. Response:

```json
{ "datas": [], "total": 0, "state": "", "time": 0 }
```

## Ví dụ danh sách `sco-query`

Path `/api/sco-query/invoices/purchase`, cùng query với `query`, cộng `ckey`, `cvalue`, và Cookie của lần captcha vừa lấy cho request này. Hết một request (kể cả một trang) thì captcha đó hết hiệu lực.

## Field danh sách (`datas[]`)

| Field | Ý nghĩa |
|---|---|
| `id` | id dòng trên cổng |
| `nbmst` | MST người bán |
| `nbten` | tên người bán |
| `khmshdon` | ký hiệu mẫu số |
| `khhdon` | ký hiệu hoá đơn |
| `shdon` | số hoá đơn |
| `tdlap` | ngày lập (ISO) |
| `tlhdon` / `thdon` | loại / tên hoá đơn |
| `tgtcthue` | tổng tiền chưa thuế |
| `tgtthue` | tổng tiền thuế |
| `ttcktmai` | chiết khấu thương mại |
| `tgtphi` | tổng phí |
| `tgtttbso` | tổng thanh toán |
| `dvtte` | đơn vị tiền tệ |
| `ttxly` | mã kết quả xử lý; `8` = hoá đơn máy tính tiền |
| `tchat` | tính chất hoá đơn |
| `thtttoan` | hình thức thanh toán |
| `mhdon` | mã tra cứu / mã CQT |

Phần mềm giữ nguyên các field cổng trả về, và thêm `source`: `query` hoặc `sco-query`.

## Field chi tiết

Response là một object, không phải mảng.

Định danh: `khmshdon`, `khhdon`, `shdon`, `tdlap`, `thdon`, `tlhdon`, `dvtte`, `thtttoan`, `mhdon`.

Người bán: `nbten`, `nbmst`, `nbdchi`, `nbsdthoai`, `nbdctdtu`, `nbtnhang`, `nbstkhoan`, chữ ký `nbcks` (JSON chuỗi có `Subject`, `SigningTime`).

Người mua: `nmten`, `nmtnmua`, `nmmst`, `nmdchi`, `nmsdthoai`, `nmdctdtu`, `nmtnhang`, `nmstkhoan`.

Dòng hàng `hdhhdvu[]`: `stt`, `ten`, `dvtinh`, `sluong`, `dgia`, `thtien`, `tsuat`, `ltsuat`, `tthue`.

Thuế suất tổng hợp: `thttltsuat[]` (`tsuat`).

Tổng: `tgtcthue`, `tgtthue`, `tgtttbso`, `tgtttbchu`.

## Tách XML

Đi theo thứ tự, dừng ở bước ra được XML:

1. Content-Type có `zip`, hoặc byte đầu là `PK`: giải nén. Bỏ entry `.html` và `.pdf`. Trong các entry `.xml`, ưu tiên body chứa `<HDon`, rồi `<DLHDon`, rồi `<TDiep`, rồi `<TTChung`. Không tag nào khớp thì lấy entry `.xml` đầu tiên.
2. Body là JSON: duyệt giá trị chuỗi. Chuỗi chứa một trong các tag trên thì dùng chuỗi đó. Chuỗi base64 giải ra các tag đó thì dùng bản đã giải.
3. Body dạng text chứa một trong các tag thì dùng cả body.
4. Không ra XML: đánh dấu hoá đơn lỗi trong `report.json`, tiếp tục hoá đơn sau.

## `report.json`

```json
{
  "from": "01/11/2026",
  "to": "30/11/2026",
  "windows": [{ "from": "01/11/2026", "to": "30/11/2026" }],
  "queryRows": 0,
  "scoRows": 0,
  "mergedRows": 0,
  "detailOk": 0,
  "detailFailed": 0,
  "xmlOk": 0,
  "xmlFailed": 0,
  "skipped": [{ "key": "0100000000|_KH_|1", "reason": "missing khmshdon" }],
  "warnings": []
}
```

Không đưa token, mật khẩu, cookie, `ckey`, hay `cvalue` vào report.

## Checkpoint đồng bộ

```json
{ "completedThrough": "30/11/2026" }
```

`completedThrough` là ngày cuối của cửa sổ đã ghi xong toàn bộ trang và file. Job sau lấy từ ngày kế tiếp đến hôm nay, rồi cắt cửa sổ 30 ngày.
