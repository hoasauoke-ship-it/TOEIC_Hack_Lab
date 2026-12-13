# CLAUDE.md – Hướng dẫn cho Claude khi làm việc trong repo TOEIC Hack Lab

Web học mẹo TOEIC "TOEIC MƯU MẸO CẤP TỐC". Vite + React 19 + Tailwind 4, chạy tại
https://hoasauoke-ship-it.github.io/TOEIC_Hack_Lab/ (GitHub Pages, tự deploy khi có commit mới trên `main`).
Chủ dự án thường làm việc **trên điện thoại**: dán dữ liệu đề mới vào chat và muốn Claude tự xếp đúng chỗ,
tự kiểm tra, rồi đẩy thẳng lên web mà **không hỏi lại**. Mọi chữ trên giao diện và mọi lời giải viết bằng tiếng Việt.

## 1. Cấu trúc thư mục

| Đường dẫn | Vai trò |
|---|---|
| `config/app_config.json` | Toàn bộ cấu hình: giao diện, nhãn chữ (`labels`), chế độ học (`modes`), thuật toán (`engine`), danh sách từ cấm (`zero_grammar.blacklist`), danh sách bộ đề (`test_sets`), đường dẫn GitHub Raw (`data_source`). Đổi hành vi app ➔ sửa ở đây trước, hạn chế sửa code. |
| `data/rules_index.json` | Kho 42 mã mẹo (`P1-01` … `P7-05`): `parts[] ➔ rules[] { rule_code, name, visual_rule, trap_warning }`. Mỗi câu hỏi phải trỏ tới 1 `rule_code` có ở đây. |
| `data/schema.json` | Khuôn bắt buộc cho mọi file đề (JSON Schema 2020-12). Đọc file này trước khi soạn đề. |
| `data/tests/*.json` | Mỗi file = 1 bộ đề (`type: "full_test"` hoặc `"rule_drill"`). |
| `data/tests/tests_manifest.json` | Danh sách đề cho nút "Đồng bộ đề từ GitHub". **Không sửa tay** – do `npm run register` sinh ra. |
| `src/engine/` | 4 thuật toán lõi: `xrayHighlighter`, `reflexTimer` (Speed-Gate), `adaptiveScheduler` (Weakness Radar), `fullTestAssembler` (ghép đề 200 câu + quy đổi điểm). Bật/tắt và chỉnh số trong `config.engine`. |
| `src/plugins/` | Module cắm thêm (`spaced_repetition`, `speech_reader`, `xray_engine`, `zero_grammar_guard`), khai báo trong `config.plugins`. |
| `src/core/dataLoader.js` | Lớp đọc dữ liệu duy nhất (GitHub Raw ➔ cache ➔ bản đóng gói). UI không đọc JSON trực tiếp. |
| `src/ui/` | Giao diện: `DrillMode` (Cày Cụm Mẹo), `FullTestMode` (Thi Full 200 câu), `QuestionCard`, `Layout` (khung điện thoại: thanh trên cố định, khung đọc + khung đáp án cuộn riêng, hướng dẫn cài app). |
| `public/` | `manifest.webmanifest`, `sw.js`, `icons/` (PWA). Icon vẽ lại bằng `npm run icons`. |
| `scripts/` | `register_tests.mjs`, `validate_data.mjs`, `check_zero_grammar.mjs`, `make_icons.mjs`. |
| `.github/workflows/deploy-pages.yml` | Cổng kiểm tra + deploy (xem mục 4). |

## 2. Quy tắc bất biến

