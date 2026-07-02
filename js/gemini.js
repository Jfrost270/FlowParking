const GEMINI_API_KEY = window.ENV?.GEMINI_API_KEY || "";

class GeminiService {
    static async askQuestion(context, question) {
        const modelVersion = "gemini-2.5-flash";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelVersion}:generateContent`;
        const headers = { 
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY
        };
        
        const prompt = `
You are FlowParking's AI Smart Parking Assistant. 
You are a helpful, professional, and concise assistant.
Answer the user's question based on the following real-time parking context:
But you can also answer anything they ask maybe about the weather, day, or about the mall
Context:
${context}

User Question: ${question}

Response (keep it concise, friendly, and directly answer the question):`;

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: headers,
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });
            
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                console.error("Gemini API Error Detail:", errData);
                return `Maaf, koneksi ke AI gagal. (Error: ${errData.error?.message || response.statusText || 'Pastikan API Key Valid'})`;
            }
            
            const data = await response.json();
            if (data.candidates && data.candidates.length > 0) {
                return data.candidates[0].content.parts[0].text;
            }
            return "Maaf, saya tidak dapat merespons saat ini.";
        } catch (error) {
            console.error("Gemini Request Exception:", error);
            return `Mohon maaf, terjadi kendala jaringan (${error.message}). Pastikan koneksi internet Anda stabil.`;
        }
    }
}

window.geminiService = GeminiService;
