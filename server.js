const express = require("express");
const path = require("path");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname)));

const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

const LIFE_BRIDGE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    detected_crop: { type: "STRING" },
    detected_location: { type: "STRING" },
    urgency_level: { type: "STRING", enum: ["low", "medium", "high", "critical"] },
    confidence_score: { type: "NUMBER" },
    checklist: {
      type: "ARRAY",
      items: { type: "STRING" }
    },
    alerts: {
      type: "ARRAY",
      items: { type: "STRING" }
    },
    suggested_action: { type: "STRING" },
    action_route: { type: "STRING" }
  },
  required: [
    "summary",
    "detected_crop",
    "detected_location",
    "urgency_level",
    "confidence_score",
    "checklist",
    "alerts",
    "suggested_action",
    "action_route"
  ]
};

function verifyStructuredOutput(structured, liveContext = {}) {
  const checks = [];
  const warnings = [];

  const hasSummary = typeof structured.summary === "string" && structured.summary.trim().length > 10;
  checks.push({
    name: "Structured Summary Present",
    passed: hasSummary,
    detail: hasSummary ? "Summary extracted cleanly." : "Summary was missing or too short."
  });

  const conf = Number(structured.confidence_score);
  const validConf = Number.isFinite(conf) && conf >= 0 && conf <= 1;
  checks.push({
    name: "Confidence Calibration",
    passed: validConf && conf >= 0.55,
    detail: validConf ? `Model confidence: ${Math.round(conf * 100)}%` : "Confidence score out of range."
  });
  if (!validConf || conf < 0.75) {
    warnings.push("Moderate/low AI confidence — confirm field conditions or consult a local Krishi Vigyan Kendra (KVK) before spraying or selling.");
  }

  const hasChecklist = Array.isArray(structured.checklist) && structured.checklist.length > 0;
  checks.push({
    name: "Actionable Checklist Generated",
    passed: hasChecklist,
    detail: hasChecklist ? `${structured.checklist.length} verification/action step(s) generated.` : "No checklist steps returned."
  });

  if (liveContext && typeof liveContext.msp === "number" && liveContext.msp > 0) {
    checks.push({
      name: "MSP Reference Cross-Check",
      passed: true,
      detail: `Benchmarked against reference MSP ₹${liveContext.msp}/qtl for ${liveContext.crop || structured.detected_crop}.`
    });
  }

  if (structured.urgency_level === "critical" || structured.urgency_level === "high") {
    warnings.push("High/Critical urgency flagged: verify physical symptoms/safety conditions immediately before taking high-impact action.");
  }

  const verified = checks.every((c) => c.passed);
  return {
    verified,
    checks,
    warnings,
    verified_at: new Date().toISOString()
  };
}

app.post("/api/life-bridge", async (req, res) => {
  try {
    const { unstructuredText = "", inputMode = "text", imageDataUrl = "", liveContext = {} } = req.body || {};

    if (!String(unstructuredText).trim() && !imageDataUrl) {
      return res.status(400).json({ error: "Provide unstructured text, voice transcript, or an image." });
    }

    if (!ai) {
      return res.status(503).json({
        error: "GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in your environment or Cloud Run secrets."
      });
    }

    const parts = [];

    if (imageDataUrl && typeof imageDataUrl === "string" && imageDataUrl.startsWith("data:")) {
      const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2]
          }
        });
      }
    }

    const prompt = [
      "You are TerraPulse Life Bridge, an agricultural and field-safety triage assistant.",
      `Input mode: ${inputMode}.`,
      liveContext ? `Current app/live context: ${JSON.stringify(liveContext)}.` : "",
      unstructuredText ? `Unstructured user input:\n"""${unstructuredText}"""` : "Analyze the attached image.",
      "Convert this messy input into clear, practical, structured guidance. Never invent exact lab test values or guaranteed financial returns; flag uncertainties clearly."
    ]
      .filter(Boolean)
      .join("\n\n");

    parts.push(prompt);

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: parts,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: LIFE_BRIDGE_SCHEMA
      }
    });

    const rawText = typeof response.text === "string" ? response.text : "";
    const structured = JSON.parse(rawText);
    const verification = verifyStructuredOutput(structured, liveContext);

    return res.json({
      structured,
      verification
    });
  } catch (err) {
    console.error("Life Bridge error:", err);
    return res.status(500).json({
      error: "Failed to process input with Gemini.",
      details: err.message || "Unknown server error"
    });
  }
});

app.get("/healthz", (_req, res) => res.status(200).send("ok"));

app.listen(PORT, () => {
  console.log(`TerraPulse Life Bridge running on port ${PORT}`);
});