# Roadmap Planet

在星球總覽建立或選擇自己的計畫。完成階段會推進星球生態，並在達成里程碑時發現漫步生物。從星球畫面可以返回總覽，也可以在上方直接切換其他星球。

在 3D 畫面拖曳可旋轉星球，使用滾輪、雙指或畫面上的「−」「+」可縮放，範圍為 35% 至 160%。點擊縮放百分比可恢復 100%。星球、階段與圖鑑進度儲存在同一瀏覽器。

## 生物資料與圖片

72 種生物依星域和生物 ID 分類。每個星域的 `catalog.js` 可用生物名稱、家族或稀有度查找，並設定一般與色違版本的圖片檔名。

| 星域 | 資料與圖片 |
| --- | --- |
| 翡翠星域 | [emerald](assets/creatures/emerald/) |
| 櫻花星域 | [sakura](assets/creatures/sakura/) |
| 琥珀綠洲 | [amber](assets/creatures/amber/) |
| 極光冰原 | [aurora](assets/creatures/aurora/) |
| 星雲珊瑚 | [nebula](assets/creatures/nebula/) |
| 熔岩鍛爐 | [magma](assets/creatures/magma/) |
| 浮空秘境 | [aether](assets/creatures/aether/) |
| 星辰聖殿 | [astral](assets/creatures/astral/) |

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

開啟 [http://localhost:8000](http://localhost:8000)。Three.js r183.2 隨專案提供，進入星球時才會載入。瀏覽器缺少 WebGL 2 時會顯示星球預覽，階段與生物圖鑑仍可操作。

若變更 HTML 或 JavaScript 裡的 Tailwind 類別，重新產生靜態樣式表：

```sh
npx tailwindcss@3.4.19 -i styles/tailwind.css -o styles/utilities.css --content 'index.html,js/*.js' --minify
```
