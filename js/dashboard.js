// State Management
let slots = Array.from({ length: 14 }, (_, i) => ({
    id: i + 1,
    status: 'Empty' // Default
}));

const STATUS_COLORS = {
    'Empty': 'bg-green-500/20 border-green-500 text-green-400',
    'Occupied': 'bg-red-500/20 border-red-500 text-red-400',
    'Process': 'bg-yellow-500/20 border-yellow-500 text-yellow-400',
    'Unavailable': 'bg-gray-500/20 border-gray-500 text-gray-400'
};

// DOM Elements
const webcamVideo = document.getElementById('webcam-video');
const webcamOverlay = document.getElementById('webcam-overlay');
const row1 = document.getElementById('row-1');
const row2 = document.getElementById('row-2');
const modelStatusDot = document.getElementById('model-status-dot');
const modelStatusText = document.getElementById('model-status-text');
const routeLayer = document.getElementById('route-layer');

// Hidden canvas for cropping individual slots
const cropCanvas = document.createElement('canvas');
const cropCtx = cropCanvas.getContext('2d');

let selectedSlotId = null;

// Init Dashboard
async function initDashboard() {
    renderGrid();
    updateStats();
    setupRecommendation();
    setupChat();
    
    // Add window resize listener to redraw route if it exists
    window.addEventListener('resize', () => {
        if(selectedSlotId) {
            // Re-draw last known route to keep it aligned
            routeLayer.innerHTML = ''; 
        }
    });

    try {
        // Initialize Webcam
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        webcamVideo.srcObject = stream;
        
        webcamVideo.onloadedmetadata = () => {
            webcamOverlay.classList.remove('hidden');
        };

        // Initialize TM Model
        const isLoaded = await window.tmService.loadModel();
        if (isLoaded) {
            modelStatusDot.className = "relative inline-flex rounded-full h-3 w-3 bg-green-500";
            modelStatusText.textContent = "Model Active";
            
            // Start Prediction Loop
            requestAnimationFrame(predictionLoop);
        } else {
            throw new Error("Gagal load model");
        }
    } catch (err) {
        console.error(err);
        modelStatusDot.className = "relative inline-flex rounded-full h-3 w-3 bg-red-500";
        modelStatusText.textContent = "Kamera / Model Error";
    }
}

async function predictionLoop() {
    if (webcamVideo.readyState >= 2 && window.tmService.isLoaded) {
        // Crop the video into 14 pieces (7 columns, 2 rows) matching landscape!
        const cols = 7;
        const rows = 2;
        const slotWidth = webcamVideo.videoWidth / cols;
        const slotHeight = webcamVideo.videoHeight / rows;
        
        cropCanvas.width = slotWidth;
        cropCanvas.height = slotHeight;
        
        let hasChanges = false;
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const index = row * cols + col; // 0 to 13
                
                // Draw only the specific slot area onto the canvas
                cropCtx.drawImage(
                    webcamVideo, 
                    col * slotWidth, row * slotHeight, slotWidth, slotHeight, // Source crop
                    0, 0, slotWidth, slotHeight // Destination on canvas
                );
                
                // Run prediction on this specific cropped slot
                const predictions = await window.tmService.predict(cropCanvas);
                if (predictions && predictions.length > 0) {
                    const topPrediction = predictions.reduce((prev, curr) => (prev.probability > curr.probability) ? prev : curr);
                    
                    if (topPrediction.probability > 0.6 && slots[index].status !== 'Process') {
                        const clsName = topPrediction.className.toLowerCase();
                        let detectedClass = slots[index].status; // fallback
                        
                        // Robust keyword matching
                        if (clsName.includes('empty') || clsName.includes('vacant') || clsName.includes('kosong')) {
                            detectedClass = 'Empty';
                        } else if (clsName.includes('occup') || clsName.includes('isi') || clsName.includes('terisi')) {
                            detectedClass = 'Occupied';
                        } else if (clsName.includes('process') || clsName.includes('in/out') || clsName.includes('proses')) {
                            detectedClass = 'Process';
                        }
                        
                        if (slots[index].status !== detectedClass) {
                            slots[index].status = detectedClass;
                            updateGridSlot(index);
                            hasChanges = true;
                        }
                    }
                }
            }
        }
        
        if (hasChanges) {
            updateStats();
        }
    }
    
    // Throttle the loop slightly
    setTimeout(() => {
        requestAnimationFrame(predictionLoop);
    }, 500);
}

