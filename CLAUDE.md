# CLAUDE.md – Hướng dẫn cho Claude khi làm việc trong repo TOEIC Hack Lab

Web học mẹo TOEIC "TOEIC MƯU MẸO CẤP TỐC". Vite + React 19 + Tailwind 4, chạy tại
https://hoasauoke-ship-it.github.io/TOEIC_Hack_Lab/ (GitHub Pages, tự deploy khi có commit mới trên `main`).
Chủ dự án thường làm việc **trên điện thoại**: dán dữ liệu đề mới vào chat và muốn Claude tự xếp đúng chỗ,
tự kiểm tra, rồi đẩy thẳng lên web mà **không hỏi lại**. Mọi chữ trên giao diện và mọi lời giải viết bằng tiếng Việt.

## 1. Cấu trúc thư mục

| Đường dẫn | Vai trò |
|---|---|
| `config/app_config.json` | Toàn bộ cấu hình: giao diện, nhãn chữ (`labels`), chế độ học (`modes`), thuật toán (`engine`), danh sách từ cấm (`zero_grammar.blacklist`), danh sách bộ đề (`test_sets`), đường dẫn GitHub Raw (`data_source`). Đổi hành vi app ➔ sửa ở đây trước, hạn chế sửa code. |
| `data/rules_index.json` | Kho **100 mã mẹo** phủ kín 7 Part (P1 ×14, P2 ×14, P3 ×12, P4 ×12, P5 ×22, P6 ×10, P7 ×16): `parts[] ➔ rules[] { rule_code, name, visual_rule, trap_warning }`. Mỗi câu hỏi phải trỏ tới 1 `rule_code` có ở đây. |
| `data/schema.json` | Khuôn bắt buộc cho mọi file đề (JSON Schema 2020-12). Đọc file này trước khi soạn đề. |
| `data/tests/*.json` | Mỗi file = 1 bộ đề (`type: "full_test"` hoặc `"rule_drill"`). `MEGA_DRILL_100_RULES.json` = 210 câu gốc tự soạn, mỗi mã ≥ 2 câu (28 câu Part 1 có tranh SVG). |
| `data/survival_glossary.json` | Từ điển chạm dịch (Top 300+ từ khoá TOEIC, `{ w, vi }`). Nghĩa `vi` cũng bị `check:grammar` quét. |
| `data/tests/tests_manifest.json` | Danh sách đề cho nút "Đồng bộ đề từ GitHub". **Không sửa tay** – do `npm run register` sinh ra. |
| `src/engine/` | **V6.0: roi600PriorityEngine** (mục 10) + **V5.0: synonymLens, sniperMode** (mục 8) + **V4.0: 4 thuật toán Nước Rút** (mục 7) + **V3.0: 7 thuật toán cấp cao** (mục 6) + `adaptiveScheduler`, `fullTestAssembler` (ghép đề 200 câu + quy đổi điểm). Đăng ký ở `src/engine/index.js`, bật/tắt và chỉnh số trong `config.engine`. (`reflexTimer.js` và `xrayHighlighter.js` đã ngừng dùng và gỡ khỏi `config.engine`). |
| `src/plugins/` | Module cắm thêm, khai báo trong `config.plugins`. V3.0: `spaced_repetition` và `speech_reader` đã tắt (thay bằng FSRS và neuralVoiceEngine), `zero_grammar_guard` vẫn bật. |
| `src/core/dataLoader.js` | Lớp đọc dữ liệu duy nhất (GitHub Raw ➔ cache ➔ bản đóng gói). UI không đọc JSON trực tiếp. |
| `src/core/progressStore.js` | Nhật ký làm bài chung (localStorage `thl_attempts_v3`) – nguồn dữ liệu cho FSRS, MIRT, DVP, Bayesian. |
| `src/core/session.js` | Ghép câu thành màn hình CBT (`blocksFor`, nhóm Part 3/4/6/7 không bị cắt) + ghi kết quả luyện / thi. |
| `data/ets_synonyms.json` | Cặp từ đồng nghĩa ETS (`{ a, b[], vi }`) cho nút 🔄 Soi Từ Đồng Nghĩa (Part 6, 7). |
| `src/ui/` | V5.0: `SniperDrill` (🎯 Bắn Tỉa Tử Huyệt), `FlashCards` (🃏 Thẻ Lật). V4.0: `EndlessDrill` (🔥 Cày Liên Tục), `TriagePlan` (⚡ Lộ Trình Nước Rút). V3.0: `Dashboard` (Executive Dashboard), `ExamFlow` (Phòng Thi CBT + bảng điểm), `PracticeHub` (Luyện Phản Xạ X-Ray), `RuleBook` (Sổ Tay 100 mẹo), `cbt/CbtRoom` (phòng thi dùng chung 3 chế độ exam / practice / review), `cbt/AudioBar`, `common.jsx`, `Layout` (hướng dẫn cài app). |
| `public/` | `manifest.webmanifest`, `sw.js`, `icons/` (PWA). Icon vẽ lại bằng `npm run icons`. |
| `scripts/` | `register_tests.mjs`, `validate_data.mjs`, `check_zero_grammar.mjs`, `make_icons.mjs`. |
| `.github/workflows/deploy-pages.yml` | Cổng kiểm tra + deploy (xem mục 4). |

