// js/parking-detector.js
const MODEL_URL = "https://teachablemachine.withgoogle.com/models/tSe_dQ2Et/";

let model = null;

async function loadModel() {
    const modelURL = MODEL_URL + "model.json";
    const metaURL  = MODEL_URL + "metadata.json";
    model = await tmImage.load(modelURL, metaURL);
    console.log("✅ Teachable Machine model loaded");
}

/**
 * Classify a single HTMLImageElement or canvas frame.
 * Returns the top prediction label: "empty" | "occupied" | "process"
 */
async function classifySlot(imageElement) {
    if (!model) await loadModel();
    const predictions = await model.predict(imageElement);
    // Get the class with the highest probability
    return predictions.reduce((a, b) => a.probability > b.probability ? a : b).className;
}

/**
 * Analyse a full parking lot image.
 * Crops each slot region and classifies it, then updates ParkingData.
 *
 * @param {HTMLImageElement} lotImage  - Top-view photo of the entire parking lot
 * @param {Array} slotRegions          - Array of {id, x, y, w, h} in pixels
 */
async function analyseFullLot(lotImage, slotRegions) {
    const canvas = document.createElement("canvas");
    const ctx    = canvas.getContext("2d");

    for (const region of slotRegions) {
        canvas.width  = region.w;
        canvas.height = region.h;
        ctx.drawImage(lotImage, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);

        const label = await classifySlot(canvas);

        // Update global ParkingData
        const slot = window.ParkingData.slots.find(s => s.id === region.id);
        if (slot) slot.status = label;
    }

    console.log("🔍 Full lot analysis complete");
    return window.ParkingData.slots;
}

window.ParkingDetector = { loadModel, classifySlot, analyseFullLot };