1. **Zero-Grammar – cấm 100% thuật ngữ ngữ pháp hàn lâm** trong mọi chữ người học nhìn thấy: lời giải (`visual_rule`, `trap_warning`, `explanation`), tên mẹo, nhãn giao diện, chữ trong `src/`.
   - Danh sách cấm đầy đủ: `config/app_config.json ➔ zero_grammar.blacklist` (vd "danh từ", "động từ", "tính từ", "trạng từ", "giới từ", "mệnh đề", "bị động", "thì hoàn thành", "noun", "verb", "passive"…).
   - Chỉ được dùng: **mặt chữ cụ thể**, **đuôi từ** (-tion, -ment, -ly, -ive, -ed, -ing…), **mũi tên ➔**, vị trí đứng trước/sau một chữ cụ thể.
   - Ví dụ đúng: `the ------- of ➔ chọn đuôi -tion / -ment`. Ví dụ sai: "sau mạo từ cần danh từ".
   - Dữ liệu người dùng dán vào có từ cấm ➔ tự viết lại theo mặt chữ / đuôi từ, giữ nguyên ý, rồi **liệt kê các chỗ đã sửa** trong câu trả lời.
2. **Mọi file đề mới trong `data/tests/` phải được đăng ký** vào `data/tests/tests_manifest.json` và `config/app_config.json ➔ test_sets`. Luôn dùng `npm run register` (không sửa tay 2 danh sách này).
3. **Trước khi commit lên `main` phải sạch 3 bước**: JSON đúng cú pháp + đúng khuôn, check-grammar, build:
   ```
   npm run verify      # register ➔ check:data ➔ check:grammar
   npm run build
   ```
4. Tách biệt dữ liệu và giao diện: nội dung đề/mẹo chỉ nằm trong `data/`, con số và nhãn trong `config/`, không viết cứng vào `src/`.
5. Đường dẫn web có tiền tố `/TOEIC_Hack_Lab/` trên GitHub Pages. Trong code dùng `import.meta.env.BASE_URL`; trong `public/manifest.webmanifest` dùng đường dẫn tương đối (`./`, `icons/...`).
6. **Part 1 bắt buộc có tranh** (`image_url` khác `null`). `npm run check:data` sẽ báo lỗi và chặn deploy nếu thiếu, hoặc nếu file tranh không có trong `public/`.
   - Tranh tự vẽ: file SVG 16:9 (`viewBox="0 0 640 360"`) đặt ở `public/images/part1/<id câu>.svg`, trong dữ liệu ghi `"image_url": "images/part1/<id câu>.svg"` (không có dấu `/` đầu; app tự gắn tiền tố `/TOEIC_Hack_Lab/`). Link `https://...` cũng được.
   - Vẽ khớp `scene_desc`: đáp án đúng phải đúng với tranh, đáp án bẫy phải sai thấy rõ (đồ vật có mặt nhưng không ai dùng, tư thế khác, không có người…). Không viết chữ lộ đáp án vào tranh.
   - Giao diện tự giấu chữ đáp án Part 1 tới khi chọn xong / hết giờ (Cày Cụm) hoặc tới khi nộp bài (Thi Full); người học nghe từng đáp án bằng nút 🔊 A/B/C/D. Bật/tắt bằng `config.audio.hide_option_text_parts` và `per_option_play_parts`.
7. Giao diện ưu tiên điện thoại dọc (khung 390×844): nút bấm cao ≥ 48px, không cuộn ngang. Kiểm tra ở khung này trước khi đẩy thay đổi giao diện.

## 3. Quy trình khi chủ dự án dán dữ liệu mới (làm luôn, không hỏi lại)

1. **Nhận dạng loại dữ liệu**
   - Bộ câu hỏi / đề ➔ file mới `data/tests/<TEST_ID>.json` (tên file = `test_id`, chữ HOA, số, gạch dưới; vd `ETS2024_T01.json`). Nếu `test_id` đã có ➔ cập nhật file đó.
   - Mẹo mới / sửa mẹo ➔ `data/rules_index.json` (giữ dạng `parts[] ➔ rules[]`).
   - Đổi nhãn, thời gian, bảng điểm, bật/tắt tính năng ➔ `config/app_config.json`.
