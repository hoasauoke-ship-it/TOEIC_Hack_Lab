# TOEIC Hack Lab – TOEIC MƯU MẸO CẤP TỐC

Web luyện TOEIC bằng **mẹo khoanh nhanh**, chạy mượt trên điện thoại và máy tính.
Kiến trúc **Plugin-based + Config-driven**: dữ liệu JSON tách rời hoàn toàn khỏi giao diện, đề mới được đồng bộ trực tiếp từ GitHub.

---

## ⛔ LUẬT BẤT BIẾN: ZERO-GRAMMAR

1. **Cấm 100% lý thuyết ngữ pháp hàn lâm.** Không bao giờ viết các chữ như: danh từ, động từ, tính từ, trạng từ, giới từ, liên từ, mệnh đề, chủ ngữ, tân ngữ, bị động, chủ động, thì hiện tại / quá khứ / hoàn thành / tiếp diễn, phân từ, nguyên mẫu... (danh sách đầy đủ: `config/app_config.json` ➔ `zero_grammar.blacklist`).
2. **Mọi giải thích chỉ dùng 3 công cụ:**
   - **Mặt chữ cụ thể:** `the ___ of`, `has ___`, `by + Mr. Kim`, `However`...
   - **Đuôi từ:** `-tion`, `-ment`, `-ness`, `-ly`, `-ive`, `-ful`, `-ed`, `-ing`...
   - **Mũi tên ➔:** dấu hiệu ➔ hành động ➔ đáp án.
3. Ví dụ đúng luật: `the / a / my + ___ + of ➔ chọn đuôi -tion / -ment / -ness`
   Ví dụ SAI luật: ~~"Sau mạo từ cần một danh từ"~~
4. Các trường bị kiểm tra: `visual_rule`, `trap_warning`, `explanation`, và trong `rules_index.json`: `title`, `name`, `visual_rule`, `trap_warning`.
   Chạy `npm run check:grammar` trước khi đẩy dữ liệu; GitHub Actions cũng tự chạy và **chặn deploy** nếu vi phạm.

---

## 📁 Cấu trúc thư mục

```
TOEIC_Hack_Lab/
├── config/
│   └── app_config.json        # Cấu hình chung: 7 Part, 2 chế độ, link GitHub, plugin, blacklist
├── data/
│   ├── schema.json            # Khuôn mẫu bắt buộc cho file đề / câu hỏi
│   ├── rules_index.json       # Danh mục mã mẹo rule_code theo Part 1 ➔ 7
│   └── tests/
│       ├── tests_manifest.json   # Danh sách đề (nút Đồng bộ đọc file này)
│       └── practice_sample.json  # Bộ mẫu 7 câu (1 câu / Part)
├── src/
│   ├── main.jsx, App.jsx, index.css
│   ├── core/dataLoader.js     # Lớp đọc dữ liệu: GitHub Raw ➔ cache ➔ bản trong repo
│   └── plugins/               # Module độc lập, bật/tắt trong config.plugins
│       ├── registry.js
│       ├── xray_engine.js         # Tô sáng xray_keywords
│       ├── spaced_repetition.js   # Câu sai quay lại sau 1 ➔ 3 ➔ 7 ngày
│       ├── speech_reader.js       # Đọc Part 1–4, tốc độ 0.75x / 0.95x, giọng nam / nữ
│       └── zero_grammar_guard.js  # Chặn lời giải chứa từ cấm
├── scripts/check_zero_grammar.mjs
├── .github/workflows/deploy-pages.yml
├── index.html, package.json, vite.config.js
└── README.md
```

## 🎯 Hai chế độ

| Chế độ | Cách chạy |
|---|---|
| **Cày Cụm Mẹo** | Chọn 1 `rule_code` ➔ làm liên tục các câu cùng mẹo, hiện mẹo + bẫy ngay sau mỗi câu |
| **Thi Full Đề 200 Câu** | Câu 1 ➔ 200 theo `question_number`; Part 3, 4, 6, 7 gom theo `group_id` (1 đoạn văn / hội thoại cho nhiều câu); chấm điểm cuối bài |

## ➕ Thêm đề mới (không cần sửa code)

1. Tạo file `data/tests/<TEST_ID>.json` đúng khuôn `data/schema.json`.
2. Mỗi câu gắn 1 `rule_code` có trong `data/rules_index.json`.
3. Thêm 1 dòng vào `data/tests/tests_manifest.json`.
4. `npm run check:grammar` ➔ đẩy lên GitHub ➔ trên web bấm **"Đồng bộ đề từ GitHub"**.

## 🚀 Chạy & triển khai

```bash
npm install
npm run dev        # mở http://localhost:5173 (thêm --host để mở bằng điện thoại cùng Wi-Fi)
npm run build
```

- **Vercel:** Import repo ➔ Framework: Vite ➔ Deploy (không cần chỉnh gì).
- **GitHub Pages:** Settings ➔ Pages ➔ Source: *GitHub Actions*. Mỗi lần đẩy lên `main` sẽ tự build và đăng.
- Đổi repo / tài khoản GitHub ➔ sửa `data_source.github_raw_base` trong `config/app_config.json`.

## Bộ 4 thuật toán lõi (`src/engine/`)

Bật/tắt và chỉnh mọi thông số trong `config/app_config.json` ➔ mục `engine`.

| File | Việc làm |
|---|---|
| `xrayHighlighter.js` | Soi X-Ray: tô sáng `xray_keywords`, chữ sát chỗ trống `-------`, đuôi chữ khác nhau giữa các đáp án |
| `reflexTimer.js` | Speed-Gate: đếm ngược theo Part (`seconds_per_part`) ➔ hết giờ / chọn sai ➔ Soi Bẫy (mờ đáp án sai, hiện `visual_rule` + `trap_warning`) |
| `adaptiveScheduler.js` | Weakness Radar: lưu lịch sử theo `rule_code` (localStorage), điểm thành thạo 0–100% = đúng + nhanh ➔ đẩy mẹo yếu lên trước |
| `fullTestAssembler.js` | Ghép đề 200 câu theo ma trận P1:6 P2:25 P3:39 P4:30 P5:30 P6:16 P7:54, báo Part thiếu, điểm quy đổi thang 990, Top 5 mã mẹo mất điểm |
