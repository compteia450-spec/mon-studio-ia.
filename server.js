const express = require("express");
const path = require("node:path");

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "MON STUDIO IA",
    providers: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      huggingFace: Boolean(process.env.HF_TOKEN)
    }
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: "La clé Gemini n'est pas configurée sur le serveur." });
    }

    const prompt = typeof req.body.prompt === "string" ? req.body.prompt.trim() : "";
    if (!prompt) return res.status(400).json({ error: "Écris une demande avant d'envoyer." });
    if (prompt.length > 8000) return res.status(400).json({ error: "La demande est trop longue (8 000 caractères maximum)." });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(GEMINI_MODEL) + ":generateContent?key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
        })
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Gemini API error:", response.status, data.error?.message || "Unknown error");
      return res.status(502).json({ error: "Gemini n'a pas répondu. Vérifie la clé API, les autorisations et les quotas." });
    }

    const answer = data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!answer) return res.status(502).json({ error: "Gemini a renvoyé une réponse vide." });
    res.json({ answer, model: GEMINI_MODEL, provider: "Gemini" });
  } catch (error) {
    console.error("Chat route error:", error.message);
    res.status(500).json({ error: "Une erreur est survenue pendant la réponse IA." });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("MON STUDIO IA listening on port " + PORT);
});