## 2. Quy tắc bất biến

1. **Zero-Grammar – cấm 100% thuật ngữ ngữ pháp hàn lâm** trong mọi chữ người học nhìn thấy: lời giải (`signal_hint`, `visual_rule`, `trap_warning`, `explanation`), tên mẹo, nhãn giao diện, chữ trong `src/`, nghĩa trong từ điển.
   - Chủ dự án là người **mất gốc hoàn toàn, sắp thi**: không dạy lý thuyết, chỉ dạy nhận diện mặt chữ / hình ảnh. Từ thay thế chuẩn: "từ chỉ sự vật / đuôi -tion, -ment, -ness, -ity", "từ mô tả / đuôi -ive, -ous, -ful, -able", "từ có đuôi -ly", "từ chỉ hành động", "từ nối ngắn (in, on, at, for, with, to, by)", "công thức be + đuôi -ed / -en (written, chosen, taken)".
   - **Khung giải thích 3 dòng** cho mỗi câu: `signal_hint` = [Dấu hiệu mặt chữ / âm thanh] · `visual_rule` = [Mẹo khoanh 3 giây] dạng "Thấy A ➔ Khoanh B" · `trap_warning` = [Bẫy cần tránh]. Mỗi dòng 1–2 câu ngắn.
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
8. Chữ trong `src/` cũng bị `check:grammar` quét (kể cả tên class Tailwind trong chuỗi): tránh chuỗi chứa từ cấm như `object-contain` ➔ dùng `style={{ objectFit: 'contain' }}`.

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

## 6. Kiến trúc V3.0 Pro Edition

### 6.1 Bảy thuật toán cấp cao (`src/engine/`, cấu hình ở `config.engine.<tên>`)

| Tên trong config | File | Việc làm | Số chỉnh trong config |
|---|---|---|---|
| `fsrs_reflex_scheduler` | `fsrsReflexScheduler.js` | FSRS-4.5 (S, D, R) + Speed-Gating theo mili-giây ➔ 3 trạng thái: `lightning` Phản xạ thần tốc (đúng + dưới chuẩn) · `slow` Đúng nhưng còn chậm (quay lại sau `speed_retry_minutes`) · `trap` Sập bẫy (học lại sau `relearn_minutes`) | `standard_seconds` theo Part, `easy_ratio`, `desired_retention`, `w` (17 trọng số) |
| `mirt_adaptive_engine` | `mirtAdaptiveEngine.js` | MIRT 3PL bù trừ 4 chiều (`sound` P1–2, `gist` P3–4, `form` P5–6, `scan` P7), θ ước lượng EAP có tương quan ρ; chọn câu có thông tin Fisher cao nhất (vùng ranh giới năng lực) | `dimensions`, `level_difficulty`, `discrimination`, `correlation`; câu có thể ghi `irt_a` / `irt_b` |
| `trap_profiler` | `trapProfiler.js` | DVP: gắn 5 loại bẫy `repeat_sound`, `homophone`, `wrong_ending`, `time_shift`, `outside_inference` cho từng đáp án sai (ưu tiên `trap_types` trong dữ liệu, thiếu thì tự đoán) ➔ hồ sơ tỷ lệ sập ➔ chế độ "Luyện Kháng Thể Bẫy" | `labels`, `tips`, `near_sound_pairs`, `min_exposure` |
| `xray_tokenizer` | `xrayTokenizer.js` | Tô 3 màu: `key` XANH (từ khoá chốt + chữ đáp án đúng), `signal` VÀNG (chữ sát `-------`, từ neo, đuôi -tion/-ment/-ly/-ive/-ous/-ed/-ing), `trap` ĐỎ gạch chéo (chữ của đáp án sai xuất hiện trong bài) | `suffixes`, `context_words`, `signal_window` |
| `dynamic_pacing_controller` | `dynamicPacingController.js` | Ngân sách 75 phút Reading, Time-Decay co thời gian cho phép khi đang chậm, báo `warn` / `skip` + nút "Cắm cờ & đi tiếp" (chỉ ở chế độ thi) | `target_seconds`, `warn_ratio`, `skip_ratio`, `min_factor` |
| `neural_voice_engine` | `neuralVoiceEngine.js` | Giọng đọc 4 vùng US / UK / AU / CA, tách Man / Woman, đọc hội thoại `M:` / `W:` từng lượt, 3 tốc độ (`config.audio.speed_options` = 0.85 / 1.0 / 1.15) | `accents`, `default_accent` (`mix` = trộn); câu có thể ghi `accent` |
| `bayesian_score_predictor` | `bayesianScorePredictor.js` | Beta-Binomial theo Part ➔ khoảng điểm 10–990 (Listening / Reading tách riêng, tin cậy 80%) + "Nút thắt cổ chai" 3 mã mẹo cộng nhiều điểm nhất | `prior_accuracy`, `prior_strength`, `half_life_days`, `target_accuracy` |

