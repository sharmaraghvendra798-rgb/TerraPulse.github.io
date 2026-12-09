/* =========================================================
   TerraPulse / AgriSmart — All-India Universal Runtime
   Responds across all 28 States, 8 UTs, any City & any Data
   ========================================================= */

const TERRA_TOOLS = [
    { href: "mandi.html", icon: "📊", title: "AI Mandi Price Finder", desc: "All-India rates, MSP & custom data" },
    { href: "profit.html", icon: "💰", title: "Crop Profit & ROI Calc", desc: "Expense breakdown & net return" },
    { href: "weather.html", icon: "⛅", title: "Weather & Spray Advisory", desc: "Any state/city 7-day forecast" },
    { href: "soil.html", icon: "🧪", title: "Smart Soil & NPK Lab", desc: "pH, NPK health score & fixes" },
    { href: "crops.html", icon: "🌾", title: "Crop Encyclopedia", desc: "All crops, sowing & pest guides" },
    { href: "seeds.html", icon: "🌱", title: "Seed Germination & Rate", desc: "Lot viability & per-acre seed kg" },
    { href: "crop-doctor.html", icon: "🩺", title: "AI Crop Doctor & Advisor", desc: "Symptom triage & crop recommender" },
    { href: "irrigation.html", icon: "💧", title: "Irrigation & NPK Scheduler", desc: "Water liters & Urea/DAP bag plan" },
    { href: "schemes.html", icon: "🏛️", title: "Govt Schemes & KCC Hub", desc: "PMFBY insurance, KCC & MSP" },
    { href: "life-bridge.html", icon: "🌉", title: "Gemini Life Bridge", desc: "Unstructured notes/data to action" }
];

const TERRA_STORAGE_KEY = "terrapulse_farm_state_v1";

window.getTerraState = function () {
    try {
        const primary = localStorage.getItem(TERRA_STORAGE_KEY);
        if (primary) return JSON.parse(primary) || {};
        const legacy = localStorage.getItem("terraPulseState");
        if (legacy) {
            const parsed = JSON.parse(legacy) || {};
            localStorage.setItem(TERRA_STORAGE_KEY, JSON.stringify(parsed));
            return parsed;
        }
        return {};
    } catch {
        return {};
    }
};

window.saveTerraState = function (patch) {
    try {
        const next = { ...window.getTerraState(), ...(patch || {}) };
        localStorage.setItem(TERRA_STORAGE_KEY, JSON.stringify(next));
        localStorage.setItem("terraPulseState", JSON.stringify(next));
        return next;
    } catch {
        return patch || {};
    }
};

window.setTerraState = window.saveTerraState;

window.formatINR = function (value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "₹0";
    return "₹" + Math.round(num).toLocaleString("en-IN", { maximumFractionDigits: 0 });
};

window.numVal = function (id, fallback = 0) {
    const el = typeof id === "string" ? document.getElementById(id) : id;
    if (!el) return fallback;
    const raw = String(el.value ?? "").replace(/[^0-9.-]/g, "");
    const n = Number(raw);
    return Number.isFinite(n) && raw !== "" ? n : fallback;
};

window.escapeHtml = function (str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

window.getQueryParam = function (key) {
    return new URLSearchParams(window.location.search).get(key);
};

window.showResult = function (id, html) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = html;
    el.classList.add("show");
    el.style.display = "block";
};

function getCurrentPageFile() {
    const parts = window.location.pathname.split("/");
    const file = parts[parts.length - 1];
    return file || "index.html";
}

/* =========================================================
   State, City & Dynamic Crop Resolution
   ========================================================= */

window.resolveStateName = function (rawState) {
    const s = String(rawState ?? "").trim();
    if (!s || /^all(\s+india)?$/i.test(s)) return "All";
    const data = window.TERRA_DATA || {};
    const regions = data.indiaRegions || {};
    const aliases = data.stateAliases || {};

    const lower = s.toLowerCase();
    if (aliases[lower]) return aliases[lower];

    const exact = Object.keys(regions).find(k => k.toLowerCase() === lower);
    if (exact) return exact;

    const customStates = window.getCustomMandiRecords().map(r => r.state).filter(Boolean);
    const customExact = customStates.find(k => k.toLowerCase() === lower);
    if (customExact) return customExact;

    const partial = Object.keys(regions).find(k => k.toLowerCase().includes(lower) || lower.includes(k.toLowerCase()));
    if (partial) return partial;

    return s.replace(/\b\w/g, c => c.toUpperCase());
};

