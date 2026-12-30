# WealthWisdom — FinTech 智慧理財與資產管理系統 (`finance2`)

大學「FinTech 資訊系統規劃與設計」期末作業專案。採用 React 19、TypeScript、Vite、Recharts 與 Firebase 建置，支援全站繁體中文與響應式介面，可部署至 GitHub Pages（`/finance2/`）。

## 核心功能

### 必須功能
1. **日常收支記帳**：新增、編輯、刪除收入與支出紀錄，自動連動台幣銀行帳戶餘額。
2. **收支統計報表與圖表**：支援月份／全期間檢視、總收支與淨結餘統計。
3. **股票投資管理（台股 / 美股）**：支援多次買入、加權平均成本、總股數、手動現價與未實現損益（明確標示非即時行情）。
4. **外幣資產管理**：支援 `USD`、`JPY`、`EUR` 並以手動參考匯率換算為 `TWD`。
5. **分期付款與負債管理**：追蹤總金額、期數、已繳期數、每期金額與剩餘負債。
6. **資產總覽（防重複計算）**：整合銀行現金＋股票市值＋外幣換算−分期負債＝淨資產；儲蓄目標不重複計入總資產。
7. **Firebase Auth 與 Cloud Firestore**：支援 Email/密碼及 Google 登入，並同步雲端資料。
8. **嚴格私人資料隔離**：所有私人資料存放於 `/users/{uid}/**`，僅限本人讀寫。
9. **教授唯讀示範存取**：教授 `willy117@gmail.com`（須通過 Email 驗證或 Google 登入）僅能唯讀存取獨立的 `/sharedDemos/final-project-demo`，不得存取任何私人資料。

### 加分功能
- 每月預算設定與超支警示（≥80% 黃燈、>100% 紅燈）
- 儲蓄目標與完成進度追蹤
- 收支分類圓餅圖（可切換支出／收入）
- 收支趨勢圖（逐日／各月長條圖＋累計結餘折線圖）
- 記帳關鍵字搜尋、類型／分類／日期區間篩選
- 安全 CSV 匯出（含 UTF-8 BOM 與公式注入防護）
- 投資資產配置圖與成本市值比較圖
- 雙向匯率換算工具（TWD / USD / JPY / EUR）
- 分期付款試算工具（支援 0% 零利率與本息平均攤還）
- 一鍵載入獨立的 2026 期末展示範例資料（不覆蓋私人資料）

## 專案文件
- [產品需求文件 (docs/PRD.md)](./docs/PRD.md)
- [系統架構文件 (docs/architecture.md)](./docs/architecture.md)
- [Firestore 安全規則 (firestore.rules)](./firestore.rules)

## 本機開發步驟

```bash
# 1. 安裝套件
npm install

# 2. （選填）複製環境變數範本並填入 Firebase 設定
# 若尚未填寫，系統會自動啟用「本機隔離模式」，仍可完整測試所有功能與範例資料。
cp .env.example .env.local

# 3. 啟動開發伺服器
npm run dev

# 4. TypeScript 型別檢查與正式建置
npm run typecheck
npm run build
```

## 手動設定 Firebase 步驟

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立或開啟專案。
2. 啟用 **Authentication**：
   - 啟用 **電子郵件/密碼** 登入方式。
   - 啟用 **Google** 登入方式（推薦教授使用以自動通過 `email_verified`）。
   - 於 **Settings → Authorized domains** 新增 GitHub Pages 網域（例如 `qin1114024-lab.github.io`）。
3. 啟用 **Cloud Firestore**（建立資料庫）。
4. 部署安全規則：
   - 方式 A：在 Firebase Console → Firestore Database → Rules 貼上 [firestore.rules](./firestore.rules) 內容並發布。
   - 方式 B：使用 Firebase CLI 執行 `firebase deploy --only firestore:rules`。
5. 取得 Web App 設定值（`apiKey`、`authDomain`、`projectId`、`storageBucket`、`messagingSenderId`、`appId`），填入本機 `.env.local`（切勿提交至 GitHub）。
6. 發布教授唯讀示範資料：
   - 以學生帳號登入後，切換至「展示範例」確認內容無誤，再至「資料與權限」頁面點擊 **「發布目前範例資料給教授唯讀」**。
   - 該操作僅會將標記 `isDemo: true` 之示範資料寫入 `/sharedDemos/final-project-demo`，絕不含任何私人資料。

## 手動設定 GitHub Pages 部署步驟

1. 確認 GitHub Repository → **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
2. （若要於線上啟用 Firebase 雲端功能）前往 Repository → **Settings → Secrets and variables → Actions**，新增以下 Repository Secrets：
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. 確認 [vite.config.ts](./vite.config.ts) 的 `base` 為 `'/finance2/'`。
4. 推送至 `main` 分支後，GitHub Actions（[.github/workflows/deploy.yml](./.github/workflows/deploy.yml)）會自動執行型別檢查、建置與部署至 `https://<帳號>.github.io/finance2/`。

## 注意事項
- **非即時行情**：所有股票參考價與匯率皆為手動設定值，不依賴付費 API。
- **不暴露金鑰**：前端已移除 Gemini API Key 注入，改採本機規則式財務診斷引擎。
- **舊檔提醒**：專案中既有的 `.github/workflows/mai` 非有效 YAML 工作流檔案（無 `.yml` 副檔名），GitHub Actions 不會執行它，正式部署請以 `.github/workflows/deploy.yml` 為準。
