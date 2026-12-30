# 系統架構文件（Architecture）— WealthWisdom (`finance2`)

## 1. 技術架構總覽

| 層級 | 技術選型 | 說明 |
| :--- | :--- | :--- |
| 前端框架 | React 19 + TypeScript 5.8 + Vite 6 | SPA 架構，以狀態路由避免 GitHub Pages 子路徑重新整理 404 |
| 樣式與圖示 | Tailwind CSS + Lucide React | 繁體中文響應式介面，支援桌面／平板／手機瀏覽 |
| 資料視覺化 | Recharts 3.6 | 圓餅圖、長條圖、折線圖呈現收支與資產配置 |
| 認證與資料庫 | Firebase Auth + Cloud Firestore (SDK v12) | 透過 `VITE_FIREBASE_*` 環境變數注入，支援本機隔離模式回退 |
| 財務診斷引擎 | 本機規則式引擎 (`geminiService.ts`) | 零付費 API、無須暴露金鑰即可產生結構化財務分析 |
| 部署平台 | GitHub Pages (`base: '/finance2/'`) | 透過 `.github/workflows/deploy.yml` 自動建置與部署 |

```mermaid
flowchart TD
    User["使用者瀏覽器"] --> UI["React 19 UI (pages/*)"]
    UI --> AuthSvc["認證服務 (services/auth.ts)"]
    UI --> StoreSvc["資料服務 (services/storage.ts)"]
    UI --> Calc["財務計算引擎 (utils/finance.ts)"]
    UI --> LocalAI["本機診斷引擎 (geminiService.ts)"]

    AuthSvc --> FBAuth["Firebase Authentication"]
    StoreSvc -->|"私人資料 /users/{uid}/**"| FSPrivate["Cloud Firestore 私人區"]
    StoreSvc -->|"獨立示範 /sharedDemos/final-project-demo"| FSDemo["Cloud Firestore 共享示範區"]
    StoreSvc -.->|"未設定 Firebase 時回退"| LS["瀏覽器 localStorage (依 UID 隔離)"]

    FBAuth --> Rules["Firestore Security Rules"]
    Rules --> FSPrivate
    Rules --> FSDemo
```

---

## 2. 資產負債與防重複計算模型

為了確保 FinTech 系統的會計正確性，淨資產計算遵循以下嚴格邊界：

$$\text{總資產} = \text{台幣銀行與現金帳戶} + \text{股票投資市值（換算 TWD）} + \text{外幣資產市值（換算 TWD）}$$

$$\text{總負債} = \sum \text{各分期付款專案剩餘應繳負債}$$

$$\text{淨資產} = \text{總資產} - \text{總負債}$$

| 項目 | 模組 | 是否計入總資產 | 備註 |
| :--- | :--- | :--- | :--- |
| 台幣銀行／現金帳戶 | `Accounts` | ✅ 是 | 僅限 TWD 現金與帳戶餘額，與收支記帳連動 |
| 台股／美股持股 | `Investments` | ✅ 是 | 依 `總股數 × 手動參考現價 × 匯率` 計算 |
| 外幣資產 (USD/JPY/EUR) | `Currencies` | ✅ 是 | 獨立外幣模組管理，不重複建入銀行帳戶 |
| 分期付款剩餘負債 | `Installments` | ❌ 否（列為負債扣除） | 依剩餘期數與每期金額計算 |
| 儲蓄目標累積金額 | `Goals` | ❌ 否（僅虛擬追蹤） | 資金已存在於銀行帳戶中，避免重複計算 |

---

## 3. Firestore 資料結構

### 3.1 私人財務資料（嚴格隔離）
```text
/users/{userId}                        # 使用者基本資料（uid, email, displayName, updatedAt）
  /accounts/{accountId}                # 銀行/現金帳戶
  /transactions/{transactionId}        # 收入與支出明細
  /budgets/{budgetId}                  # 每月分類預算
  /goals/{goalId}                      # 儲蓄目標
  /stockTrades/{tradeId}               # 股票多次買入批次紀錄
  /fxAssets/{assetId}                  # 外幣資產 (USD / JPY / EUR)
  /installments/{installmentId}        # 分期付款專案
  /settings/market                     # 手動參考股價與匯率（非即時）
```