window.findStateForCity = function (cityQuery) {
    const q = String(cityQuery ?? "").trim().toLowerCase();
    if (!q) return "";
    const regions = (window.TERRA_DATA && TERRA_DATA.indiaRegions) || {};
    for (const [st, cities] of Object.entries(regions)) {
        if (st.toLowerCase() === q) return st;
        if (cities.some(c => c.toLowerCase() === q || c.toLowerCase().includes(q) || q.includes(c.toLowerCase()))) {
            return st;
        }
    }
    const customHit = window.getCustomMandiRecords().find(
        r => (r.market && r.market.toLowerCase().includes(q)) || (r.district && r.district.toLowerCase().includes(q))
    );
    return customHit ? customHit.state : "";
};

window.getAvailableStates = function () {
    const set = new Set(Object.keys((window.TERRA_DATA && TERRA_DATA.indiaRegions) || {}));
    const fb = (window.TERRA_DATA && TERRA_DATA.mandiFallback) || {};
    Object.values(fb).flat().forEach(r => { if (r?.state) set.add(r.state); });
    window.getCustomMandiRecords().forEach(r => {
        if (r.state && !/^all(\s+india)?$/i.test(r.state) && r.state !== "India") set.add(r.state);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
};

window.getCitiesForState = function (state) {
    const data = window.TERRA_DATA || {};
    const regions = data.indiaRegions || {};
    const resolved = window.resolveStateName(state);
    const set = new Set();

    if (resolved === "All") {
        Object.values(regions).forEach(list => list.forEach(c => set.add(c)));
    } else if (regions[resolved]) {
        regions[resolved].forEach(c => set.add(c));
    }

    const fb = data.mandiFallback || {};
    Object.values(fb).flat().forEach(r => {
        if (resolved === "All" || (r.state && r.state.toLowerCase() === resolved.toLowerCase())) {
            if (r.district) set.add(r.district);
            if (r.market) set.add(r.market);
        }
    });

    window.getCustomMandiRecords().forEach(r => {
        if (resolved === "All" || (r.state && r.state.toLowerCase() === resolved.toLowerCase())) {
            if (r.district) set.add(r.district);
            if (r.market) set.add(r.market);
        }
    });

    return [...set].sort((a, b) => a.localeCompare(b));
};

window.ensureCropMetadata = function (cropName, samplePrice = 2400) {
    const clean = String(cropName ?? "").trim();
    if (!clean || /^all(\s+crops|\s+commodities)?$/i.test(clean)) return null;
    if (!window.TERRA_DATA) window.TERRA_DATA = {};
    if (!window.TERRA_DATA.crops) window.TERRA_DATA.crops = {};

    const existingKey = Object.keys(window.TERRA_DATA.crops).find(k => k.toLowerCase() === clean.toLowerCase());
    if (existingKey) return window.TERRA_DATA.crops[existingKey];

    const storedCustomCrops = window.getTerraState().customCropMeta || {};
    const customMeta = storedCustomCrops[clean] || {
        icon: "🌱",
        season: "Kharif / Rabi",
        water: "Moderate (4–5 irrigations at critical stages)",
        waterLevel: "medium",
        soil: "Well-drained fertile loamy soil",
        phMin: 6.0,
        phMax: 7.5,
        npkPerAcre: { n: 45, p: 22, k: 20 },
        seedRateKgPerAcre: 15,
        seedCostPerKg: 90,
        avgYieldQtlPerAcre: 18,
        msp: Number.isFinite(Number(samplePrice)) && Number(samplePrice) > 0 ? Math.round(Number(samplePrice)) : 2400,
        duration: "100–130 days",
        varieties: "Regional High-Yield Varieties",
        pests: "General Aphids, Leaf Spot, Pod/Stem Borer",
        mandiName: clean,
        isCustom: true
    };
    window.TERRA_DATA.crops[clean] = customMeta;
    return customMeta;
};

window.hydrateDynamicCropsFromState = function () {
    const st = window.getTerraState();
    if (st.customCropMeta && typeof st.customCropMeta === "object") {
        Object.entries(st.customCropMeta).forEach(([name, meta]) => {
            if (window.TERRA_DATA && TERRA_DATA.crops && !TERRA_DATA.crops[name]) {
                TERRA_DATA.crops[name] = meta;
            }
        });
    }
    window.getCustomMandiRecords().forEach(r => {
        if (r.crop) window.ensureCropMetadata(r.crop, r.modal);
    });
};

window.getAvailableCrops = function () {
    window.hydrateDynamicCropsFromState();
    const set = new Set(Object.keys((window.TERRA_DATA && TERRA_DATA.crops) || {}));
    Object.keys((window.TERRA_DATA && TERRA_DATA.mandiFallback) || {}).forEach(c => set.add(c));
    window.getCustomMandiRecords().forEach(r => { if (r.crop) set.add(r.crop); });
    return [...set];
};

/* =========================================================
   Universal Data Normalizer & Any-Format Parser
   ========================================================= */

window.pickField = function (obj, aliases, fallback = "") {
    if (!obj || typeof obj !== "object") return fallback;
    const keys = Object.keys(obj);
    for (const alias of aliases) {
        const target = alias.toLowerCase().replace(/[^a-z0-9]/g, "");
        const matchedKey = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, "") === target);
        if (matchedKey !== undefined && obj[matchedKey] !== null && String(obj[matchedKey]).trim() !== "") {
            return obj[matchedKey];
        }
    }
    return fallback;
};