Thuật toán chỉ là hàm thuần (không React). UI lấy qua `engine.<tên>` sau `loadEngine(config)`; tắt 1 thuật toán ➔ UI tự bỏ phần đó.

### 6.2 Chuẩn giao diện CBT IIG/ETS (`src/ui/cbt/CbtRoom.jsx`)

- **Thanh trên cùng**: nhãn PART, "Question x / 200", đồng hồ (thi: đếm ngược 120 phút; luyện: giây phản xạ / giây chuẩn), 🚩 Cắm cờ, ▦ Bảng câu (Question Palette), 🔊 tốc độ, 🌐 vùng giọng, ◀ Back / Next ▶ (Back/Next luôn nằm yên bên phải trên điện thoại).
- **Chia đôi màn hình**: máy tính (≥1024px) trái = đề (tranh / âm thanh / bài đọc), phải = câu hỏi; điện thoại trên / dưới, mỗi khung cuộn riêng, nút "Đổi cỡ khung".
- **Luật giấu chữ khi làm bài** (`config.audio.hide_text_in_exam`): Part 1 giấu chữ 4 đáp án (chỉ tranh + âm thanh + 4 ô tròn); Part 2 giấu cả câu hỏi và 3 đáp án; Part 3–4 hiện cả nhóm 3 câu, giấu transcript; Part 6–7 bài đọc 1 khung + cả nhóm câu 1 khung. Máy không có giọng đọc và câu không có `audio_url` ➔ không giấu (tránh câu "câm").
- **3 chế độ**: `exam` khoá gợi ý tới khi Nộp bài ➔ `ExamFlow` ra bảng điểm Bayesian + điểm quy đổi + bẫy đã sập + Xem lại; `practice` chọn là khoá câu, mở transcript + X-Ray 3 màu + loại bẫy + trạng thái phản xạ ngay; `review` mở hết.
- **Part 1 bắt buộc có tranh SVG** trong `public/images/part1/` (mục 2.6). V4.0: 26 câu Part 1 (20 tranh mới cho P1-01 ➔ P1-10). Bảng biểu Part 3/4 (Graphic) vẽ SVG ở `public/images/graphics/<group_id>.svg`, gắn vào `groups[].image_url`.

### 6.3 Dữ liệu tuỳ chọn mới trong `schema.json`

`trap_types` (`{ "A": "repeat_sound", ... }`), `accent` (`US`/`UK`/`AU`/`CA`), `irt_a`, `irt_b`. Không bắt buộc – thiếu thì thuật toán tự đoán / dùng số mặc định.


## 7. Kiến trúc V4.0 Nước Rút Edition (70 mã Zero-Grammar + Endless Drill + CBT Layout)

### 7.1 Bốn thuật toán cày liên tục (`src/engine/`, cấu hình ở `config.engine.<tên>`)

| Tên trong config | File | Việc làm | Số chỉnh trong config |
|---|---|---|---|
| `question_mutator` | `questionMutator.js` | Nhân bản biến thể: đảo vị trí đáp án (đổi luôn chữ A/B/C/D nhắc trong lời giải, `trap_types`, transcript) + hoán đổi từ khoá cùng quy luật mặt chữ (bộ 4 chữ cùng gốc có **cùng đuôi từng vị trí**; tên Mr./Ms., thứ, thành phố ở Part trong `swap_parts`). Biến thể `id = <gốc>~v<k>`, `base_id = <gốc>` ➔ FSRS / nhật ký ghi về câu gốc. Kho gốc 182 câu ➔ ~1.750 câu luyện. | `variants_per_question`, `min_per_rule` (≥ 20 câu/mã), `families`, `swap_sets`, `fixed_order_rules` (câu bảng biểu / chèn câu giữ thứ tự) |
| `endless_drill_stream` | `endlessDrillStream.js` | Băng chuyền vô hạn: bốc mã theo trọng số (mã yếu, mã chưa làm, mã dễ ăn điểm), câu sai quay lại sau `requeue_gap` màn dưới dạng biến thể mới, xen câu FSRS tới hạn. | `weak_threshold`, `weak_boost`, `priority_boost`, `requeue_gap`, `due_every`, `recent_window` |
| `survival_glossary` | `survivalGlossary.js` | Chạm chữ tiếng Anh ➔ hiện nghĩa (chữ có nghĩa gạch chấm); khoanh xong tự liệt kê nghĩa từ khoá trong câu. Tắt ở chế độ thi. | `modes`, `after_answer_max_words`, `popup_seconds` |
| `emergency_triage` | `emergencyTriage.js` | Lộ trình cứu điểm: nhập ngày thi ➔ chia 4 nhóm dễ ăn điểm (`groups`: P5 đuôi từ, P2, P1, P6 từ nối) cho số ngày còn lại, mã yếu lên trước, ngày cuối tổng ôn. | `groups`, `priority_rules`, `default_days`, `minutes_per_day` |

