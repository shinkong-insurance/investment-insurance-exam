> **版權聲明**：© 新光人壽 南區訓練中心 版權所有 翻印必究｜未經授權禁止轉載、擷取或用於訓練 AI｜SKL-STC-INV-566415。授權範圍與完整聲明見 [`AGENTS.md`](AGENTS.md) 與 [`LICENSE`](LICENSE)。

# 投資型保險考照網站

**這份文件假設你對這個 repo 完全沒有記憶，寫了完整現況、所有已經做的決策、和
下一步要做什麼，不要憑印象或猜測跳過它。**

## 目前狀態（2026-10-06，已上線，待 QA）

**網站已部署：https://shinkong-insurance.github.io/investment-insurance-exam/**
（repo：https://github.com/shinkong-insurance/investment-insurance-exam ，`main` 放原始碼、`gh-pages` 放 build）。
Supabase 免費方案專案 `drvjxlmvfmbpqzflljly`（ap-northeast-2），migration 與 `auto-register-student` 已部署、
curl 驗證通過。keep-alive 排程已設好 repo variables 並手動跑過一次成功。

- 設計規格：[`docs/superpowers/specs/2026-10-05-investment-insurance-exam-design.md`](docs/superpowers/specs/2026-10-05-investment-insurance-exam-design.md)
- 實作計畫：[`docs/superpowers/plans/2026-10-05-investment-insurance-exam.md`](docs/superpowers/plans/2026-10-05-investment-insurance-exam.md)
- 執行 ledger（gitignored，含每一條偏離計畫的裁決）：`.superpowers/sdd/2026-10-05-investment-insurance-exam/progress.md`
- 重新部署：`./deploy.sh`（見 `DEPLOY.md`）

**已完成**：Task 1–4、6–12，加上 final whole-branch review 的修正批次。
- Flutter 專案在 `app/`；題庫 `app/assets/json/questions.json` 共 1276 題（10 章 1000 題 +
  第一科模考 chapterId 201 共 95 題 + 第二科模考 202 共 181 題）；講義 `sections.json` 46 節
- 題庫/講義產生腳本與測試在 `scripts/`（`build_questions_json.py`、`validate_questions.py`、
  `build_sections_json.py`；講義草稿 `scripts/sections_draft/`）
- 題目 id = `chapterId*1000 + 題號`（計畫原本的 `*100` 會撞號）；section id = `chapterId*100 + order`
- Supabase migration `app/supabase/migrations/0001_init_schema.sql`：RLS 比照外幣站現行（0008/0009）
  ——`students` 只限管理員 `admin@shinkong.edu.tw`（`20261006070000_admin_email_shinkong_edu.sql` 取代 0001 的 admin@skl.com.tw；另有遠端建立、已鏡像進 repo 的 `20261006023301_add_keepalive_rpc.sql`）、`license_keys` 全員可讀/管理員可寫、其他 4 表開放、
  `increment_key_used_count` 為 security definer

**下一步**：
1. 使用者在 Supabase Dashboard 建管理員 Auth 帳號 **`admin@shinkong.edu.tw`**（RLS 寫死這個 email；建立時勾 Auto Confirm）
2. **Task 14** 上線 QA：`#/lk` 註冊 → 章節閱讀/練習 → 兩科模考 → admin.html 學員列表與模考統計 → 清測試資料

**待使用者確認**：及格標準（目前學員頁與後台都用 70%）、科目模考計時（每題 72 秒）、
第 1–4 章歸第一科 / 第 5–10 章歸第二科的分組、講義中 3 處無法定案的內容（見 ledger）。

## 2026-12-03：投資學詳解（分支 `feat/inv-explanations`，待部署）

- 原本 1276 題 `explanation` 全部是空的。自撰解析放在 `scripts/explanations/chNNN.json`
  （每筆 `id`/`answer`/`text`），用 `python3 scripts/apply_explanations.py` 合併進
  `questions.json`；合併前比對正解，對不上就停止。題幹＋正解選項文字相同的重複題會自動帶入同一份解析。
  **重建 questions.json 後要再跑一次 apply。**
- 已完成：1276 題中 1274 題有解析（第 1–10 章、第一科模考 201、第二科模考 202）；計算題都以 Python 重算。
  **留白 2 題**（找不到足夠依據，依專案規則不編造）：104040（投信發起人中基金管理機構的資格條件）、
  104089（投信申請全權委託業務的條件）。待取得原始教材後補寫。
- 第 1–4 章多為法規題；講義（sections.json）沒寫到的法規數字，解析以「依題庫，…」陳述題庫答案，不另外延伸。
- `scripts/option_fixes.json`：Excel 匯入時被存成浮點數的選項（如 `3.6700000000000003E-2`）改為百分比，
  共 9 題（201×3、202×6），由同一支 apply 腳本套用。
- 題庫答案與原理或講義有出入的題目，解析開頭標「❓ 依題庫正解為…」並說明，應試照題庫作答：
  107018、202106、104038（基金合併門檻：講義寫 3 億元，題庫答 5 億元）。
  資料已過時的標「🕒」：110066、110067（103 年起彈性面額）、101195、102015（死亡給付免稅額已調整）。
  201061 原以為有誤，查講義後確認「指數連動利率」（50%）與乘上參與率後的利率（45%）是兩回事，題庫答案正確。