window.parseCleanNumber = function (val, fallback = 0) {
    if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
    const cleaned = String(val ?? "").replace(/[^0-9.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) && cleaned !== "" ? n : fallback;
};

window.normalizeMandiRecord = function (row, defaultCrop = "Wheat") {
    const modal = window.parseCleanNumber(
        window.pickField(row, ["modal", "modal_price", "modalPrice", "price", "rate", "avgPrice", "avg", "amount", "value", "msp"]),
        0
    );
    const rawMin = window.parseCleanNumber(
        window.pickField(row, ["min", "min_price", "minPrice", "low", "minimum"]),
        0
    );
    const rawMax = window.parseCleanNumber(
        window.pickField(row, ["max", "max_price", "maxPrice", "high", "maximum"]),
        0
    );

    const rawCrop = String(window.pickField(row, ["crop", "commodity", "item", "product", "produce", "name"], defaultCrop)).trim();
    const crop = rawCrop ? rawCrop.replace(/\b\w/g, c => c.toUpperCase()) : defaultCrop;

    let market = String(window.pickField(row, ["market", "mandi", "mandiName", "apmc", "center", "marketCenter", "place", "location"], "")).trim();
    let district = String(window.pickField(row, ["district", "dist", "city", "town", "tehsil", "taluka", "area"], "")).trim();
    let state = String(window.pickField(row, ["state", "region", "province", "ut", "stateName"], "")).trim();

    if (!market && district) market = district;
    if (!district && market) district = market;
    if (!market) market = "Custom Market";
    if (!state) state = window.findStateForCity(district || market) || "India";
    else state = window.resolveStateName(state);

    const effectiveModal = modal > 0 ? modal : (rawMax > 0 && rawMin > 0 ? Math.round((rawMax + rawMin) / 2) : (rawMax || rawMin));

    return {
        crop,
        market,
        district,
        state,
        min: rawMin > 0 ? rawMin : effectiveModal,
        max: rawMax > 0 ? rawMax : effectiveModal,
        modal: effectiveModal,
        variety: String(window.pickField(row, ["variety", "grade", "quality"], "")).trim(),
        arrivalDate: String(window.pickField(row, ["arrival_date", "arrivalDate", "date", "updatedAt"], "")).trim(),
        isCustom: Boolean(row.isCustom)
    };
};

window.getCustomMandiRecords = function () {
    const st = window.getTerraState();
    return Array.isArray(st.customMandiRecords) ? st.customMandiRecords : [];
};

window.addCustomMandiRecords = function (records, defaultCrop = "Wheat") {
    const existing = window.getCustomMandiRecords();
    const list = Array.isArray(records) ? records : [records];
    const normalized = list
        .map(r => ({ ...window.normalizeMandiRecord(r, defaultCrop), isCustom: true }))
        .filter(r => r.modal > 0);

    const customCropMeta = { ...(window.getTerraState().customCropMeta || {}) };
    normalized.forEach(r => {
        if (r.crop) {
            const meta = window.ensureCropMetadata(r.crop, r.modal);
            if (meta && meta.isCustom) customCropMeta[r.crop] = meta;
        }
    });

    window.saveTerraState({
        customMandiRecords: [...normalized, ...existing],
        customCropMeta
    });
    return normalized.length;
};

function splitDelimitedLine(line, delimiter) {
    const cells = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === delimiter && !inQuotes) {
            cells.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells.map(c => c.replace(/^"|"$/g, "").trim());
}

function isNumericToken(val) {
    const s = String(val ?? "").trim();
    if (!s) return false;
    const cleaned = s.replace(/[₹,\s]/g, "").replace(/^Rs\.?/i, "");
    return /^[+-]?\d+(\.\d+)?$/.test(cleaned);
}

window.parseAnyInputData = function (rawText, defaultCrop = "Wheat") {
    const text = String(rawText ?? "").trim();
    if (!text) return [];

    // 1. JSON (array, wrapped object, single object, or dictionary map)
    if (text.startsWith("[") || text.startsWith("{")) {
        try {
            const parsed = JSON.parse(text);
            const extractList = (obj) => {
                if (Array.isArray(obj)) return obj;
                if (!obj || typeof obj !== "object") return [];
                const containerKey = ["data", "records", "items", "rows", "result", "results", "prices", "mandis", "entries"]
                    .find(k => Array.isArray(obj[k]));
                if (containerKey) return obj[containerKey];

                const vals = Object.values(obj);
                if (vals.length && vals.every(v => typeof v === "number" || typeof v === "string")) {
                    const hasDirectPriceFields = Object.keys(obj).some(k => /modal|price|rate|market|mandi|city|state|crop/i.test(k));
                    if (!hasDirectPriceFields) {
                        return Object.entries(obj).map(([k, v]) => ({ market: k, district: k, modal: v }));
                    }
                }
                if (vals.length && vals.every(v => v && typeof v === "object" && !Array.isArray(v))) {
                    const nested = [];
                    Object.entries(obj).forEach(([outerKey, inner]) => {
                        const innerVals = Object.values(inner);
                        if (innerVals.every(v => typeof v === "number" || typeof v === "string")) {
                            Object.entries(inner).forEach(([cityKey, price]) => {
                                nested.push({ state: outerKey, market: cityKey, district: cityKey, modal: price });
                            });
                        }
                    });
                    if (nested.length) return nested;
                }
                return [obj];
            };
            const list = extractList(parsed);
            const out = list.map(r => window.normalizeMandiRecord(r, defaultCrop)).filter(r => r.modal > 0);
            if (out.length) return out;
        } catch {
            // Try NDJSON below
        }
    }

    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return [];

    // 1b. NDJSON (one JSON object per line)
    if (lines.every(l => l.startsWith("{") && l.endsWith("}"))) {
        const ndList = [];
        lines.forEach(l => {
            try { ndList.push(JSON.parse(l)); } catch { /* ignore */ }
        });
        if (ndList.length) {
            return ndList.map(r => window.normalizeMandiRecord(r, defaultCrop)).filter(r => r.modal > 0);
        }
    }

    // 2. Key-Value text lines
    const kvPattern = /(crop|commodity|state|city|district|market|mandi|price|modal|min|max)\s*[:=]\s*([^,;|\n]+)/gi;
    if (lines.some(l => /(state|city|market|mandi|price|modal|crop)\s*[:=]/i.test(l))) {
        const kvRows = [];
        lines.forEach(line => {
            const obj = {};
            let match;
            kvPattern.lastIndex = 0;
            while ((match = kvPattern.exec(line)) !== null) {
                obj[match[1].toLowerCase()] = match[2].trim();
            }
            if (Object.keys(obj).length) {
                const norm = window.normalizeMandiRecord(obj, defaultCrop);
                if (norm.modal > 0) kvRows.push(norm);
            }
        });
        if (kvRows.length) return kvRows;
    }

    // 3. Delimited tables (CSV, TSV, Pipe, Semicolon)
    const detectDelimiter = (sample) => {
        if (sample.includes("\t")) return "\t";
        if (sample.includes("|")) return "|";
        if (sample.includes(";") && !sample.includes(",")) return ";";
        return ",";
    };
    const delimiter = detectDelimiter(lines[0]);
    const firstRow = splitDelimitedLine(lines[0], delimiter);
    const hasHeader = firstRow.some(cell =>
        /^(crop|commodity|item|product|market|mandi|apmc|city|district|dist|state|region|price|modal|modal_price|min|max|rate|amount|value)$/i.test(cell.replace(/\s+/g, "_")) ||
        /market|mandi|state|price|modal|crop|commodity|district/i.test(cell)
    ) && !firstRow.some(cell => isNumericToken(cell));

    if (hasHeader && lines.length > 1) {
        const headers = firstRow;
        return lines.slice(1).map(line => {
            const cols = splitDelimitedLine(line, delimiter);
            const obj = {};
            headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ""; });
            return window.normalizeMandiRecord(obj, defaultCrop);
        }).filter(r => r.modal > 0);
    }

    // 4. Headerless rows
    return lines.map(line => {
        let cols = splitDelimitedLine(line, delimiter);
        if (cols.length === 1 && /\s+[-–—]\s+/.test(line)) {
            cols = line.split(/\s+[-–—]\s+/).map(s => s.trim());
        }
        if (cols.length === 1) {
            const m = line.match(/^(.+?)\s+(?:₹|Rs\.?)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*$/i);
            if (m) cols = [m[1].trim(), m[2]];
        }

        const numIndices = [];
        const textCols = [];
        cols.forEach((c, idx) => {
            if (isNumericToken(c)) numIndices.push({ idx, val: window.parseCleanNumber(c, 0) });
            else if (c) textCols.push(c);
        });

        if (!numIndices.length) return null;

        let min = 0, max = 0, modal = 0;
        if (numIndices.length === 1) {
            modal = numIndices[0].val;
        } else if (numIndices.length === 2) {
            min = Math.min(numIndices[0].val, numIndices[1].val);
            max = Math.max(numIndices[0].val, numIndices[1].val);
            modal = Math.round((min + max) / 2);
        } else {
            min = numIndices[0].val;
            max = numIndices[1].val;
            modal = numIndices[2].val;
        }

        let crop = defaultCrop;
        let market = "Custom Market";
        let district = "";
        let state = "India";

        const allCrops = window.getAvailableCrops().map(c => c.toLowerCase());
        if (textCols.length >= 1) {
            const maybeCropIdx = textCols.findIndex(t => allCrops.includes(t.toLowerCase()));
            if (maybeCropIdx === 0 && textCols.length >= 2) {
                crop = textCols.shift();
            }
        }

        if (textCols.length === 1) {
            market = textCols[0];
            district = textCols[0];
            state = window.findStateForCity(market) || "India";
        } else if (textCols.length === 2) {
            market = textCols[0];
            district = textCols[0];
            state = window.resolveStateName(textCols[1]);
        } else if (textCols.length >= 3) {
            market = textCols[0];
            district = textCols[1];
            state = window.resolveStateName(textCols[2]);
        }

        return window.normalizeMandiRecord({ crop, market, district, state, min, max, modal }, defaultCrop);
    }).filter(r => r && r.modal > 0);
};