### 3.2 獨立授權示範資料
```text
/sharedDemos/final-project-demo
  - ownerUid: string                   # 發布者 UID
  - ownerEmail: string                 # 發布者 Email
  - isDemo: true                       # 強制標記為範例
  - allowedViewers: ["willy117@gmail.com"]
  - updatedAt: string
  - snapshot: WorkspaceData            # 獨立示範資料快照（絕不含私人資料）
```

---

## 4. 安全控制與存取規則設計

```mermaid
sequenceDiagram
    participant Prof as 教授 (willy117@gmail.com)
    participant Auth as Firebase Auth
    participant Rules as firestore.rules
    participant FS as Firestore

    Prof->>Auth: Google 登入（email_verified = true）
    Prof->>FS: 請求讀取 /users/{studentUid}/transactions
    FS->>Rules: 檢查 request.auth.uid == studentUid
    Rules-->>Prof: DENY (403 權限拒絕)

    Prof->>FS: 請求讀取 /sharedDemos/final-project-demo
    FS->>Rules: 檢查 isDemo==true & email_verified==true & email in allowedViewers
    Rules-->>Prof: ALLOW (唯讀)

    Prof->>FS: 請求寫入 /sharedDemos/final-project-demo
    FS->>Rules: 檢查 ownerUid == request.auth.uid
    Rules-->>Prof: DENY (禁止修改)
```

### 其他安全強化
1. **移除寫死 ID**：徹底移除舊版 `'user-123'`、`'user-new'`、`'user1'` 等硬編碼使用者 ID。
2. **不暴露私密金鑰**：移除 `vite.config.ts` 中將 `GEMINI_API_KEY` 注入前端 bundle 的設定，避免金鑰公開於 GitHub Pages。
3. **CSV 公式注入防護**：匯出 CSV 時自動對 `=`, `+`, `-`, `@` 開頭之文字欄位進行跳脫與 RFC-4180 引號包覆。
4. **Email 驗證防冒用**：教授帳號授權規則強制檢查 `request.auth.token.email_verified == true`，防止他人以未驗證之相同 Email 冒充。

---

## 5. 目錄結構

```text
finance2/
├── .github/workflows/deploy.yml   # GitHub Pages 自動部署工作流
├── .env.example                   # Firebase 前端環境變數範本
├── docs/
│   ├── PRD.md                     # 產品需求文件
│   └── architecture.md            # 系統架構文件
├── pages/
│   ├── Accounts.tsx               # 銀行與現金帳戶
│   ├── Budgets.tsx                # 每月預算與超支提醒
│   ├── Currencies.tsx             # 外幣資產與匯率換算工具
│   ├── Dashboard.tsx              # 資產總覽儀表板
│   ├── Goals.tsx                  # 儲蓄目標與進度
│   ├── Installments.tsx           # 分期付款負債與試算工具
│   ├── Investments.tsx            # 台股/美股投資管理
│   ├── Login.tsx                  # Firebase / 本機登入
│   ├── Register.tsx               # 帳號註冊與驗證提示
│   ├── Reports.tsx                # 收支報表、圖表與財務診斷
│   ├── Settings.tsx               # 資料隔離、範例資料與教授授權
│   └── Transactions.tsx           # 日常記帳、篩選與 CSV 匯出
├── services/
│   ├── auth.ts                    # Firebase Auth 封裝
│   └── storage.ts                 # Firestore 同步與獨立沙盒管理
├── utils/
│   ├── demoData.ts                # 教授指定 2026 期末展示資料
│   └── finance.ts                 # 均價、匯率、分期、淨資產與 CSV 計算
├── App.tsx                        # 主版面與雙模式（私人/範例）狀態管理
├── constants.tsx                  # 分類、幣別、預設非即時參考值與常數
├── firebase.ts                    # Firebase 環境變數初始化
├── firebase.json                  # Firebase 設定檔
├── firestore.rules                # Firestore 安全規則
├── geminiService.ts               # 免 API 金鑰本機財務診斷引擎
├── types.ts                       # TypeScript 型別定義
└── vite.config.ts                 # Vite 設定（base: '/finance2/'）
```
