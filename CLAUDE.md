# ⛔ KHÔNG CẦN HIỂU — NHÌN LÀ KHOANH — CẤM NGỮ PHÁP TRÁ HÌNH

> **NGƯỜI DÙNG KHÔNG CẦN HIỂU TIẾNG ANH. THỨ DUY NHẤT CẦN LÀ NHÌN/NGHE DẤU HIỆU ➔ KHOANH HOẶC GẠCH NGAY.**

Luật này thắng mọi luật khác trong repo.

1. **Cấm mọi thuật ngữ ngữ pháp**: danh từ, động từ, tính từ, trạng từ, thì, bị động, cột 2/3...
2. **Cấm ngữ pháp trá hình**: "đứng sau a/an/the thì chọn...", "trước chỗ trống là từ chỉ vật...", "kẹp giữa 2 hành động...", mẹo nhìn đuôi chữ. Không bắt người dùng phân tích vị trí câu.
   Ngoại lệ duy nhất do chủ dự án chỉ định: `than ➔ chữ có “-er” / “more”`.
3. **Không giải thích tại sao đúng.** Thẻ chiêu chỉ có TÍN HIỆU và RA TAY. Khoanh xong chỉ tô màu + hiện tên chiêu 1 dòng.
4. **Tỷ lệ trên thẻ phải thật.** Mỗi chiêu có `basis`: `do` (đo, kèm số lượt), `mau_nho` (đo nhưng quá ít câu), `uoc_luong` (chưa đo), `cuu_gio`. Dưới 80% không được nằm ở 🔥 Kèo Chắc. Không bịa số.
5. **Tối đa 25 chiêu**, mỗi Part 3–4 chiêu + vài luật cứu giờ. Thêm chiêu mới ➔ phải bỏ chiêu yếu hơn.

`npm run check:grammar` quét từ cấm (`config/app_config.json ➔ zero_grammar.blacklist`), `npm run check:data` ép luật 4 và 5.

---

# Hướng dẫn làm việc trong repo TOEIC Hack Lab

Web phao mẹo TOEIC. Vite + React 19 + Tailwind 4, chạy tại https://hoasauoke-ship-it.github.io/TOEIC_Hack_Lab/ (GitHub Pages, tự deploy khi có commit mới trên `main`).
Chủ dự án thường làm việc **trên điện thoại**, muốn Claude tự làm, tự kiểm tra rồi đẩy thẳng lên `main` mà **không hỏi lại**. Mọi chữ trên giao diện viết bằng tiếng Việt.

## 1. Cấu trúc

| Đường dẫn | Vai trò |
|---|---|
| `data/cheat_sheet.json` | 25 chiêu: `parts`, `group` (`keo_chac` / `bi_qua`), `sense` (`nghe` / `thay`), `signal`, `acts[]` (`khoanh` / `gach`), `rate`, `basis`, `name` (1 dòng hiện sau khi khoanh). |
| `data/tests/*.json` | Câu luyện, khuôn ở `data/schema.json`. Mỗi câu gắn 1 `trick_id`, `signal[]` = chữ tô vàng, `gach[]` = đáp án bị chiêu gạch (tô đỏ). |
| `data/viet_sound.json` | Đọc bồi kiểu Việt. Thêm câu Nghe mới ➔ `pip install cmudict` rồi `python scripts/tools/build_viet_sound.py`. Sửa tay ở `scripts/tools/viet_sound_manual.json`. |
| `config/app_config.json` | Phiên bản, tốc độ đọc, mặc định đồng hồ / tự nhảy câu, từ cấm, danh sách đề (`test_sets`, do `npm run register` sinh). |
| `src/core/data.js` | Lớp đọc dữ liệu duy nhất. Dữ liệu đóng gói trong bản build, không cache riêng trên máy. |
| `src/core/voice.js` | Giọng đọc của máy (Web Speech API). |
| `src/core/docBoi.js` | Đổi câu tiếng Anh thành chữ đọc bồi. |
| `src/ui/` | `CheatSheet` + `TrickCard` (Tab 1), `TryTrick` (Thử ngay 3 câu), `Drill` (Tab 2), `Runner` + `Unit` (khung chạy câu dùng chung). |
| `archive/v8/` | Kho 100 quy tắc, đề và hướng dẫn cũ. App **không** dùng. Lời giải trong đó phạm luật mới, đừng chép lại. |

## 2. Giao diện

- Đúng **2 tab** cố định ở đáy: `⚡ Sổ Tay Phao Mẹo` và `🔥 Luyện Mẹo Nhanh`. Không thêm màn thống kê, điểm dự báo, lịch ôn.
- Nền tối, chữ to, ưu tiên iPhone dọc 390×844 rồi tới PC. Nút cao ≥ 48px, không cuộn ngang.
- Đồng hồ và tự nhảy câu mặc định TẮT.
- Phần Nghe luôn có nút 0.65x và nút Đọc bồi. Part 1 và 2 giấu chữ đáp án tới khi khoanh.
- **iPhone Safari**: `speak()` phải chạy ngay trong `onClick`. Không `await`, không `setTimeout`, không tự phát khi mở màn.
- Part 1 bắt buộc có tranh ở `public/images/part1/`.
- Tên class cũng bị quét từ cấm (vd `object-contain`) ➔ dùng `style`.

## 3. Thêm câu luyện / chiêu mới

1. Chọn chiêu trong `cheat_sheet.json`. Câu không trúng chiêu nào ➔ không nạp.
2. Viết câu theo `data/schema.json`. **Tự soạn**, không chép đề ETS / Hacker vào repo công khai này.
3. `gach` không bao giờ chứa đáp án đúng. Chữ trong `signal` phải có thật trong câu, đáp án, bài hoặc bảng.
4. Câu Part 1–4 ➔ chạy lại script đọc bồi.
5. `npm run verify` rồi `npm run build`, sạch mới commit và push `main`. Lời commit tiếng Việt, ngắn.
6. Đổi cấu trúc hoặc giao diện lớn ➔ tăng `version` trong `config/app_config.json` và `package.json`.

## 4. Kiểm tra tự động

GitHub Actions chạy `register ➔ check:data ➔ check:grammar ➔ build ➔ deploy` cho mỗi push lên `main`. Lỗi bước nào thì dừng, web giữ bản cũ. Git hook `.githooks/pre-commit` chạy 3 bước đầu trên máy.

## 5. Lệnh

```
npm run dev       # chạy thử
npm run verify    # register + check:data + check:grammar
npm run build
npm run icons     # vẽ lại icon app
```