/* =========================================================
   All-India Mandi Row Builder (Every State & Every City)
   ========================================================= */

function deterministicHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

window.buildCityBenchmarkRow = function (crop, cityName, stateName) {
    const data = window.TERRA_DATA || {};
    const meta = window.ensureCropMetadata(crop) || { msp: 2400 };
    const baseMsp = Number(meta.msp) || 2400;
    const cleanCity = String(cityName || stateName || "Central APMC").trim();
    const resolvedState = (stateName && stateName !== "All")
        ? window.resolveStateName(stateName)
        : (window.findStateForCity(cleanCity) || "India");

    const h = deterministicHash(`${crop}|${resolvedState}|${cleanCity}`);
    const factor = 0.96 + ((h % 19) * 0.01);
    const modal = Math.round(baseMsp * factor);
    const min = Math.round(modal * 0.93);
    const max = Math.round(modal * 1.07);

    return {
        crop,
        market: /apmc|mandi|market/i.test(cleanCity) ? cleanCity : `${cleanCity} APMC`,
        district: cleanCity,
        state: resolvedState,
        min,
        max,
        modal,
        isSynthesized: true
    };
};

window.buildIndiaRegionalRows = function (crop, stateFilter = "All", cityQuery = "") {
    const data = window.TERRA_DATA || {};
    const regions = data.indiaRegions || {};
    const resolvedState = window.resolveStateName(stateFilter);

    const customRows = window.getCustomMandiRecords().filter(r =>
        !crop || crop === "All" || r.crop.toLowerCase() === crop.toLowerCase()
    );

    const fbMap = data.mandiFallback || {};
    let curatedRows = [];
    if (crop === "All") {
        Object.entries(fbMap).forEach(([cName, list]) => {
            list.forEach(r => curatedRows.push(window.normalizeMandiRecord(r, cName)));
        });
    } else {
        const fbKey = Object.keys(fbMap).find(k => k.toLowerCase() === crop.toLowerCase());
        curatedRows = fbKey ? fbMap[fbKey].map(r => window.normalizeMandiRecord(r, crop)) : [];
    }

    const activeCrop = crop === "All" ? "Wheat" : crop;
    const targetStates = resolvedState && resolvedState !== "All"
        ? [resolvedState]
        : Object.keys(regions);

    const regionalRows = [];
    targetStates.forEach((stName) => {
        const centers = regions[stName] || [stName];
        const existingInState = [...customRows, ...curatedRows].filter(
            r => r.state.toLowerCase() === stName.toLowerCase()
        );

        const limit = resolvedState !== "All" ? centers.length : Math.min(4, centers.length);
        centers.slice(0, limit).forEach((center) => {
            const alreadyCovered = existingInState.some(
                r => r.market.toLowerCase().includes(center.toLowerCase()) ||
                    r.district.toLowerCase().includes(center.toLowerCase())
            );
            if (!alreadyCovered) {
                regionalRows.push(window.buildCityBenchmarkRow(activeCrop, center, stName));
            }
        });
    });

    let combined = [...customRows, ...curatedRows, ...regionalRows];

    if (resolvedState && resolvedState !== "All") {
        combined = combined.filter(r => r.state.toLowerCase() === resolvedState.toLowerCase());
    }

    const cleanCity = String(cityQuery || "").trim();
    if (cleanCity) {
        const terms = cleanCity.toLowerCase().split(/\s+/).filter(Boolean);
        const hasMatch = combined.some(item => {
            const hay = `${item.market} ${item.district} ${item.state} ${item.crop}`.toLowerCase();
            return terms.every(t => hay.includes(t));
        });
        if (!hasMatch) {
            const inferredState = resolvedState !== "All"
                ? resolvedState
                : (window.findStateForCity(cleanCity) || window.resolveStateName(cleanCity) || "India");
            const rowState = inferredState === cleanCity.replace(/\b\w/g, c => c.toUpperCase()) && !regions[inferredState]
                ? "India"
                : inferredState;
            combined.unshift(window.buildCityBenchmarkRow(activeCrop, cleanCity, rowState));
        }
    }

    return combined;
};