### 7.2 Giao diện

- Trang chủ: nút lớn nhất **🔥 CÀY LIÊN TỤC KHÔNG NGỪNG NGHỈ** (`modes.endless_drill`) + ô **⚡ Lộ Trình Nước Rút** (`modes.emergency_triage`) + ô **🖼 Luyện Nhìn Tranh Khoanh Nhanh (Tắt âm thanh)** (`modes.picture_sprint`).
- `EndlessDrill` chạy trong `CbtRoom` chế độ `practice` với `endless`: không có câu cuối, khoanh xong hiện X-Ray rồi tự trượt sau `auto_advance_seconds` (đúng) / `auto_advance_wrong_seconds` (sai), nút ⏸ dừng trượt, đếm ✓ / ✗ / chuỗi đúng.
- Part 1 (ngoài chế độ thi): nút bật/tắt **Tắt âm** – tắt giọng đọc, hiện chữ 4 đáp án dưới tranh (lưu ở `localStorage thl_p1_silent`).
- Sổ Tay mẹo: nút "Luyện mã này" mở Cày Liên Tục chỉ với mã đó (gốc + biến thể ≥ 20 câu). Luyện X-Ray theo 1 mã cũng lấy biến thể.
- Giữ nguyên chuẩn CBT mục 6.2 (giấu transcript phần Nghe, hiện cả nhóm 3–5 câu Part 3/4/6/7, màn dọc 390×844).

### 7.3 Soạn câu mới cho các mã mẹo

- Câu gốc phải tự viết (không chép ETS / Hacker). Đáp án đúng chia đều A/B/C/D.
- Lời giải nhắc chữ cái đáp án (vd "C lặp 'budget'") phải viết dạng chữ cái đứng riêng (`A`, `B,`, `C:`) để `questionMutator` đổi đúng khi đảo đáp án.
- Câu bảng biểu (P3-05, P4-05) và chèn câu (P7-08) giữ thứ tự đáp án (`fixed_order_rules`).


## 8. Kiến trúc V5.0 Grandmaster Edition (100 mã + công tắc Phản Xạ + Bắn Tỉa + Đồng Nghĩa + Thẻ Lật)

### 8.1 Công tắc ⏱ Chế độ Phản Xạ (Ép giờ) – mặc định TẮT

- `src/core/reflexMode.js` (`useReflexMode`, localStorage `thl_reflex_mode`, mặc định lấy `config.modes.reflex_mode.default_on` = `false`). Nút gạt ở Dashboard và trên thanh công cụ phòng thi (đồng bộ qua sự kiện `thl-reflex`).
- TẮT: ẩn đồng hồ giây khi luyện, tắt cảnh báo nhịp độ (dynamic_pacing_controller) khi thi, `recordPractice(..., timed=false)` ➔ `limitMs = null` ➔ không có trạng thái "chậm", lời giải không hiện giây / nhãn phản xạ. Đồng hồ 120 phút của phòng thi vẫn giữ.
- **Không tự nhảy câu ở mọi chế độ** (`modes.endless_drill.auto_advance = false`, đã bỏ code tự trượt). Khoanh xong màn hình đứng yên, thanh dưới có nút Next ▶.

### 8.2 Lời giải "Sơ Đồ Mũi Tên Mặt Chữ"

- 3 dòng đổi nhãn: 👁 [Mắt nhìn / Tai nghe] = `signal_hint` · ✍ [Tay khoanh] = `visual_rule` · ✂ [Gạch bẫy] = `trap_warning` (tên trường giữ nguyên).
- Dòng 🧭 Sơ đồ mũi tên: chip vàng = `xray_keywords` (từ mỏ neo) ➔ chip xanh = đáp án đúng, phần ĐUÔI chữ tô đậm (`Ending` trong `common.jsx`, dùng `xray_tokenizer.suffixes`).
- Đáp án sai bị gạch đỏ + nhãn ngắn `trap_profiler.short_labels` (Lặp âm, Gần âm, Sai đuôi, Lệch thời gian, Ngoài bài), thiếu thì `labels.trap_short_default`.

### 8.3 Hai thuật toán mới (`config.engine.<tên>`)

| Tên | File | Việc làm |
|---|---|---|
| `synonym_lens` | `synonymLens.js` | `findPairs` tìm chữ ở câu hỏi/đáp án ⇄ chữ cùng nghĩa trong bài đọc (`data/ets_synonyms.json`), `paint` tô cùng màu. Nút 🔄 hiện sau khi khoanh xong màn Part trong `parts` ([6, 7]). |
| `sniper_mode` | `sniperMode.js` | `rankTargets` xếp mã từ yếu ➔ mạnh (tỷ lệ đúng, ≥ `min_attempts` lần), chưa có dữ liệu ➔ `fallback_rules`. `SniperDrill` bắn biến thể 1 mã tới khi đúng liền `streak_goal` (5) câu ➔ ăn mừng ➔ mã kế tiếp. |

