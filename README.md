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
4. Khung giải thích sau mỗi câu đúng 3 dòng: `signal_hint` [Dấu hiệu mặt chữ / âm thanh] ➔ `visual_rule` [Mẹo khoanh 3 giây: Thấy A ➔ Khoanh B] ➔ `trap_warning` [Bẫy cần tránh].
5. Các trường bị kiểm tra: `signal_hint`, `visual_rule`, `trap_warning`, `explanation`, nghĩa trong `data/survival_glossary.json`, và trong `rules_index.json`: `title`, `name`, `visual_rule`, `trap_warning`.
   Chạy `npm run check:grammar` trước khi đẩy dữ liệu; GitHub Actions cũng tự chạy và **chặn deploy** nếu vi phạm.

---

## 📁 Cấu trúc thư mục

```
TOEIC_Hack_Lab/
├── config/
│   └── app_config.json        # Cấu hình chung: 7 Part, 2 chế độ, link GitHub, plugin, blacklist
├── data/
│   ├── schema.json            # Khuôn mẫu bắt buộc cho file đề / câu hỏi
│   ├── cheatsheet.json       # Phao Thi Bỏ Túi: 30 chiêu nhìn là khoanh, liên kết về rule_code
│   ├── rules_index.json       # 100 mã mẹo rule_code phủ kín Part 1 ➔ 7
│   ├── survival_glossary.json # Từ điển chạm dịch Top 300+ từ khoá TOEIC
│   └── tests/
│       ├── tests_manifest.json   # Danh sách đề (nút Đồng bộ đọc file này)
│       └── practice_sample.json  # Bộ mẫu 7 câu (1 câu / Part)
├── src/
│   ├── main.jsx, App.jsx, index.css
│   ├── core/dataLoader.js     # Lớp đọc dữ liệu: GitHub Raw ➔ cache ➔ bản trong repo
│   ├── core/progressStore.js  # Nhật ký làm bài dùng chung cho các thuật toán V3.0
│   ├── core/session.js        # Ghép câu thành màn hình CBT + ghi kết quả
│   ├── engine/                # 2 thuật toán V5.0 + 4 thuật toán V4.0 Nước Rút + 7 thuật toán V3.0 + 4 thuật toán lõi
│   ├── ui/                    # Dashboard, EndlessDrill, TriagePlan, ExamFlow, PracticeHub, RuleBook, cbt/CbtRoom, cbt/AudioBar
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

## 🎯 V3.0 Pro Edition – 3 khu vực chính

| Khu vực | Cách chạy |
|---|---|
| **🖥 Phòng Thi Chuẩn Máy Tính IIG/ETS** | Ghép đề 200 câu (Question 1 ➔ 200), đồng hồ 120 phút, Cắm cờ, Bảng câu (Question Palette), Back / Next. Khoá mọi gợi ý tới khi **Nộp bài** ➔ bảng điểm Bayesian 990 + phân tích bẫy + Xem lại X-Ray. |
| **⚡ Luyện Phản Xạ X-Ray Theo Mẹo** | Cùng giao diện phòng thi. Chọn xong là mở transcript + tô X-Ray 3 màu (xanh / vàng / đỏ gạch) + soi bẫy + chấm phản xạ (thần tốc / còn chậm / sập bẫy). FSRS + MIRT tự chọn câu. |
| **⚡ Sổ Tay – Phao Thi Bỏ Túi** | 30 chiêu P1 ➔ P7: thấy gì ➔ khoanh gì, tỷ lệ trúng, bẫy cần gạch, bấm 1 chạm để luyện riêng chiêu đó. |

Quy tắc phòng thi (giống đề thật): Part 1 chỉ hiện tranh + âm thanh + 4 ô tròn A–D; Part 2 giấu cả câu hỏi lẫn đáp án; Part 3–4 hiện cả nhóm 3 câu, giấu transcript; Part 6–7 bài đọc 1 khung, nhóm câu hỏi 1 khung. Máy tính chia trái/phải, điện thoại chia trên/dưới, mỗi khung cuộn riêng.

## 🧠 7 thuật toán cấp cao V3.0 (`src/engine/`)

| File | Việc làm |
|---|---|
| `fsrsReflexScheduler.js` | FSRS-4.5 + Speed-Gating: lịch ôn từng câu, chấm theo mili-giây ➔ Phản xạ thần tốc / Đúng nhưng còn chậm / Sập bẫy |
| `mirtAdaptiveEngine.js` | MIRT 4 chiều kỹ năng (âm đuôi P1–2, ý chính P3–4, mặt chữ P5–6, quét từ khoá P7), chọn câu vừa sức |
| `trapProfiler.js` | Bóc 5 loại bẫy (lặp âm, đồng âm, sai đuôi từ, đổi thời gian, suy diễn ngoài bài) ➔ Luyện Kháng Thể Bẫy |
| `xrayTokenizer.js` | Tô 3 màu: xanh từ khoá chốt, vàng dấu hiệu mặt chữ / đuôi từ, đỏ gạch chữ bẫy |
| `dynamicPacingController.js` | Ngân sách 75 phút Reading, co thời gian khi chậm, nhắc Cắm cờ & đi tiếp |
| `neuralVoiceEngine.js` | Giọng US / UK / AU / CA, Nam / Nữ, tốc độ 0.85x · 1.0x · 1.15x |
| `bayesianScorePredictor.js` | Khoảng điểm 10–990 (Listening / Reading) + 3 mã mẹo "nút thắt cổ chai" |

## 🛟 V7.0 Zero-Base Survival Mode (cho người mất gốc 100%)

- **🔊 100 Âm Thanh Sống Còn** ngay trên Trang chủ: bảng [Từ tiếng Anh | Nghe ra âm Việt | Nghĩa ngắn], chạm dòng nào máy đọc chữ đó.
- **Đọc bồi kiểu Việt** (Viet-Sound, không dùng ký hiệu phiên âm quốc tế) cho mọi chữ phần Nghe: `data/viet_sound.json`.
- **Phần Nghe**: tốc độ 🐌 0.65x / 🐢 0.75x / 1.0x, 🔁 nghe lặp lại câu này, 🛟 Phao Cứu Sinh (tiếng Anh + đọc bồi + dịch nghĩa, tô vàng từ dễ nghe).
- **🆘 Cứu tôi câu này**: 3 nấc gợi ý (khoanh từ mỏ neo ➔ gạch còn 50/50 ➔ nghĩa từ khoá).
- **Chống Nản**: sai 2 câu liền ➔ tự chen 1 câu Part 5 siêu dễ, có lời động viên + gợi ý bật sẵn.
- Chi tiết kỹ thuật: `CLAUDE.md` mục 11.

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

## Bộ 4 thuật toán lõi (`src/engine/`, từ V2 – vẫn dùng)

Bật/tắt và chỉnh mọi thông số trong `config/app_config.json` ➔ mục `engine`.

| File | Việc làm |
|---|---|
| `xrayHighlighter.js` | Soi X-Ray: tô sáng `xray_keywords`, chữ sát chỗ trống `-------`, đuôi chữ khác nhau giữa các đáp án |
| `reflexTimer.js` | Speed-Gate: đếm ngược theo Part (`seconds_per_part`) ➔ hết giờ / chọn sai ➔ Soi Bẫy (mờ đáp án sai, hiện `visual_rule` + `trap_warning`) |
| `adaptiveScheduler.js` | Weakness Radar: lưu lịch sử theo `rule_code` (localStorage), điểm thành thạo 0–100% = đúng + nhanh ➔ đẩy mẹo yếu lên trước |
| `fullTestAssembler.js` | Ghép đề 200 câu theo ma trận P1:6 P2:25 P3:39 P4:30 P5:30 P6:16 P7:54, báo Part thiếu, điểm quy đổi thang 990, Top 5 mã mẹo mất điểm |