/* =========================================================
   Universal Live + Regional Fallback Weather Engine
   ========================================================= */

window.fetchWithTimeout = async function (url, ms = 4500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await fetch(url, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
};

function buildFallbackWeather(cityLabel, stateName) {
    const data = window.TERRA_DATA || {};
    const resolvedState = window.resolveStateName(stateName || window.findStateForCity(cityLabel) || cityLabel);
    const base = (data.stateClimateBaselines && data.stateClimateBaselines[resolvedState]) || {
        temp: 26,
        humidity: 60,
        rainChance: 20,
        wind: 10,
        condition: "Partly cloudy"
    };
    const h = deterministicHash(`${cityLabel}|${resolvedState}`);
    const temp = Math.round((base.temp + ((h % 5) - 2)) * 10) / 10;
    const humidity = Math.max(25, Math.min(92, base.humidity + ((h % 9) - 4)));
    const wind = Math.max(4, Math.min(24, base.wind + ((h % 5) - 2)));
    const rainChance = Math.max(5, Math.min(85, base.rainChance + ((h % 11) - 5)));

    const days = [];
    const tMaxArr = [];
    const tMinArr = [];
    const probArr = [];
    const now = new Date();

    for (let i = 0; i < 7; i++) {
        const d = new Date(now.getTime() + i * 86400000);
        days.push(d.toISOString().slice(0, 10));
        const jitter = ((h + i * 7) % 5) - 2;
        tMaxArr.push(Math.round(temp + 3 + jitter * 0.5));
        tMinArr.push(Math.round(temp - 7 + jitter * 0.4));
        probArr.push(Math.max(5, Math.min(90, rainChance + jitter * 4)));
    }

    const summary = {
        city: cityLabel || resolvedState || "India",
        region: resolvedState && resolvedState !== "All" ? resolvedState : "India",
        temp,
        humidity,
        rainNow: rainChance >= 60 ? 2.4 : 0,
        wind,
        condition: base.condition,
        rainChance,
        isEstimated: true,
        daily: {
            time: days,
            temperature_2m_max: tMaxArr,
            temperature_2m_min: tMinArr,
            precipitation_probability_max: probArr
        },
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    window.saveTerraState({ weather: summary, selectedCity: summary.city, selectedState: summary.region });
    return summary;
}

window.fetchLiveWeatherForCity = async function (cityInput, stateInput = "") {
    const rawInput = String(cityInput ?? "").trim();
    const resolvedState = stateInput && stateInput !== "All" ? window.resolveStateName(stateInput) : "";

    const regions = (window.TERRA_DATA && TERRA_DATA.indiaRegions) || {};
    const matchedStateDirect = !rawInput && resolvedState ? resolvedState : (regions[window.resolveStateName(rawInput)] ? window.resolveStateName(rawInput) : "");
    const searchCity = rawInput || (matchedStateDirect && regions[matchedStateDirect]?.[0]) || "New Delhi";
    const geoQuery = resolvedState && !searchCity.toLowerCase().includes(resolvedState.toLowerCase())
        ? `${searchCity}, ${resolvedState}`
        : searchCity;

    const weatherNames = {
        0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
        45: "Foggy", 48: "Depositing rime fog", 51: "Light drizzle", 53: "Moderate drizzle",
        55: "Dense drizzle", 61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
        71: "Slight snowfall", 73: "Moderate snowfall", 75: "Heavy snowfall",
        80: "Rain showers", 81: "Moderate rain showers", 82: "Violent rain showers", 95: "Thunderstorm"
    };

    try {
        let geoRes = await window.fetchWithTimeout(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(geoQuery)}&count=5&language=en&format=json`,
            4200
        );
        let geoData = geoRes.ok ? await geoRes.json() : {};
        let results = Array.isArray(geoData.results) ? geoData.results : [];

        if (!results.length && geoQuery !== searchCity) {
            geoRes = await window.fetchWithTimeout(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchCity)}&count=5&language=en&format=json`,
                4200
            );
            geoData = geoRes.ok ? await geoRes.json() : {};
            results = Array.isArray(geoData.results) ? geoData.results : [];
        }

        if (!results.length && matchedStateDirect && regions[matchedStateDirect]?.[0]) {
            geoRes = await window.fetchWithTimeout(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(regions[matchedStateDirect][0])}&count=5&language=en&format=json`,
                4200
            );
            geoData = geoRes.ok ? await geoRes.json() : {};
            results = Array.isArray(geoData.results) ? geoData.results : [];
        }

        if (!results.length) {
            return buildFallbackWeather(searchCity, resolvedState || matchedStateDirect);
        }

        const indianMatch = results.find(r => r.country_code === "IN" && (!resolvedState || (r.admin1 || "").toLowerCase().includes(resolvedState.toLowerCase())))
            || results.find(r => r.country_code === "IN")
            || results[0];

        const wxRes = await window.fetchWithTimeout(
            `https://api.open-meteo.com/v1/forecast?latitude=${indianMatch.latitude}&longitude=${indianMatch.longitude}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&forecast_days=7&timezone=auto`,
            4200
        );
        if (!wxRes.ok) {
            return buildFallbackWeather(indianMatch.name || searchCity, indianMatch.admin1 || resolvedState);
        }
        const wxData = await wxRes.json();
        const current = wxData.current;
        const daily = wxData.daily;

        const summary = {
            city: indianMatch.name || searchCity,
            region: indianMatch.admin1 || resolvedState || indianMatch.country || "India",
            temp: current.temperature_2m,
            humidity: current.relative_humidity_2m,
            rainNow: current.precipitation,
            wind: current.wind_speed_10m,
            condition: weatherNames[current.weather_code] || "Variable clouds",
            rainChance: daily.precipitation_probability_max?.[0] ?? 0,
            isEstimated: false,
            daily,
            updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };

        window.saveTerraState({ weather: summary, selectedCity: summary.city, selectedState: summary.region });
        return summary;
    } catch {
        return buildFallbackWeather(searchCity, resolvedState || matchedStateDirect);
    }
};