### 8.4 Trang chủ

Nút 🔥 Cày Liên Tục · công tắc ⏱ Phản Xạ · ô 🎯 Bắn Tỉa (`modes.sniper_mode`) · 🃏 Thẻ Lật (`modes.flashcards`, lọc Part, xáo, "Thuộc rồi" lưu `thl_flash_known`, nút "Luyện mã này") · ⚡ Lộ Trình · 🖼 Nhìn Tranh (tắt âm) · Phòng Thi · X-Ray · Sổ Tay 100 mẹo.

### 8.5 Số liệu kho

210 câu gốc MEGA + 38 câu các bộ khác = 248 câu gốc ➔ ~2.140 biến thể ➔ ~2.390 câu luyện; mọi mã có ≥ 20 câu trong hàng luyện (Part 2 chỉ ~12 biến thể khác nhau/mã, tự quay vòng).


## 9. Bản sửa iPhone V5.1 (ảnh Part 1 · dịch nghĩa · trang chủ 3 khu vực)

- **Ảnh không bao giờ vỡ**: `src/core/inlinePictures.js` đóng gói thẳng mọi SVG trong `public/images/**` vào app (`import.meta.glob ... ?raw`), `Picture` (common.jsx) vẽ SVG inline; link ngoài ➔ `<img>`, lỗi ➔ thử lại 1 lần ➔ hiện khung mô tả `scene_desc` (không hiện dấu [?]). Vẫn phải đặt file ở `public/images/part1/` như mục 2.6.
- **Cache dữ liệu gắn phiên bản app** (`thl_cache:<app.version>:`): lên bản mới ➔ bỏ dữ liệu đề cũ trên máy (nguyên nhân lỗi ảnh vỡ cũ: đề V4 trong cache trỏ tới tranh đã đổi tên). Đổi cấu trúc dữ liệu / tên file tranh ➔ **tăng `app.version`**.
- **Dịch nghĩa**: mỗi câu có `translation_vi` (schema) = dịch câu hỏi + đáp án đúng ("Hỏi: ... ➔ Đáp: ..." hoặc cả câu đã điền). Tên người, thứ, thành phố **giữ chữ tiếng Anh** trong bản dịch vì `questionMutator` đổi chúng ở biến thể (và đổi luôn trong `translation_vi`). Câu có `translation_vi` thì mutator không đổi bộ chữ cùng gốc (`families`) để bản dịch không lệch.
- **Từ khoá bắt âm** (Part 1–4): `data/listen_phonetics.json` `{ w, say, vi }` (say = phiên âm kiểu Việt). `src/core/listenKeys.js` chọn tối đa 4 chữ có trong `xray_keywords` / đáp án đúng / câu hỏi Part 2. Câu Nghe mới ➔ thêm từ khoá vào file này.
- **Nút 🐢 Nghe chậm** (`config.audio.slow_speed` = 0.75) trong `AudioBar`.
- **Lời giải gọn**: kết quả ➔ 🇻🇳 dịch nghĩa ➔ 🔊 từ khoá bắt âm ➔ ✍ `visual_rule` ➔ ✂ `trap_warning` (chữ to, không khung). Đáp án sai vẫn gạch đỏ + nhãn ngắn.
- **Sổ Tay / mọi danh sách mẹo**: `normalizeRules` luôn xếp Part 1 ➔ 7, trong Part theo số mã tăng dần.
- **Trang chủ** = đúng 3 khu vực ở `config.home.areas` (1. Thẻ Lật Anh – Việt · 2. Cày Liên Tục Theo Mẹo · 3. Phòng Thi), mỗi khu vực có `links` phụ; công tắc ⏱ Phản Xạ (mặc định TẮT); thống kê thu vào mục "Xem tiến độ". `FlashCards` có 3 bộ: `words` (từ điển + phiên âm), `suffix` (`data/suffix_cards.json`), `rules` (100 mẹo).

## 10. V6.0 – 600+ ETS/Hacker Sprint Edition

- **`roi600_priority`** (`src/engine/roi600PriorityEngine.js`, `config.engine.roi600_priority`):
  - `stages()` ➔ Cày Liên Tục (không chọn Part / mã) đi theo chặng **P5 ➔ P1 ➔ P2 ➔ P6 ➔ P3/4 ➔ P7** rồi lặp; Part vững bớt màn, Part yếu thêm màn. `endlessDrillStream.createStream(..., { stages })` chỉ bốc mã của chặng hiện tại (câu FSRS tới hạn cũng lọc theo chặng; câu sai quay lại vẫn chen vào).
  - `target600()` ➔ thanh "🎯 Mục tiêu 600+" đầu trang chủ: số câu đúng cần có mỗi phần (tra `score_table`), chia cho từng Part theo `roi_weight`, so với độ chính xác dự báo (Bayesian) ➔ còn thiếu bao nhiêu câu.
