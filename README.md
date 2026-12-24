# 尋味台灣｜台灣權威美食與公信力出處檢索指南

依台灣 **22 縣市 × 368 鄉鎮市區**與 **Google 價位標籤（`$` / `$$` / `$$$` / `$$$$`）** 搜尋美食，結合《臺灣米其林指南 2026》、葉穎儒 1,097 間 Google 地圖美食清單與《500盤／500碗》等可點擊查證的推薦出處，並串聯即時 Google 星等、總評論數、顧客評論與互動地圖。

## 功能特色

- **台灣 22 縣市與 368 行政區連動篩選**：完整涵蓋全台直轄市、縣市與離島鄉鎮市區。
- **價位標籤與預估均消**：支援 Google 地圖 `$` / `$$` / `$$$` / `$$$$` 價位篩選。
- **公信力推薦出處與可點擊證明**：每間精選餐廳明確標示推薦單位／美食家與原始出處連結。
- **即時 Google 評分與顧客評論**：支援依 Google 星等與評論數排名，展開詳情即可查看營業時間與精選 Google 評論。
- **互動地圖並排檢視**：以不同色標區分米其林、葉穎儒清單、500盤／500碗與 Google 即時探索。
- **口袋名單收藏與社群驗證投稿**：Google 登入後可收藏喜愛的餐廳，並投稿附帶證明連結的美食推薦。

## 部署到 Cloudflare Pages（從 GitHub 一鍵連接）

本專案已內建 `functions/api/*`（Cloudflare Pages Functions），前端與後端 API 代理可一次部署完成：

1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 選擇此 GitHub Repository（`taiwan-gourmet-finder`）。
3. **Build 設定**：
   - **Framework preset**：`Vite`
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - **Node version**：建議設定環境變數 `NODE_VERSION=22`
4. **Environment variables（Production 與 Preview 皆建議設定）**：
   - `VITE_GOOGLE_MAPS_API_KEY`：瀏覽器地圖金鑰（Maps JavaScript API）
   - `VITE_GOOGLE_MAPS_MAP_ID`：`DEMO_MAP_ID`（或自訂 Cloud Map ID）
   - `GOOGLE_MAPS_API_KEY`：後端伺服器金鑰（**建議勾選 Encrypt 加密儲存**，僅開啟 `places.googleapis.com`）
5. 點擊 **Save and Deploy** 即可上線！

### 上線後授權網域（讓地圖與 Google 登入正常運作）

Cloudflare Pages 建置完成後會取得 `https://<你的專案名>.pages.dev`（或你綁定的自訂網域）：
1. **Google Maps 瀏覽器金鑰（HTTP 參照網址）**：將 `https://<你的網域>/*` 加入瀏覽器金鑰的允許來源清單。
2. **Firebase Auth 授權網域**：將 `<你的網域>` 加入 Firebase Authentication 的 Authorized Domains，即可在該網址正常使用 Google 登入。

## 每週一凌晨 2:00 自動查核 Google 地圖營業狀態

本專案已內建 GitHub Actions 排程（`.github/workflows/weekly-verify-open-status.yml`），將於**每週一台灣時間凌晨 02:00（UTC 週日 18:00）**自動透過 Google Places API 查核名單營業狀態，若店家顯示 `CLOSED_PERMANENTLY`（永久歇業）將自動從名錄移除並提交更新：

1. 在 GitHub Repository 進入 **Settings → Secrets and variables → Actions → New repository secret**。
2. 新增 Secret：Name 填 `GOOGLE_MAPS_API_KEY`，Value 貼上你的 Google Maps Server Key（限縮為 `places.googleapis.com`）。
3. 之後每週一凌晨 2:00 會自動增量驗證並推回 `main`（觸發 Cloudflare Pages 自動更新），也可隨時在 GitHub **Actions** 頁面手動按 **Run workflow** 執行。

## 本地開發

```bash
cp .env.example .env
# 填入 .env 內的 Google Maps Client Key 與 Server Key
npm install
npm run server   # 啟動後端 API 代理（http://localhost:3001）
npm run dev      # 啟動 Vite 前端開發伺服器（http://localhost:5173）
```