function handleSlotClick(slotId) {
    const slot = slots.find(s => s.id === slotId);
    if (slot.status === 'Process') {
        return; // Ignore clicks if transitioning
    }
    
    if (slot.status === 'Empty') {
        showConfirmModal(slotId, 'in');
    } else if (slot.status === 'Occupied') {
        showConfirmModal(slotId, 'out');
    }
}

function showConfirmModal(slotId, action) {
    const modal = document.getElementById('confirmModal');
    const title = document.getElementById('confirm-title');
    const desc = document.getElementById('confirm-desc');
    const btn = document.getElementById('btn-confirm-action');
    const icon = document.getElementById('confirm-icon');
    const iconBg = document.getElementById('confirm-icon-bg');
    
    if (action === 'in') {
        title.textContent = `Konfirmasi Masuk Slot ${slotId}`;
        desc.textContent = "Apakah Anda mengonfirmasi bahwa kendaraan akan masuk ke slot ini?";
        btn.textContent = "Konfirmasi Masuk";
        btn.className = "px-4 py-2 bg-primary hover:bg-blue-600 rounded-lg text-white font-medium text-sm transition-colors";
        iconBg.className = "w-10 h-10 rounded-full flex items-center justify-center bg-primary";
        icon.setAttribute('data-lucide', 'arrow-down-to-line');
        btn.onclick = () => confirmEntry(slotId);
    } else {
        title.textContent = `Konfirmasi Keluar Slot ${slotId}`;
        desc.textContent = "Apakah Anda mengonfirmasi bahwa kendaraan akan keluar dari slot ini?";
        btn.textContent = "Konfirmasi Keluar";
        btn.className = "px-4 py-2 bg-secondary hover:bg-green-600 rounded-lg text-white font-medium text-sm transition-colors";
        iconBg.className = "w-10 h-10 rounded-full flex items-center justify-center bg-secondary";
        icon.setAttribute('data-lucide', 'arrow-up-from-line');
        btn.onclick = () => confirmExit(slotId);
    }
    
    lucide.createIcons();
    modal.classList.remove('hidden');
}

function closeConfirmModal() {
    document.getElementById('confirmModal').classList.add('hidden');
}

function confirmEntry(slotId) {
    closeConfirmModal();
    const index = slots.findIndex(s => s.id === slotId);
    if (index === -1) return;
    
    slots[index].status = 'Process';
    updateGridSlot(index);
    updateStats();
    drawRoute('in', slotId);
    
    // Simulate vehicle parking duration (3s)
    setTimeout(() => {
        // Double check it's still Process (hasn't been overridden)
        if(slots[index].status === 'Process') {
            slots[index].status = 'Occupied';
            updateGridSlot(index);
            updateStats();
        }
    }, 3000);
}

function confirmExit(slotId) {
    closeConfirmModal();
    const index = slots.findIndex(s => s.id === slotId);
    if (index === -1) return;
    
    slots[index].status = 'Process';
    updateGridSlot(index);
    updateStats();
    drawRoute('out', slotId);
    
    // Simulate vehicle leaving duration (3s)
    setTimeout(() => {
        if(slots[index].status === 'Process') {
            slots[index].status = 'Empty';
            updateGridSlot(index);
            updateStats();
            // Clear route after leaving
            document.getElementById('route-layer').innerHTML = '';
        }
    }, 3000);
}

function createSlotHtml(slot) {
    const processHtml = slot.status === 'Process' ? `<div class="absolute inset-0 rounded-lg border-2 border-yellow-400"></div>` : '';
    const label = slot.status === 'Process' ? 'IN/OUT' : slot.status;
    return `
        ${processHtml}
        <span class="text-lg font-bold opacity-80 pointer-events-none">${slot.id}</span>
        <span class="text-[10px] font-medium uppercase tracking-wider opacity-70 pointer-events-none">${label}</span>
    `;
}

function renderGrid() {
    row1.innerHTML = '';
    row2.innerHTML = '';
    
    slots.forEach(slot => {
        const div = document.createElement('div');
        div.id = `slot-${slot.id}`;
        div.onclick = () => handleSlotClick(slot.id);
        
        let interactiveClass = slot.status !== 'Process' ? 'slot-interactive cursor-pointer' : '';
        div.className = `w-full h-full relative rounded-lg border-2 flex flex-col items-center justify-center transition-colors duration-300 shadow-lg ${interactiveClass} ${STATUS_COLORS[slot.status]}`;
        div.innerHTML = createSlotHtml(slot);
        
        if (slot.id <= 7) {
            row1.appendChild(div);
        } else {
            row2.appendChild(div);
        }
    });
}