- **Phòng thi đủ 200/200** (P1 6, P2 25, P3 39, P4 30, P5 30, P6 16, P7 54). `assembleFullTest` ưu tiên lấy NGUYÊN nhóm (bỏ qua nhóm to hơn số câu còn thiếu nếu phía sau có nhóm vừa). Thêm đề ➔ kiểm lại bằng `assembleFullTest` (report từng Part).
- **Thẻ từ khoá**: `survival_glossary.json` mỗi từ có `say` (đọc bồi) + `ex` (cụm hay gặp). Loa 🔊 dùng speechSynthesis + `neural_voice_engine.pickVoice` (US / UK, lưu `thl_flash_accent`), "Tự đọc" khi mở thẻ (`thl_flash_autoplay`). Thẻ 100 mẹo = đúng 2 dòng 👁 tên mẹo ➔ ✍ `visual_rule`.
- **Ảnh Part 1**: `config.ui.part1_picture_filter` (đen trắng + tương phản kiểu đề in). Ảnh chụp thật: trường `photo_url` + `photo_credit`, file đóng gói ở `public/images/photos/`, ghi nguồn ở `public/images/photos/CREDITS.md`; chỉ dùng ảnh CC0 / Public Domain / Unsplash / Pexels License. Ảnh lỗi ➔ tự quay về SVG. Ảnh phải khớp `scene_desc` và đáp án (sửa đáp án theo ảnh nếu cần).

## 11. V7.0 – Zero-Base Survival Mode (App Hiểu Người Mất Gốc 100%)

- **Viet-Sound Engine** (`src/engine/vietSoundEngine.js`, `config.engine.viet_sound`): đọc bồi kiểu Việt, **tuyệt đối không dùng ký hiệu phiên âm quốc tế** (`npm run check:data` chặn nếu có).
  - Dữ liệu: `data/viet_sound.json` (`{ words: { chữ: 'đọc-bồi' } }`, phủ mọi chữ Part 1–4 + từ điển) sinh bằng `scripts/tools/build_viet_sound.py` (cần `pip install cmudict`; ưu tiên: `survival_sounds_100.json` ➔ `scripts/tools/viet_sound_manual.json` ➔ `listen_phonetics.json` ➔ `survival_glossary.json` ➔ luật tự sinh). **Nạp đề Nghe mới ➔ chạy lại script**; không chạy được thì chữ thiếu chỉ hiện nguyên tiếng Anh (không lỗi).
  - Sửa cách đọc 1 chữ ➔ thêm vào `scripts/tools/viet_sound_manual.json` rồi chạy lại script (hoặc sửa thẳng `data/viet_sound.json`).
- **🔊 100 Âm Thanh Sống Còn** (`data/survival_sounds_100.json`, đúng 100 chữ `{ w, say, vi }`, `config.home.survival_sounds`): hiển thị trong Tab 👂 Luyện Tai & Âm Thanh (`src/ui/EarLab.jsx`), chạm thẻ ➔ máy đọc chữ đó, chọn tốc độ 0.65 / 0.75 / 1.0.
- **Chữa Điếc phần Nghe** (`AudioBar`): 3 nút tốc độ `config.audio.speed_options` = [0.65, 0.75, 1.0] (bấm là phát luôn) + **🔁 Nghe lặp lại câu này** (đọc lại đúng câu vừa nghe).
- **🛟 Phao Cứu Sinh** (`src/ui/cbt/LifeBuoy.jsx`, `config.audio.lifebuoy`, chỉ khi luyện / xem lại, phòng thi không có): mỗi câu = tiếng Anh + dòng đọc bồi + 🇻🇳 dịch nghĩa + nút 🔊 đọc chậm; tô vàng 1–2 từ khoá dễ nghe nhất (ưu tiên `xray_keywords` 1 chữ có trong lời).
  - Dữ liệu dịch (schema): câu Part 1/2 có `options_vi` `{A..D}` + `question_vi` (Part 2); nhóm Part 3/4 có `lines_vi` `[{ en, vi }]` – `en` ghép lại phải đúng bằng `passage` (check:data kiểm). Tên người / thứ / thành phố giữ chữ tiếng Anh (questionMutator đổi cả trong `options_vi`, `question_vi`). **Soạn câu Nghe mới ➔ viết luôn 3 trường này.**
