const TM_URL = "https://teachablemachine.withgoogle.com/models/tSe_dQ2Et/";

class TeachableMachineService {
    constructor() {
        this.model = null;
        this.maxPredictions = 0;
        this.isLoaded = false;
    }

    async loadModel() {
        try {
            const modelURL = TM_URL + "model.json";
            const metadataURL = TM_URL + "metadata.json";

            // Requires tmImage from CDN in HTML
            this.model = await tmImage.load(modelURL, metadataURL);
            this.maxPredictions = this.model.getTotalClasses();
            this.isLoaded = true;
            console.log("TM Model loaded.");
            return true;
        } catch (error) {
            console.error("Error loading TM model:", error);
            return false;
        }
    }

    async predict(webcamElement) {
        if (!this.isLoaded) return null;
        try {
            return await this.model.predict(webcamElement);
        } catch (error) {
            console.error("Prediction error:", error);
            return null;
        }
    }
}

window.tmService = new TeachableMachineService();