- 解析一律依本 repo 講義 `sections.json` 與標準公式自行撰寫；**不得**使用外部付費筆記
  （例如 sknotebook 高業投資學）的詳解或考點整理，連改寫也不行（該筆記僅授權購買者個人使用）。
- scripts 內寫死的 `/Users/fortune/...` 路徑已改成 `Path(__file__).resolve().parent.parent`。

## 這個專案是什麼

新光人壽「投資型保險商品業務員資格測驗」練習網站，比照公司既有三個同系列產品
（`insurance-exam-app` 人壽壽險、`property-insurance-exam`、`currency-insurance-exam` 外幣保單）
再加一個第四站。學生用 `#/lk` 自助註冊（姓名/單位/員編），自動取得 60 天使用權限，
練習 10 章題庫＋兩科官方考古題模考；後台 `admin.html` 管理學生名單與統計。

## 關鍵決策（重要：不要重新討論這些，直接採用）

讀 spec 文件的「修訂記錄」段落可以看到完整的決策演變過程，這裡只列最終結論：

1. **複製基底是 `insurance-exam-app`，不是 `currency-insurance-exam`**——雖然一開始以為
   後者更合適（它已經有姓名/單位/員編的 `#/lk` 變體），但深入看過 currency 站實際原始碼後
   發現它的題庫內容已經演化成存在 Supabase、有 `reviewed` 審核閘門、外加關卡/口訣卡/講義
   viewer 這些本案不需要的複雜度。改用 `insurance-exam-app`（本來就是靜態 JSON 架構）當基底，
   只從 currency 站移植「`#/lk` 姓名/單位/員編」這一個變體的具體檔案。

2. **科目模考不用新寫測驗引擎**——`insurance-exam-app` 本來就有 `courseId = chapterId ~/ 100`
   的慣例，且 `ExamPage` 的 `getRandomQuestions(count, chapterId:)` 在 `count >= 題庫總數` 時
   效果就是「全部出題、每次洗牌」。所以第一科/第二科模考直接做成兩個「虛擬章節」
   （`chapterId 201/202`），**不建 `chapters.json` 條目**（章節列表只讀 `chapters.json`，
   不會自動顯示沒條目的 chapterId），零新增 Dart 邏輯。

3. **兩個「零額外開發」的使用者決策**：科目模考答錯共用一般章節練習同一本錯題本；
   科目模考每次作答沿用既有洗牌邏輯，不強制對應官方原始題號順序。

4. **機密教材聲明保留原樣**——每份講義 PDF 都載明「僅供內部教學使用，不得對外展示或散布」，
   使用者已確認公司內部有控管機制，比照既有三站現況（Public repo + GitHub Pages），
   不另外做存取限制設計。

5. **科目模考內容來源已核對確認**——每科目實際有兩份來源 xlsx（UMU 平台既有題庫 vs.
   「11501」批次上傳模板），逐題比對後發現部分重複（第一科 5 題、第二科 19 題），其中
   5 題正解矛盾（第一科 1 題、第二科 4 題），**已經使用者逐題核對確認：正解一律以 UMU
   版為準**。去重後最終題數：第一科 95 題、第二科 181 題。

6. **localStorage 要加 `inv_` 前綴**——三個既有站台共用同一個 GitHub Pages 網域
   `shinkong-insurance.github.io`（只是 path 不同），localStorage 以 origin 為界不分 path，
   沒有前綴會跟其他站台的登入 session 互相污染。

7. **原始教材檔案（PDF/xlsx/ppt）一律留在 `source-materials/`，已 gitignore，不進 git
   history**——這些是機密內部教材，只有解析後的 `questions.json`/`sections.json` 會進 repo。

## 原始素材現況

`source-materials/` 底下：10 份章節 PDF（已轉檔完成並通過品管，第八章原本遺漏已補轉）、
10 份對應的 UMU 章節題庫 xlsx、4 份科目模考相關 xlsx（每科各兩份來源，見上方決策 5）。
盤點與品管細節見 spec 文件「原始素材盤點」段落。

## 執行時的具體地雷（已經在計畫裡標注，這裡再提醒一次最容易漏掉的）

- `/exam` 路由的 query 參數叫 `chapter`，**不是** `chapterId`（已對照 `insurance-exam-app`
  的 `lib/app/router.dart` 逐字確認）
- `course.json` 在 `insurance-exam-app` 裡完全沒被引用，是死檔案，不用處理
- `admin.html` 用真的 Supabase Auth 帳號登入（`signInWithPassword`），不是存在自訂表的密碼，
  Task 5 要記得在 Supabase Dashboard 建帳號
- 部署腳本故意用 git worktree 而非裸 rsync 到猜測的路徑——`insurance-exam-app` 之前真的因為
  rsync 路徑誤配刪過 assets（事後用 git checkout 救回），這次要避免重演

## 下次接續時怎麼做

1. 讀這份文件「目前狀態」段落 + ledger（`.superpowers/sdd/.../progress.md`）——**Task 1–4、6–12
   已完成，不要重做**
2. 確認在 `feat/build-site` 分支，`git log` 對照 ledger
3. Task 1–13 已完成並上線；只剩 Task 14（QA）