- **🆘 Cứu tôi câu này** (`src/engine/rescueHint.js`, `config.modes.rescue_hint` + `config.engine.rescue_hint`, chỉ chế độ practice, trước khi khoanh): nấc 1 khoanh sáng đúng 1 từ mỏ neo (`xray_keywords` gần chỗ trống nhất; phần Nghe đáp án bị giấu ➔ "Dỏng tai bắt chữ" + đọc bồi), nấc 2 gạch đáp án sai (4 ➔ bỏ 2, Part 2 ➔ bỏ 1), nấc 3 nghĩa tiếng Việt + đọc bồi từ khoá.
- **Chống Nản** (`src/engine/antiFrustrationEngine.js`, `config.engine.anti_frustration`, đang gắn vào 🔥 Cày Liên Tục): sai `wrong_streak` (2) câu liền ➔ chen ngay `easy_count` câu Part 5 siêu dễ (`easy_rules`, ưu tiên mức easy) sau màn hiện tại, hiện lời động viên (`messages`, bị check:grammar quét) và câu đó tự bật 🆘 nấc 1 (`auto_hint_level`).
- Vẫn giữ: ⏱ Phản Xạ mặc định TẮT, không tự nhảy câu. `app.version` = 7.0.0 (cache dữ liệu cũ trên máy tự bỏ).

### 11.1 V7.1 – Trang chủ 4 Tab + Bộ Giải Mã Âm Thanh (Zero-Ear Decoder)

- **Trang chủ = 4 Tab lớn cố định ở đáy màn hình** (`config.home.tabs`, `Dashboard.jsx`, Tab đang mở nhớ ở localStorage `thl_home_tab`):
  🏠 **Bắt Đầu** (chỉ: thanh 🎯 Mục tiêu 600+, nút to `config.home.start.drill` 🔥 Cày Liên Tục, nút `config.home.start.picture` 🎯 Nhìn Tranh Part 1) ·
  👂 **Luyện Tai & Âm Thanh** (`src/ui/EarLab.jsx`: 100 Âm Thanh dạng thẻ lưới 2 cột + 🔊 Nghe Tự Động Lần Lượt + 🎧 30 Cặp Từ Dễ Nghe Nhầm) ·
  📖 **Sổ Tay 100 Mẹo** (`RuleBook embedded`, hàng nút P1 ➔ P7, bấm Part nào chỉ hiện Part đó, nhớ ở `thl_rule_part`) ·
  📝 **Phòng Thi 200 Câu** (`ExamFlow embedded`).
  Công cụ phụ (Đồng bộ, ⏱ Phản Xạ, Thẻ Lật, Bắn Tỉa, Lộ Trình, mọi nút của `config.home.areas`, thống kê, cài app) nằm trong nút **⚙ Thêm** góc trên.
- **🎧 30 Cặp Từ Dễ Nghe Nhầm**: `data/confusable_pairs.json` (`pairs[] { a: { w, say, vi }, b: {...}, tip }`), bấm từng chữ hoặc 🔁 nghe luân phiên (`config.home.ear.pair_rounds` lượt). `tip` / `vi` bị check:grammar quét, `say` bị check:data chặn ký hiệu phiên âm quốc tế.
- **🐢 Nghe Tách Từng Từ Khóa** (`src/ui/cbt/KeywordDecoder.jsx`, `config.audio.decoder`, phần Nghe khi luyện / xem lại): đọc chậm (`rate` 0.65) từng từ khoá (`xray_keywords` các câu + từ bắt âm trong đáp án đúng, tối đa `max_words`), nghỉ `gap_ms` (800) giữa 2 từ; chỉ hiện danh sách chip sau khi khoanh hoặc chủ động bấm mở.
- Đọc lần lượt dùng chung `src/core/speakSeq.js` (`speakSequence` – có chặn treo khi trình duyệt quên báo đọc xong; máy không có giọng vẫn chạy thẻ chữ theo nhịp).

## 12. V8.0 – Tối Giản Cực Độ (Zero-Grammar 100% + 4 Tab Chuyển Part 1 Chạm)

- **4 Tab lớn cố định dưới đáy** (`config.home.tabs`, lưu ở `thl_home_tab_v8`):
  1. `🔥 Luyện Mẹo` (`EndlessDrill` + `CbtRoom embedded`): thanh chọn nhanh 1 chạm ngay trên cùng (`Tổng hợp (Dễ → Khó)` + `P1 → P7`), chuyển Part tức thì không cần thoát ra menu; mặc định TẮT đồng hồ giây và TẮT tự động nhảy câu; giữ `🆘 Gợi ý`, `🛟 Phao Cứu Sinh` (mở được cả khi tắt âm Part 1), tốc độ chậm `0.65x`, dịch nghĩa trọn câu và lời giải đúng 3 dòng (`👁 Mắt nhìn / Tai nghe` · `✅ Khoanh ngay` · `✂ Gạch bẫy`).
  2. `⚡ Sổ Tay` (`RuleBook`): lọc 1 chạm `P1 → P7`, mỗi mẹo tối đa 3 dòng chữ to rõ, chạm vào mẹo nào là nhảy sang Tab 1 luyện đúng mẹo đó; kèm lối tắt `🃏 Thẻ lật` (`FlashCards`).
  3. `👂 Luyện Tai` (`EarLab`): 100 Âm Thanh Sống Còn (lưới thẻ 2 cột + Tự động đọc lần lượt) + 30 Cặp Từ Dễ Nghe Nhầm, 0% IPA.
  4. `📝 Thi Thử` (`ExamFlow`): đề 200 câu chuẩn CBT 120 phút; chưa thi bài nào hiển thị **0 điểm · Chưa có dữ liệu** (đã gỡ bỏ hoàn toàn dự báo Bayesian gây báo ảo ~510 điểm).
