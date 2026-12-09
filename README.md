# TerraPulse.github.io
# 🌾 AgriSmart (TerraPulse) — Smart Farming & Agri-Intelligence Suite

**Grow • Innovate • Sustain**

AgriSmart is a lightweight, multi-page agricultural decision-support web application built with vanilla HTML, CSS, and JavaScript. It empowers farmers and agronomists with real-time weather telemetry, mandi market benchmarks, soil health diagnostics, AI symptom triage, and precision irrigation/fertilizer scheduling.

---

## ✨ Key Modules & Features

| Module | File | Description |
| :--- | :--- | :--- |
| **Command Center & Hub** | `index.html` | Unified dashboard featuring live city weather sync (via Open-Meteo), pesticide spray status indicators, and quick launchers for all 9 farming tools. |
| **AI Crop Doctor & Recommender** | `crop-doctor.html` | Two-in-one diagnostic tool: (1) Visual leaf photo preview + symptom-based pest/disease triage with organic & chemical treatments; (2) Soil pH, Nitrogen, season, and water-based crop ranking. |
| **Crop Encyclopedia** | `crops.html` | Filterable catalog (Rabi, Kharif, Annual) covering 8 major Indian crops (Wheat, Rice, Maize, Mustard, Cotton, Sugarcane, Soybean, Potato) with NPK targets, seed rates, varieties, and MSP benchmarks. |
| **Smart Irrigation & NPK Scheduler** | `irrigation.html` | Calculates per-cycle water volume (in kiloliters), watering intervals by soil texture, drip/sprinkler water savings, and converts crop NPK requirements into 50 kg bags of **DAP, Urea, and MOP**. |
| **Live Mandi Price Finder** | `mandi.html` | Compares wholesale min/max/modal market prices across major Indian mandis with MSP comparison. |
| **Crop Profit & ROI Calculator** | `profit.html` | Estimates net profit, ROI %, break-even pricing, and input costs per acre. |
| **Weather & Spray Advisory** | `weather.html` | 7-day forecast, rain probability tracking, and spray window scoring. |
| **Smart Soil & NPK Lab** | `soil.html` | Evaluates soil pH and N-P-K readings and syncs soil profiles across modules via `localStorage`. |
| **Seed Lab & Govt Schemes** | `seeds.html`, `schemes.html` | Seed germination adjustment calculator and MSP / government scheme reference portals. |

---

## 📁 Project Structure

```text
agrismart/
├── index.html          # Main landing page, Live Field Pulse & tool hub
├── crop-doctor.html    # Pest/disease symptom triage & crop recommender
├── crops.html          # Filterable crop encyclopedia & cultivation guides
├── irrigation.html     # Water volume & 50 kg fertilizer bag calculator
├── mandi.html          # Wholesale mandi price comparison
├── profit.html         # Crop profitability & ROI calculator
├── weather.html        # 7-day forecast & spray window advisory
├── soil.html           # Soil pH & NPK diagnostic lab
├── seeds.html          # Seed germination & sowing rate calculator
├── schemes.html        # MSP rates & farmer welfare schemes
├── data.js             # Shared agricultural knowledge base (crops, symptoms, mandi fallback data)
├── script.js           # Shared state management (localStorage), navigation chrome & UI helpers
├── style.css           # Global theme, responsive grids & component styling
├── Logo.png            # AgriSmart brand logo
└── Image1.jpg - 4.jpg  # Banner & hero background photography