function updateGridSlot(index) {
    const slot = slots[index];
    const div = document.getElementById(`slot-${slot.id}`);
    if (div) {
        let interactiveClass = slot.status !== 'Process' ? 'slot-interactive cursor-pointer' : '';
        div.className = `w-full h-full relative rounded-lg border-2 flex flex-col items-center justify-center transition-colors duration-300 shadow-lg ${interactiveClass} ${STATUS_COLORS[slot.status]}`;
        div.innerHTML = createSlotHtml(slot);
    }
}

function updateStats() {
    const emptyCount = slots.filter(s => s.status === 'Empty').length;
    const occupiedCount = slots.filter(s => s.status === 'Occupied').length;
    const occupancyRate = Math.round((occupiedCount / 14) * 100);
    
    document.getElementById('stat-empty').textContent = emptyCount;
    document.getElementById('stat-occupied').textContent = occupiedCount;
    
    const occEl = document.getElementById('stat-occupancy');
    occEl.textContent = `${occupancyRate}%`;
    occEl.className = `text-3xl font-bold ${occupancyRate > 80 ? 'text-red-400' : occupancyRate > 50 ? 'text-yellow-400' : 'text-green-400'}`;
}

// Draw Route Logic using SVG
function drawRoute(type, slotId) {
    routeLayer.innerHTML = ''; // clear existing
    
    const mapContainer = document.getElementById('map-container');
    const mapRect = mapContainer.getBoundingClientRect();
    
    const startEl = type === 'in' ? document.getElementById('loc-entrance') : document.getElementById(`slot-${slotId}`);
    const endEl = type === 'in' ? document.getElementById(`slot-${slotId}`) : document.getElementById('loc-exit');
    
    if (!startEl || !endEl) return;
    
    const getCenter = (el) => {
        const rect = el.getBoundingClientRect();
        return {
            x: rect.left - mapRect.left + rect.width / 2,
            y: rect.top - mapRect.top + rect.height / 2
        };
    };

    const start = getCenter(startEl);
    const end = getCenter(endEl);
    
    let path = `M ${start.x} ${start.y} `;
    
    // Landscape Driveway Logic
    // Left driveway x ~ 32, Right driveway x ~ width - 32
    // Top driveway y ~ 70 (below lobby)
    // Bottom driveway y ~ height - 40
    const leftDrivewayX = 32;
    const rightDrivewayX = mapRect.width - 32;
    const topDrivewayY = 70;
    const bottomDrivewayY = mapRect.height - 40;
    
    const isRow1 = slotId <= 7; // Top row faces top driveway
    
    if (type === 'in') {
        // Entrance (Bottom Left) -> Slot
        path += `L ${leftDrivewayX} ${start.y} `; // Go to left driveway
        
        if (isRow1) {
            path += `L ${leftDrivewayX} ${topDrivewayY} `; // Go up left driveway
            path += `L ${end.x} ${topDrivewayY} `; // Across top driveway to slot column
        } else {
            path += `L ${leftDrivewayX} ${bottomDrivewayY} `; // Go along bottom driveway
            path += `L ${end.x} ${bottomDrivewayY} `; // Across bottom driveway to slot column
        }
    } else {
        // Slot -> Exit (Bottom Right)
        if (isRow1) {
            path += `L ${start.x} ${topDrivewayY} `; // Out to top driveway
            path += `L ${rightDrivewayX} ${topDrivewayY} `; // Right along top driveway
            path += `L ${rightDrivewayX} ${bottomDrivewayY} `; // Down right driveway
        } else {
            path += `L ${start.x} ${bottomDrivewayY} `; // Out to bottom driveway
            path += `L ${rightDrivewayX} ${bottomDrivewayY} `; // Right along bottom driveway
        }
        path += `L ${end.x} ${bottomDrivewayY} `; // Towards exit column
    }
    
    path += `L ${end.x} ${end.y}`; // Final connection
    
    const color = type === 'in' ? '#3B82F6' : '#10B981'; // Primary (Blue) for IN, Secondary (Green) for OUT
    
    // Create SVG Path Element
    const pathEl = document.createElementNS("http://www.w3.org/2000/svg", "path");
    pathEl.setAttribute("d", path);
    pathEl.setAttribute("stroke", color);
    pathEl.setAttribute("stroke-width", "4");
    pathEl.setAttribute("fill", "none");
    pathEl.setAttribute("stroke-linecap", "round");
    pathEl.setAttribute("stroke-linejoin", "round");
    pathEl.classList.add("route-path");
    
    routeLayer.appendChild(pathEl);
    
    // Trigger animation
    const length = pathEl.getTotalLength();
    pathEl.style.strokeDasharray = length;
    pathEl.style.strokeDashoffset = length;
    
    // Force reflow
    pathEl.getBoundingClientRect();
    
    // Draw animation
    pathEl.style.strokeDashoffset = '0';
}