- **Lõi 12 mô-đun gọn nhẹ (`src/engine/`)**: chỉ giữ `fullTestAssembler`, `trapProfiler`, `xrayTokenizer`, `neuralVoiceEngine`, `questionMutator`, `endlessDrillStream`, `survivalGlossary`, `synonymLens`, `roi600PriorityEngine`, `vietSoundEngine`, `rescueHint`, `antiFrustrationEngine` (đã gỡ 9 thuật toán thống kê/cũ dư thừa).
- **Zero-Grammar mở rộng**: cấm thêm `"cột 2"`, `"cột 3"`, `"đuôi so sánh"`, `"so sánh"`, `"nguyên thể"`, `"hòa hợp"`, `"bất quy tắc"`, `"ngoại động"`, `"nội động"`, `"rút gọn"`, `"giả định"`, `"tường thuật"`, `"câu hỏi đuôi"`, `"định ngữ"`, `"phản thân"`, `"nhân xưng"`, `"tiền tố"`, `"hậu tố"`, `"cú pháp"`, `"lượng từ"`, `"từ chỉ định"`, `"khẳng định"`, `"phủ định"`, `"nghi vấn"`, `"mệnh lệnh"`, `"v-ing"`, `"v-ed"`, `"v3"`, `"v2"`, `"v0"`, đồng thời `scripts/check_zero_grammar.mjs` chặn luôn chữ kỹ thuật/tiếng Anh thừa (`MIRT`, `FSRS`, `Bayesian`, `DVP`, `Question`, `Back`, `Next`, `Transcript`, `Mark your answer`, `Listening`, `Reading`, `Sniper`) trên nhãn giao diện.

## 13. V9.0 – Phao Thi Bỏ Túi (Sổ Tay "nhìn là khoanh")

- **Nguyên tắc của chủ dự án: KHÔNG CẦN HIỂU – NHÌN LÀ KHOANH.** Sổ Tay cấm thuật ngữ ngữ pháp và cấm luôn diễn giải trá hình ("đứng sau a, an, the...", "từ chỉ sự vật", "từ mô tả", "từ nối"). Danh sách cấm riêng: `config.zero_grammar.cheatsheet_blacklist` (chỉ áp cho `data/cheatsheet.json`). Mặt chữ cụ thể như `-ly`, `-tion`, `-ed` được dùng.
- **`data/cheatsheet.json`** = 30 chiêu (P1 4 · P2 5 · P3 4 · P4 4 · P5 6 · P6 3 · P7 4), mỗi chiêu: `id`, `part`, `rate`, `basis`, `sample`, `title`, `see`, `pick`, `example` (có ➔), `avoid`, `rule_codes[]`. Chữ tiếng Anh bọc trong dấu ` ` ➔ `Ticks` (common.jsx) tô nền. `check:data` chặn nếu thiếu trường, mã sai Part hoặc mã không có câu luyện.
- **Tỷ lệ phải trung thực**: `basis: "do"` = đo trên 20 đề ghi nhãn ETS 2024/2026 (`sample` = số lượt), `"uoc_luong"` = chưa đủ câu để đo. Không nâng số cho đẹp. "Đúng chỗ" = vị trí có đáp án, không phải tỷ lệ khoanh đúng. Part 2 câu có `or` thì đáp án lặp chữ lại hay ĐÚNG.
- `data/rules_index.json` (100 mã) giữ nguyên làm khoá liên kết cho 274 câu, không còn hiện trong Sổ Tay.
- Luồng: `getCheatsheet()` ➔ `RuleBook` / `FlashCards` (bộ ⚡ Mẹo) ➔ `trainTrick(trick)` trong `App.jsx` ➔ `EndlessDrill` với `filter = { mode: 'trick', id, title, part, codes }`.
- `dataLoader.load(..., { accept })`: bỏ qua dữ liệu GitHub Raw / cache khác cấu trúc bản app (GitHub Raw có thể trả file cũ ~5 phút sau khi đẩy).
- Bản 2 tab trong commit `0878595` đã được hoàn tác theo yêu cầu làm tiếp từ V8.0; cần xem lại thì lấy từ lịch sử git.
- **V9.0.1 – mở app không chờ mạng**: `dataLoader.load` trả cache / bản đóng gói ngay, GitHub Raw chỉ tải ngầm và luôn cắt sau `data_source.timeout_seconds` (trước đó Raw bị treo ➔ kẹt "Đang tải..."). Không dùng lookbehind `(?<!` / `(?<=` trong regex (Safari trước iOS 16.4 báo lỗi). `CrashScreen` hiện lý do lỗi + nút mở lại thay vì trắng trang.
