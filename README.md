# GOAL RUSH 閃電足球

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/cassim1030/goal-rush/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/cassim1030/goal-rush/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

3v3 街頭足球閃電戰：2 分鐘一場，先到 5 球獲勝，平手打黃金進球。
你帶藍鯊隊對抗 AI 紅狐隊，帶球、衝刺、蓄力重砲射門、滑鼠點擊傳球，
門將會飛身撲救。鍵盤＋滑鼠就能玩，一看就懂。

## 玩法

- **移動**：WASD / 方向鍵（自動切換離球最近的隊友，Tab 手動換人）
- **射門**：空白鍵，按住蓄力，滑鼠瞄準角度，放開重砲
- **傳球**：滑鼠點擊，自動傳給該方向最順的隊友
- **衝刺**：Shift（體力條見球員腳下）
- **暫停**：P　·　**靜音**：M　·　**重開**：R

## 規則

- 2:00 倒數，進球、撲救、射門數都記在記分板上
- 先到 5 球直接獲勝；時間到比數相同，下一球就是黃金進球
- 邊線有牆，球不出界，比賽節奏不停

## 技術

- 純靜態檔案（`game/`），無 build 步驟、無外部請求、無圖片素材：
  球場、球員、觀眾、音效全部用 Canvas / WebAudio 即時畫出、合成
- `game/src/` 分檔：`config.js` 常數、`audio.js` 合成音效、`input.js` 鍵鼠、
  `world.js` 物理＋AI＋比賽流程、`render.js` 繪製、`main.js` 主迴圈
- 本機試玩：`node serve.ts`，開 http://localhost:8080

## 交件驗證（實測結果）

- Headless Chrome 實測通過：標題 → 倒數 → 開賽 → 移動 → 蓄力射門
  （射門數 +1、球速 612）→ 暫停／恢復 → 藍方進球 → 紅方進球 →
  平手進黃金進球 → 金球獲勝 → 終場 2:1 → R 重開，**零 page error**
- 4 張截圖皆為遊戲本體實機渲染（1280×720 JPEG，各 66–99 KiB）
- `MAKEFUN_OUTPUT_DIR=out node main.ts` 寫出 `dossier.json` 無拒絕

## 比賽

make.fun「Best Soccer Game」（$100），截止 2026-12-08 24:00 台北時間。