// Recommendation Logic
function setupRecommendation() {
    const buttons = document.querySelectorAll('.pref-btn');
    let selectedPref = 'Dekat Pintu Masuk';
    
    buttons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            buttons.forEach(b => {
                b.classList.remove('active', 'bg-primary', 'text-white', 'border-primary');
                b.classList.add('bg-surface/50', 'text-gray-400');
            });
            e.target.classList.remove('bg-surface/50', 'text-gray-400');
            e.target.classList.add('active', 'bg-primary', 'text-white', 'border-primary');
            selectedPref = e.target.textContent;
        });
    });

    document.getElementById('btn-recommend').addEventListener('click', () => {
        const emptySlots = slots.filter(s => s.status === 'Empty');
        const resDiv = document.getElementById('recommendation-result');
        resDiv.classList.remove('hidden');
        
        if (emptySlots.length === 0) {
            resDiv.innerHTML = `<p class="text-sm text-gray-300">Maaf, tidak ada slot kosong saat ini.</p>`;
            return;
        }

        let recommendedSlot = emptySlots[0].id;
        let reason = "";

        if (selectedPref === "Dekat Pintu Masuk") {
            recommendedSlot = Math.min(...emptySlots.map(s => s.id));
            reason = "Slot ini berada terdekat di jalur masuk utama.";
        } else if (selectedPref === "Dekat Pintu Keluar") {
            recommendedSlot = Math.max(...emptySlots.map(s => s.id));
            reason = "Slot ini berada di ujung area parkir terdekat pintu keluar.";
        } else if (selectedPref === "Dekat Lift") {
            // Lift is at the top center. Slots 4 and 11 are middle
            const middleTop = emptySlots.sort((a,b) => Math.abs(a.id - 4) - Math.abs(b.id - 4));
            recommendedSlot = middleTop[0].id;
            reason = "Slot ini adalah yang paling strategis di depan Lobby/Lift.";
        } else {
            recommendedSlot = emptySlots[Math.floor(Math.random() * emptySlots.length)].id;
            reason = `Slot ${recommendedSlot} memenuhi kriteria ${selectedPref} Anda.`;
        }
        
        selectedSlotId = recommendedSlot;

        resDiv.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <span class="text-sm font-medium text-primary">Rekomendasi AI Terbaik:</span>
                <span class="px-2 py-1 bg-primary text-white rounded text-xs font-bold">Slot ${recommendedSlot}</span>
            </div>
            <p class="text-xs text-gray-400 mb-4">${reason}</p>
            <div class="flex gap-2">
                <button onclick="drawRoute('in', ${recommendedSlot})" class="flex-1 py-2 bg-primary/20 text-primary rounded-lg text-xs font-medium hover:bg-primary/30 transition-colors">Lihat Rute Masuk</button>
                <button onclick="drawRoute('out', ${recommendedSlot})" class="flex-1 py-2 bg-secondary/20 text-secondary rounded-lg text-xs font-medium hover:bg-secondary/30 transition-colors">Lihat Rute Keluar</button>
            </div>
        `;
        
        // Auto draw entrance route
        drawRoute('in', recommendedSlot);
    });
}

// Chat Logic
function setupChat() {
    const form = document.getElementById('chat-form');
    const input = document.getElementById('chat-input');
    const container = document.getElementById('chat-messages');
    const submitBtn = document.getElementById('chat-submit');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;

        container.innerHTML += `
            <div class="flex gap-3 flex-row-reverse">
                <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-accent/20 text-accent">
                    <i data-lucide="user" class="w-4 h-4"></i>
                </div>
                <div class="max-w-[80%] rounded-2xl p-3 text-sm bg-accent/20 text-white rounded-tr-none">
                    ${text}
                </div>
            </div>
        `;
        lucide.createIcons();
        input.value = '';
        input.disabled = true;
        submitBtn.disabled = true;
        
        container.scrollTop = container.scrollHeight;

        const emptyCount = slots.filter(s => s.status === 'Empty').length;
        const occupiedCount = slots.filter(s => s.status === 'Occupied').length;
        const context = `Total Slot: 14\nKosong: ${emptyCount}\nTerisi: ${occupiedCount}\nDetail:\n${slots.map(s=>`Slot ${s.id}: ${s.status}`).join('\n')}`;

        const responseText = await window.geminiService.askQuestion(context, text);

        container.innerHTML += `
            <div class="flex gap-3 flex-row">
                <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-primary/20 text-primary">
                    <i data-lucide="bot" class="w-4 h-4"></i>
                </div>
                <div class="max-w-[80%] rounded-2xl p-3 text-sm bg-surface border border-white/10 text-gray-200 rounded-tl-none">
                    ${responseText}
                </div>
            </div>
        `;
        lucide.createIcons();
        input.disabled = false;
        submitBtn.disabled = false;
        input.focus();
        container.scrollTop = container.scrollHeight;
    });
}

// ==========================================
// Feedback System (localStorage-based)
// ==========================================

function getFeedbackList() {
    try {
        return JSON.parse(localStorage.getItem('flowparking_feedback') || '[]');
    } catch { return []; }
}

function saveFeedbackList(list) {
    localStorage.setItem('flowparking_feedback', JSON.stringify(list));
}

function submitFeedback() {
    const name = document.getElementById('feedback-name').value.trim() || 'Anonim';
    const type = document.getElementById('feedback-type').value;
    const desc = document.getElementById('feedback-desc').value.trim();
    
    if (!desc) {
        alert('Mohon isi deskripsi feedback Anda.');
        return;
    }
    
    const feedback = {
        id: Date.now(),
        name: name,
        type: type,
        description: desc,
        timestamp: new Date().toLocaleString('id-ID'),
        read: false
    };
    
    const list = getFeedbackList();
    list.unshift(feedback); // newest first
    saveFeedbackList(list);
    
    // Reset form
    document.getElementById('feedback-name').value = '';
    document.getElementById('feedback-desc').value = '';
    document.getElementById('feedbackModal').classList.add('hidden');
    
    updateFeedbackBadge();
    alert('Terima kasih! Feedback Anda telah terkirim.');
}

function openFeedbackList() {
    const list = getFeedbackList();
    const container = document.getElementById('feedback-list-container');
    
    if (list.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12">
                <i data-lucide="inbox" class="w-12 h-12 text-gray-600 mx-auto mb-3"></i>
                <p class="text-sm text-gray-500">Belum ada feedback yang masuk.</p>
            </div>
        `;
    } else {
        container.innerHTML = list.map(fb => {
            const typeColor = fb.type.includes('Saran') ? 'text-green-400 bg-green-500/10 border-green-500/20' 
                            : fb.type.includes('Lainnya') ? 'text-blue-400 bg-blue-500/10 border-blue-500/20'
                            : 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
            const unreadDot = !fb.read ? '<span class="w-2 h-2 rounded-full bg-primary inline-block"></span>' : '';
            
            return `
                <div class="bg-surface/50 border border-white/5 rounded-xl p-4 hover:border-white/10 transition-colors">
                    <div class="flex items-start justify-between mb-2">
                        <div class="flex items-center gap-2">
                            ${unreadDot}
                            <span class="font-medium text-white text-sm">${fb.name}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-[10px] text-gray-500">${fb.timestamp}</span>
                            <button onclick="deleteFeedback(${fb.id})" class="text-gray-600 hover:text-red-400 transition-colors">
                                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                    <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border mb-2 ${typeColor}">${fb.type}</span>
                    <p class="text-sm text-gray-300 leading-relaxed">${fb.description}</p>
                </div>
            `;
        }).join('');
    }
    
    // Mark all as read
    const updatedList = list.map(fb => ({ ...fb, read: true }));
    saveFeedbackList(updatedList);
    updateFeedbackBadge();
    
    document.getElementById('feedbackListModal').classList.remove('hidden');
    lucide.createIcons();
}

function deleteFeedback(id) {
    const list = getFeedbackList().filter(fb => fb.id !== id);
    saveFeedbackList(list);
    openFeedbackList(); // refresh the list
}

function clearAllFeedback() {
    if (confirm('Yakin ingin menghapus semua feedback?')) {
        saveFeedbackList([]);
        openFeedbackList(); // refresh
        updateFeedbackBadge();
    }
}

function updateFeedbackBadge() {
    const list = getFeedbackList();
    const unreadCount = list.filter(fb => !fb.read).length;
    const badge = document.getElementById('feedback-badge');
    
    if (unreadCount > 0) {
        badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// Start
document.addEventListener('DOMContentLoaded', () => {
    initDashboard();
    updateFeedbackBadge();
});
