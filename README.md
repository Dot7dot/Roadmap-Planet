# Roadmap Planet

在星球總覽建立或選擇自己的計畫。完成階段會推進星球生態，並在達成里程碑時發現漫步生物。從星球畫面可以返回總覽，也可以在上方直接切換其他星球。

在 3D 畫面拖曳可旋轉星球，使用滾輪、雙指或畫面上的「−」「+」可縮放，範圍為 35% 至 300%。點擊縮放百分比可恢復 100%。星球、階段與圖鑑進度儲存在同一瀏覽器。

鍵盤焦點移到星球時，可用方向鍵旋轉。按 Esc 可關閉目前的對話框，焦點會回到開啟它的控制項。

每個星域有自己的地形、表面紋理與地標。星球 ID 決定地貌，同星域的個別星球也會有不同的山脈、海岸和盆地。各星域的設定在 [js/environments](js/environments/)。

## 生物資料與圖片

88 種生物依星域和生物 ID 分類。圖鑑可按一般、大型與巨型篩選。每個星域的 `catalog.js` 可用生物名稱、家族或稀有度查找，並設定一般與色違版本的圖片檔名。

每個星域各有一種大型與巨型生物，在星球進度達到 60% 與 100% 時出現。已達進度的星球進入後也會發現牠們。體長依同星域的同家族參考物種計算，大型為 4 倍，巨型為 8 倍。3D 貼紙採較小的放大比例，圖鑑內的比例尺顯示實際體長。

| 星域 | 大型 | 巨型 | 資料與圖片 |
| --- | --- | --- | --- |
| 翡翠星域 | 森冠陸龜（3.12 m） | 林海背鯨（16.8 m） | [emerald](assets/creatures/emerald/) |
| 櫻花星域 | 花冠翼狐（3.36 m） | 千櫻天幕蛾（4.96 m） | [sakura](assets/creatures/sakura/) |
| 琥珀綠洲 | 砂脊棘守宮（2.24 m） | 琥珀碑甲龜（7.36 m） | [amber](assets/creatures/amber/) |
| 極光冰原 | 冰柱鎧螯蟹（1.6 m） | 極光冰脊鯨（22.4 m） | [aurora](assets/creatures/aurora/) |
| 星雲珊瑚 | 虹穹水母（1.92 m） | 星礁堡壘蟹（3.68 m） | [nebula](assets/creatures/nebula/) |
| 熔岩鍛爐 | 熔脊陸龜（3.84 m） | 火山冠守宮（4.8 m） | [magma](assets/creatures/magma/) |
| 浮空秘境 | 馱雲絨獸（1.12 m） | 天帆風鈴水母（3.68 m） | [aether](assets/creatures/aether/) |
| 星辰聖殿 | 星環史萊姆（1.44 m） | 天狼星冕狐（7.6 m） | [astral](assets/creatures/astral/) |

### 在 GitHub 更換圖片

1. 打開星域的 `catalog.js`，用名稱找到生物 ID。例如翡翠水母的 ID 是 `emerald-1`。
2. 在該生物的資料夾選 **Add file → Upload files**，上傳同名圖片來替換。翡翠水母的檔案位於 [assets/creatures/emerald/emerald-1/](assets/creatures/emerald/emerald-1/)，其中 `normal.webp` 是一般種，`shiny.webp` 是色違種。
3. 若使用其他檔名或格式，例如 `my-water-jelly.png`，上傳到該生物的資料夾後，把 `catalog.js` 該筆資料的 `images.normal` 改成 `"my-water-jelly.png"`。更換色違圖時編輯 `images.shiny`。

圖片部署後，圖鑑、發現視窗和星球上的 3D 貼紙都會讀取新圖。建議使用透明背景、接近正方形的 PNG 或 WebP。保留生物 ID 可繼續對應既有的收集紀錄。

## 本機開發

專案可以直接部署到 GitHub Pages。在本機以 HTTP 預覽：

```sh
python3 -m http.server 8000
```

開啟 [http://localhost:8000](http://localhost:8000)。Three.js r183.2 隨專案提供，進入星球時才會載入。WebGL 2 無法啟動時會使用相容模式，保留星球旋轉、縮放和生物顯示。

若變更 HTML 或 JavaScript 裡的 Tailwind 類別，重新產生靜態樣式表：

```sh
npx tailwindcss@3.4.19 -i styles/tailwind.css -o styles/utilities.css --content 'index.html,js/*.js' --minify
```
