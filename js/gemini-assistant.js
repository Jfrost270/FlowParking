// js/gemini-assistant.js
const GEMINI_API_KEY = window.ENV?.GEMINI_API_KEY || "";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`;

/**
 * Send a prompt to Gemini and return the text response.
 */
async function askGemini(prompt) {
    if (!GEMINI_API_KEY) {
        throw new Error("❌ No API key set. Paste your key in env.js.");
    }

    const body = {
        contents: [{ parts: [{ text: prompt }] }]
    };

    const headers = { 
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
    };
    const fetchUrl = GEMINI_URL;

    const res = await fetch(fetchUrl, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body)
    });

    const data = await res.json();

    // Surface API-level errors clearly
    if (!res.ok) {
        const msg = data?.error?.message ?? `HTTP ${res.status}`;
        throw new Error(`Gemini API error: ${msg}`);
    }

    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "No response from Gemini.";
}

/**
 * Build a structured prompt from live parking data and ask Gemini for a recommendation.
 */
async function getSmartRecommendation(preference = "nearest_entrance") {
    const slots = window.ParkingData.slots;

    const available = slots.filter(s => s.status === "empty");
    const summary = available.map(s =>
        `Slot ${s.id}: block ${s.block}, dist_entrance=${s.distanceToEntrance}, dist_lift=${s.distanceToLift}`
    ).join("\n");

    const prefLabel = {
        nearest_entrance: "closest to the entrance",
        nearest_lift: "closest to the lift",
        quietest: "in the least crowded area"
    }[preference] ?? preference;

    const prompt = `
You are an AI parking assistant for FlowParking, a smart parking system.
The user wants a spot that is ${prefLabel}.

Available parking slots:
${summary}

Recommend the BEST slot and explain why in 1-2 sentences. Be concise and friendly.
Return format: "Slot XX — [reason]"
    `.trim();

    return await askGemini(prompt);
}

/**
 * Answer a freeform user question about the parking lot.
 */
async function chatWithAssistant(userMessage) {
    const slots = window.ParkingData.slots;
    const total = slots.length;
    const empty = slots.filter(s => s.status === "empty").length;
    const occupied = slots.filter(s => s.status === "occupied").length;

    const context = `
You are FlowParking AI, a friendly smart parking assistant.
Current lot status: ${total} total slots, ${empty} available, ${occupied} occupied.
    `.trim();

    const prompt = `${context}\n\nUser asks: "${userMessage}"\n\nAnswer helpfully in 1-3 sentences.`;
    return await askGemini(prompt);
}

window.GeminiAssistant = { askGemini, getSmartRecommendation, chatWithAssistant };