/* =========================================================
   Shared Navbar, Footer & Image Fallbacks
   ========================================================= */

function initImageFallbacks() {
    document.querySelectorAll("[data-bg]").forEach((el) => {
        const fileName = el.getAttribute("data-bg");
        if (!fileName) return;
        const map = {
            "Image1.jpg": "images/tractor-hills.jpg",
            "Image2.jpg": "images/hero-sunrise.jpg",
            "Image3.jpg": "images/misty-paddy.jpg",
            "Image4.jpg": "images/golden-wheat.jpg"
        };
        const probe = new Image();
        probe.onerror = () => {
            el.style.backgroundImage = `url('${map[fileName] || "images/" + fileName}')`;
        };
        probe.src = fileName;
    });

    document.querySelectorAll("img[data-img]").forEach((img) => {
        const fileName = img.getAttribute("data-img");
        if (!fileName) return;
        img.onerror = () => {
            img.onerror = null;
            img.src = `images/${fileName}`;
        };
    });
}

function renderSharedChrome() {
    const current = getCurrentPageFile();
    const header = document.getElementById("app-navbar");
    const footer = document.getElementById("app-footer");

    if (header) {
        const dropdownItems = TERRA_TOOLS.map(t => `
            <a href="${t.href}" class="dropdown-item ${current === t.href ? "active" : ""}">
                <div class="dropdown-item-icon">${t.icon}</div>
                <div class="dropdown-item-text">
                    <strong>${t.title}</strong>
                    <span>${t.desc}</span>
                </div>
            </a>
        `).join("");

        header.className = "navbar";
        header.innerHTML = `
            <a href="index.html" class="logo">
                <img src="images/Logo.png" alt="AgriSmart TerraPulse" style="height:38px; width:auto; border-radius:8px;" onerror="this.style.display='none'; this.nextElementSibling.style.display='grid';">
                <div class="logo-badge" style="display:none;">🌿</div>
                <span>Terra<span class="brand-accent">Pulse</span></span>
            </a>

            <button class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Menu">☰</button>

            <nav class="nav-links" id="main-nav-links">
                <a href="index.html" class="${current === "index.html" ? "active" : ""}">Home</a>
                <a href="crops.html" class="${current === "crops.html" ? "active" : ""}">Crops</a>
                <a href="soil.html" class="${current === "soil.html" ? "active" : ""}">Soil Lab</a>
                <a href="weather.html" class="${current === "weather.html" ? "active" : ""}">Weather</a>
                <a href="mandi.html" class="${current === "mandi.html" ? "active" : ""}">Mandi Prices</a>
                <a href="profit.html" class="${current === "profit.html" ? "active" : ""}">Profit Calc</a>

                <div class="nav-dropdown" id="tools-dropdown">
                    <button type="button" class="nav-dropdown-btn" id="tools-dropdown-btn">
                        All Tools ▾
                    </button>
                    <div class="nav-dropdown-menu">
                        ${dropdownItems}
                    </div>
                </div>
            </nav>

            <div class="nav-actions">
                <a href="crop-doctor.html" class="nav-cta">🩺 AI Crop Doctor</a>
            </div>
        `;

        const mobileBtn = document.getElementById("mobile-menu-toggle");
        const navLinks = document.getElementById("main-nav-links");
        const dropdown = document.getElementById("tools-dropdown");
        const dropdownBtn = document.getElementById("tools-dropdown-btn");

        if (mobileBtn && navLinks) {
            mobileBtn.addEventListener("click", () => {
                navLinks.classList.toggle("mobile-open");
            });
        }
        if (dropdown && dropdownBtn) {
            dropdownBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                dropdown.classList.toggle("open");
            });
            document.addEventListener("click", (e) => {
                if (!dropdown.contains(e.target)) {
                    dropdown.classList.remove("open");
                }
            });
        }
    }

    if (footer) {
        footer.innerHTML = `
            <div class="footer-grid">
                <div class="footer-col">
                    <div class="logo" style="margin-bottom:12px;">
                        <img src="images/Logo.png" alt="AgriSmart TerraPulse" style="height:34px; width:auto; border-radius:6px;" onerror="this.style.display='none'; this.nextElementSibling.style.display='grid';">
                        <div class="logo-badge" style="display:none;">🌿</div>
                        <span>Terra<span class="brand-accent">Pulse</span></span>
                    </div>
                    <p style="font-size:13.5px; color:var(--text-muted); max-width:300px;">
                        All-India Precision Agriculture &amp; Market Intelligence covering all 28 States, 8 UTs, any city, and any custom dataset you provide.
                    </p>
                </div>

                <div class="footer-col">
                    <h4>Core Diagnostics</h4>
                    <a href="crops.html">Crop Encyclopedia</a>
                    <a href="soil.html">Smart Soil &amp; NPK Lab</a>
                    <a href="seeds.html">Seed Germination &amp; Rate</a>
                    <a href="crop-doctor.html">AI Crop Doctor</a>
                </div>

                <div class="footer-col">
                    <h4>Markets &amp; Finance</h4>
                    <a href="mandi.html">AI Mandi Price Finder</a>
                    <a href="profit.html">Crop Profit &amp; ROI Calc</a>
                    <a href="schemes.html">Govt Schemes &amp; KCC</a>
                </div>

                <div class="footer-col">
                    <h4>Field Operations</h4>
                    <a href="weather.html">Live Weather &amp; Spray</a>
                    <a href="irrigation.html">Irrigation &amp; NPK Plan</a>
                    <a href="life-bridge.html">Gemini Life Bridge</a>
                </div>
            </div>
            <div class="footer-bottom">
                <span>© 2026 TerraPulse AgriSmart. All 28 States &amp; 8 Union Territories Ready.</span>
                <span>Open-Meteo Weather • Agmarknet + Custom Data Engine</span>
            </div>
        `;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.hydrateDynamicCropsFromState();
    renderSharedChrome();
    initImageFallbacks();
});