2. **Chuẩn hoá theo `data/schema.json`**
   - Mỗi câu: `id` = `<TEST_ID>_Q<3 chữ số>`, `test_id`, `part`, `rule_code` (phải có trong `rules_index.json`), `question_text`, `options`, `correct_answer`, `visual_rule`, `trap_warning`, `scene_desc`, `audio_url`, `image_url` (chưa có ➔ `null`; riêng Part 1 phải vẽ tranh, xem mục 2.6). Thêm `question_number` (1–200) cho đề full.
   - Part 2 chỉ có A, B, C. Các Part khác đủ A, B, C, D.
   - Part 3, 4, 6, 7: đoạn văn/hội thoại khai báo 1 lần trong `groups[]` (`group_id`, `part`, `passage` hoặc `passages[]` cho Part 7 nhiều bài, `question_ids`), mỗi câu trỏ về bằng `group_id`. Chỗ trống viết `-------`.
   - Thiếu `rule_code` ➔ chọn mã gần nhất trong `rules_index.json` và ghi rõ đã chọn mã nào.
3. **Áp luật Zero-Grammar** cho mọi lời giải (mục 2.1).
4. **Đăng ký + kiểm tra**: `npm run verify` rồi `npm run build`. Lỗi ➔ tự sửa đến khi sạch.
   Nếu môi trường không chạy được Node, vẫn commit được: GitHub Actions sẽ tự đăng ký đề và chặn deploy nếu có lỗi (mục 4) – khi đó mở tab Actions để xem kết quả.
5. **Commit thẳng lên `main` và push** (chủ dự án đã cho phép, không cần mở PR cho việc nạp dữ liệu). Lời commit tiếng Việt, ngắn, nói rõ nạp gì (vd "Nạp đề ETS2024_T01: 200 câu").
6. **Báo lại** bằng tiếng Việt: file nào đã thêm/sửa, số câu theo từng Part, các chỗ đã viết lại vì từ cấm, mã mẹo đã tự chọn. Nhắc: web cập nhật sau khoảng 1–2 phút; nút "Đồng bộ" có thể thấy dữ liệu cũ thêm ~5 phút do GitHub Raw lưu tạm.

## 4. Cái gì là BẮT BUỘC thật, cái gì chỉ là hướng dẫn

| Kiểm tra | Ai/cái gì ép | Có bỏ qua được không |
|---|---|---|
| Đăng ký đề mới vào manifest + config | **GitHub Actions** tự chạy `register` sau mỗi push lên `main`, thiếu thì tự commit bổ sung | Không – luôn chạy trên GitHub |
| JSON đúng cú pháp, đúng `schema.json`, `rule_code`/`group_id` hợp lệ, đáp án nằm trong options, id không trùng | **GitHub Actions** (`npm run check:data`) – lỗi ➔ **không deploy**, web giữ bản cũ, commit hiện ✗ đỏ | Không |
| Zero-Grammar | **GitHub Actions** (`npm run check:grammar`) – lỗi ➔ không deploy | Không |
| Build thành công | **GitHub Actions** – lỗi ➔ không deploy | Không |
| Chặn ngay lúc commit trên máy tính | Git hook `.githooks/pre-commit` (tự bật sau `npm install`) | Có (`--no-verify`), và không chạy khi sửa file trên web/điện thoại |
| Toàn bộ mục 2 và 3 của file này | Chỉ là **hướng dẫn** cho Claude | Claude đọc và làm theo, nhưng lưới an toàn thật là GitHub Actions |

Lưu ý: GitHub Actions không chặn được commit đã vào `main` – nó chặn **bản web**. Commit lỗi vẫn nằm trong repo cho tới khi sửa; web chỉ cập nhật khi commit mới nhất qua hết kiểm tra.

## 5. Lệnh hay dùng

```
npm install            # cài thư viện + bật git hook
npm run dev            # chạy thử ở máy
npm run register       # đăng ký mọi file đề trong data/tests/
npm run check:data     # kiểm JSON + khuôn + đăng ký
npm run check:grammar  # kiểm từ cấm
npm run verify         # cả 3 lệnh trên
npm run build          # build ra dist/
npm run icons          # vẽ lại icon app
```

Máy Windows của chủ dự án không cài sẵn git/node: bản di động nằm ở `.tools\git\cmd` và `.tools\node` (đã gitignore) – thêm vào PATH trước khi chạy lệnh.
