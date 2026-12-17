# Railway 上線部署指南（Connect Coach v2）

這份指南帶你全程在 **Railway 網頁介面** 完成上線，**不需在電腦打任何指令**。
初期可先用 **Railway Free Plan（每月 $0、免信用卡）** 試跑，準備正式收客時再一鍵升級 **Hobby（US$5/月）** 並綁定自訂域名。

---

## 第一步：建立專案與 PostgreSQL 資料庫

1. 前往 [railway.com](https://railway.com) 並使用你的 **GitHub 帳號**登入。
2. 點選 **New Project** → **Deploy from GitHub repo**。
3. 選擇 **`kary-lky/Connect-Coach`**。
   - 如暫未看到該 repo，請點 **Configure GitHub App** 授權 Railway 讀取你的倉庫。
4. 在畫布按右上角 **+ Create** → **Database** → **Add PostgreSQL**。
5. 等幾秒讓 Postgres 啟動完成。

---

## 第二步：建立私密檔案儲存（Railway Bucket，10GB 免費額度）

用來安全存放教練資歷證書及學員 FPS / PayMe 付款截圖，確保日後更新程式碼檔案也不會遺失。

1. 在同一個 Project 畫布按 **+ Create** → **Bucket**（地區建議選 **Singapore / Southeast Asia**）。
2. 點開建立好的 Bucket → 進入 **Credentials** 分頁，點 **Add to Service**，選擇你的 **Connect Coach Web Service**（權限選 Read & Write）。
   - Railway 會自動把 `BUCKET`、`ENDPOINT`、`ACCESS_KEY_ID`、`SECRET_ACCESS_KEY`、`REGION` 等變數接駁到你的 Web Service。
   - *註*：若 Credentials 頁面顯示需要 Path-Style URL，請另外於 Web Service 加上 `S3_FORCE_PATH_STYLE=true`（新版 Railway Bucket 預設為 Virtual-hosted style，不用加）。

---

## 第三步：設定部署分支與環境變數

點開你的 **Connect Coach Web Service**（由 GitHub 建立的那個方塊）：

### A. 指定部署 `v2` 分支
1. 進入 **Settings** → **Source**。
2. 將 **Branch** 由 `main` 改為 **`v2`**。
   - Railway 會自動讀取專案內的 `Dockerfile` 與 `railway.toml`。

### B. 填入環境變數（Variables）
進入 **Variables** 分頁 → **New Variable**（或點 **Raw Editor** 一次貼上並修改數值）：

```env
DATABASE_URL=${{Postgres.DATABASE_URL}}
AUTH_SECRET=請換成至少32字元的隨機亂數字串
AUTH_TRUST_HOST=true
FORCE_HTTPS=true

SEED_ADMIN_EMAIL=你的管理員電郵@example.com
SEED_ADMIN_PASSWORD=請設定至少10碼高強度密碼
SEED_DEMO=false

PLATFORM_FPS_ID=你的轉數快ID或電話
PLATFORM_PAYME_LINK=https://payme.hsbc/你的連結
```

> **提示**：
> - `AUTH_SECRET` 請用高強度隨機字串（例如用密碼管理器產生 32–48 位英數亂碼，切勿使用範例字串）。
> - 若想先用示範教練測試，可暫時設 `SEED_DEMO=true`，正式營運前再改回 `false` 並清理測試資料。
> - `DATABASE_URL` 請直接使用 Railway 變數引用 `${{Postgres.DATABASE_URL}}`。

---

## 第四步：開啟公開 HTTPS 網址並驗證上線

1. 進入 Web Service → **Settings** → **Networking** → **Public Networking** → 點擊 **Generate Domain**。
2. Railway 會分配一個免費 HTTPS 網址（例如 `connect-coach-production.up.railway.app`）。
3. 回到 **Deployments** 查看最新建置紀錄，確認狀態變成綠色 **Active**（代表開機已自動完成資料庫 migration、`seed.js` 建立管理員，且 `/api/health` 通過健康檢查）。
4. 開啟該網址測試：
   - 首頁與中英切換正常；
   - 以你設定的 `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` 登入 `/admin`；
   - 用手機 Safari / Chrome 打開可「加入主畫面」安裝為 PWA App。

---

## 第五步：準備正式商轉時必做項目

1. **將 GitHub 倉庫設為 Private**：
   前往 GitHub → `kary-lky/Connect-Coach` → **Settings** → **Danger Zone** → **Change repository visibility → Make private**（因為 `main` 分支保留了舊版備份）。
2. **升級 Railway Hobby（US$5/月）**：
   解鎖 **24/7 不休眠**、選擇 **Singapore 機房**（香港連線延遲最低），並建議在 Workspace **Usage Limits** 設定每月預算上限。
3. **綁定自訂域名（Custom Domain）**：
   - 於域名商（如 Cloudflare / Porkbun / HKDNR）購買域名後，在 Railway Web Service → **Settings** → **Networking** → **Custom Domain** 輸入域名並貼上對應 DNS 紀錄。
   - 在 **Variables** 新增 `AUTH_URL=https://你的正式域名`（Railway 會自動重啟並免費簽發 SSL 憑證）。
4. **接駁 SMTP 電郵（讓忘記密碼正式生效）**：
   申請 Resend / Postmark / SendGrid，於 Variables 補上：
   ```env
   SMTP_HOST=smtp.resend.com
   SMTP_PORT=587
   SMTP_USER=resend
   SMTP_PASS=你的SMTP密碼或API_KEY
   MAIL_FROM=Connect Coach <no-reply@你的正式域名>
   ```
5. **日常營運提醒**：
   - **資料庫備份**：Railway Postgres 分頁可開啟定期備份（Backups）。
   - **未來更新程式**：只需把修改推上 GitHub `v2` 分支，Railway 會自動重新建置並平滑上線，既有資料庫與 Bucket 證書／收據全部保留。
