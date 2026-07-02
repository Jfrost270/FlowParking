// js/app.js

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

let slots = [];
let activeSlotId = null;

function initApp() {
    if (!window.ParkingData) {
        console.error("ParkingData tidak ditemukan. Pastikan data.js dimuat sebelum app.js.");
        return;
    }
    
    // Copy data from mock db
    slots = JSON.parse(JSON.stringify(window.ParkingData.slots));
    
    renderGrid();
    updateStats();
    
    // Simulasi acak dinonaktifkan agar fully rely on Teachable Machine
    // setInterval(simulateRealTimeUpdates, 3000);
}

// ==========================================
// RENDER & UI UPDATES
// ==========================================

function renderGrid() {
    const gridEl = document.getElementById('parking-grid');
    if (!gridEl) return;
    
    gridEl.innerHTML = '';
    
    const createRoad = (label) => {
        const roadEl = document.createElement('div');
        roadEl.className = "col-span-full h-8 md:h-12 w-full flex items-center justify-center relative opacity-60 my-2";
        roadEl.innerHTML = `
            <div class="w-full h-0 border-t-4 border-dashed border-slate-600"></div>
            <div class="absolute bg-[#090D14] px-4 text-slate-500 flex gap-2">
                <svg class="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                <span class="text-xs font-mono font-bold tracking-widest">${label}</span>
                <svg class="w-5 h-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
            </div>
        `;
        return roadEl;
    };

    slots.forEach((slot, index) => {
        if (index === 0) {
            gridEl.appendChild(createRoad("LIFT & LOBBY ACCESS"));
        } else if (index > 0 && index % 16 === 0) {
            gridEl.appendChild(createRoad("DRIVEWAY"));
        }

        const slotEl = document.createElement('button');
        slotEl.className = `relative h-16 md:h-20 rounded-md border-x-4 border-b-2 border-t-0 border-white/10 transition-all duration-300 transform hover:scale-105 flex flex-col items-center justify-end pb-2 cursor-pointer shadow-sm ${getStatusClass(slot.status)}`;
        slotEl.id = `slot-${slot.id}`;
        slotEl.onclick = () => openSlotModal(slot.id);
        
        // Slot ID text
        slotEl.innerHTML = `
            <div class="absolute top-2 w-8 h-8 rounded-sm bg-black/20 flex items-center justify-center">
                <i data-lucide="car" class="w-5 h-5 ${slot.status === 'empty' || slot.status === 'unavailable' ? 'opacity-0' : 'opacity-80 text-white'}"></i>
            </div>
            <span class="text-xs font-bold text-white/90 drop-shadow-md z-10">${slot.id}</span>
            <div class="absolute bottom-1 right-1 w-2 h-2 rounded-full ${slot.status === 'process' ? 'bg-white animate-ping' : 'hidden'}"></div>
        `;
        
        gridEl.appendChild(slotEl);

        if (index === slots.length - 1) {
            gridEl.appendChild(createRoad("MAIN ENTRANCE & EXIT"));
        }
    });
}

function updateStats() {
    const emptyCount = slots.filter(s => s.status === 'empty').length;
    const occupiedCount = slots.filter(s => s.status === 'occupied').length;
    const total = slots.length;
    const occupancyRate = Math.round((occupiedCount / total) * 100) || 0;
    
    const elEmpty = document.getElementById('stat-empty');
    const elOccupied = document.getElementById('stat-occupied');
    const elRate = document.getElementById('stat-rate');
    const elBar = document.getElementById('stat-bar');
    
    if (elEmpty) elEmpty.innerText = emptyCount;
    if (elOccupied) elOccupied.innerText = occupiedCount;
    if (elRate) {
        elRate.innerText = `${occupancyRate}% Penuh`;
        elRate.className = occupancyRate > 80 ? 'text-danger font-medium' : (occupancyRate > 50 ? 'text-warning font-medium' : 'text-success font-medium');
    }
    if (elBar) {
        elBar.style.width = `${occupancyRate}%`;
        elBar.className = `h-1.5 rounded-full transition-all duration-500 ${occupancyRate > 80 ? 'bg-danger' : (occupancyRate > 50 ? 'bg-warning' : 'bg-success')}`;
    }
}

function getStatusClass(status) {
    switch (status) {
        case 'empty': return 'slot-empty hover:shadow-[0_0_15px_rgba(34,197,94,0.4)]';
        case 'occupied': return 'slot-occupied opacity-50 cursor-not-allowed';
        case 'process': return 'slot-process pulse-active';
        case 'unavailable': return 'slot-unavailable opacity-30 cursor-not-allowed';
        default: return 'bg-slate-700';
    }
}

function updateSlotUI(slot) {
    const el = document.getElementById(`slot-${slot.id}`);
    if (el) {
        el.className = `relative h-16 md:h-20 rounded-md border-x-4 border-b-2 border-t-0 border-white/10 transition-all duration-300 transform hover:scale-105 flex flex-col items-center justify-end pb-2 cursor-pointer shadow-sm ${getStatusClass(slot.status)}`;
        el.innerHTML = `
            <div class="absolute top-2 w-8 h-8 rounded-sm bg-black/20 flex items-center justify-center">
                <i data-lucide="car" class="w-5 h-5 ${slot.status === 'empty' || slot.status === 'unavailable' ? 'opacity-0' : 'opacity-80 text-white'}"></i>
            </div>
            <span class="text-xs font-bold text-white/90 drop-shadow-md z-10">${slot.id}</span>
            <div class="absolute bottom-1 right-1 w-2 h-2 rounded-full ${slot.status === 'process' ? 'bg-white animate-ping' : 'hidden'}"></div>
        `;
        // Re-init lucide icons on this updated element
        if (window.lucide) {
            lucide.createIcons({ root: el });
        }
    }
}

// ==========================================
// SIMULASI REAL-TIME
// ==========================================

function simulateRealTimeUpdates() {
    // Hanya ubah 1-2 slot sesekali untuk menjaga agar tidak terlalu cepat
    if (Math.random() > 0.4) return;
    
    const targetIdx = Math.floor(Math.random() * slots.length);
    const slot = slots[targetIdx];
    
    if (slot.status === 'unavailable') return;
    
    let newStatus = slot.status;
    
    if (slot.status === 'empty') {
        // Mobil mulai masuk
        newStatus = 'process';
        setTimeout(() => {
            slot.status = 'occupied';
            updateSlotUI(slot);
            updateStats();
        }, 3000);
    } else if (slot.status === 'occupied') {
        // Mobil mulai keluar
        newStatus = 'process';
        setTimeout(() => {
            slot.status = 'empty';
            updateSlotUI(slot);
            updateStats();
        }, 3000);
    } else if (slot.status === 'process') {
        // Biarkan proses selesai via timeout sebelumnya
        return;
    }
    
    slot.status = newStatus;
    updateSlotUI(slot);
    updateStats();
}

// ==========================================
// AI RECOMMENDATION ENGINE (Mock)
// ==========================================

function requestAiRecommendation(preference) {
    // Reset highlights
    document.querySelectorAll('[id^="slot-"]').forEach(el => {
        el.classList.remove('ring-4', 'ring-cyan', 'ring-offset-2', 'ring-offset-[#090D14]');
    });
    hideNavigationPath();
    
    const emptySlots = slots.filter(s => s.status === 'empty');
    if (emptySlots.length === 0) {
        alert("Maaf, tidak ada slot kosong saat ini.");
        return;
    }
    
    let bestSlot = null;
    let reasonText = "";
    
    // Algoritma scoring sederhana
    if (preference === 'entrance') {
        bestSlot = emptySlots.reduce((prev, curr) => (prev.distanceToEntrance < curr.distanceToEntrance ? prev : curr));
        reasonText = "Slot terdekat dari pintu masuk (Jarak: " + bestSlot.distanceToEntrance + "m). Menghemat waktu kedatangan.";
    } else if (preference === 'lift') {
        bestSlot = emptySlots.reduce((prev, curr) => (prev.distanceToLift < curr.distanceToLift ? prev : curr));
        reasonText = "Akses tercepat ke Lift Lobby (Jarak: " + bestSlot.distanceToLift + "m). Ideal jika Anda membawa barang.";
    } else if (preference === 'fastest') {
        // Cari area sepi: slot kosong di bagian belakang (y besar) atau ambil acak dari blok belakang
        const quietSlots = emptySlots.filter(s => s.y > 50);
        bestSlot = quietSlots.length > 0 ? quietSlots[0] : emptySlots[emptySlots.length - 1];
        reasonText = "Terletak di area paling sepi dengan kepadatan traffic terendah saat ini.";
    }
    
    if (bestSlot) {
        showAiResult(bestSlot, reasonText);
    }
}

function showAiResult(slot, reason) {
    const box = document.getElementById('ai-result-box');
    const slotIdEl = document.getElementById('ai-slot-id');
    const reasonEl = document.getElementById('ai-reason');
    const etaEl = document.getElementById('ai-eta');
    
    box.classList.remove('hidden');
    slotIdEl.innerText = slot.id;
    reasonEl.innerText = reason;
    
    // Mock ETA berdasarkan jarak kasar
    const eta = Math.max(1, Math.round(slot.distanceToEntrance / 10));
    etaEl.innerText = `ETA ${eta} min`;
    
    // Highlight slot on map
    const slotEl = document.getElementById(`slot-${slot.id}`);
    if (slotEl) {
        slotEl.classList.add('ring-4', 'ring-cyan', 'ring-offset-2', 'ring-offset-[#090D14]');
    }
    
    activeSlotId = slot.id;
}

// ==========================================
// MODALS & INTERACTIONS
// ==========================================

function openSlotModal(id) {
    const slot = slots.find(s => s.id === id);
    if (!slot) return;
    
    activeSlotId = id;
    
    const modal = document.getElementById('slot-modal');
    const content = document.getElementById('slot-modal-content');
    
    document.getElementById('modal-slot-id').innerText = slot.id;
    document.getElementById('modal-slot-lift').innerText = slot.distanceToLift;
    document.getElementById('modal-slot-exit').innerText = slot.distanceToExit;
    
    const statusEl = document.getElementById('modal-slot-status');
    const btnPark = document.getElementById('btn-park-here');
    const btnExit = document.getElementById('btn-exit-route');
    
    btnPark.classList.add('hidden');
    btnExit.classList.add('hidden');
    
    switch(slot.status) {
        case 'empty':
            statusEl.innerText = "KOSONG";
            statusEl.className = "px-2 py-1 rounded font-bold text-xs bg-success/20 text-success border border-success/30";
            btnPark.classList.remove('hidden');
            break;
        case 'occupied':
            statusEl.innerText = "TERISI";
            statusEl.className = "px-2 py-1 rounded font-bold text-xs bg-danger/20 text-danger border border-danger/30";
            btnExit.classList.remove('hidden');
            break;
        case 'process':
            statusEl.innerText = "PROSES KELUAR/MASUK";
            statusEl.className = "px-2 py-1 rounded font-bold text-xs bg-warning/20 text-warning border border-warning/30";
            break;
        case 'unavailable':
            statusEl.innerText = "TIDAK TERSEDIA";
            statusEl.className = "px-2 py-1 rounded font-bold text-xs bg-slate-500/20 text-slate-400 border border-slate-500/30";
            break;
    }
    
    modal.classList.remove('hidden');
    // Animasi fadeIn
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
    }, 10);
}

function closeModal() {
    const modal = document.getElementById('slot-modal');
    const content = document.getElementById('slot-modal-content');
    
    modal.classList.add('opacity-0');
    content.classList.add('scale-95');
    
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 300);
}

// ==========================================
// SMART NAVIGATION (SVG Pathing)
// ==========================================

function parkHere() {
    closeModal();
    startNavigation();
}

function startNavigation() {
    if (!activeSlotId) return;
    
    const slot = slots.find(s => s.id === activeSlotId);
    if (!slot || slot.status !== 'empty') {
        alert("Slot tidak tersedia untuk diparkir.");
        return;
    }
    
    drawPathToSlot(slot, 'entrance');
}

function findExitRoute() {
    closeModal();
    
    if (!activeSlotId) return;
    
    const slot = slots.find(s => s.id === activeSlotId);
    if (!slot || slot.status !== 'occupied') return;
    
    drawPathToSlot(slot, 'exit');
}

function drawPathToSlot(slot, type = 'entrance') {
    const svgLayer = document.getElementById('nav-svg');
    const pathEl = document.getElementById('nav-path');
    const gridEl = document.getElementById('parking-grid');
    const targetEl = document.getElementById(`slot-${slot.id}`);
    
    if (!svgLayer || !pathEl || !gridEl || !targetEl) return;
    
    svgLayer.style.display = 'block';
    
    // Dapatkan koordinat absolut elemen di dalam kontainer SVG
    const svgRect = svgLayer.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    
    // Hitung titik tengah target relatif terhadap SVG
    const targetX = (targetRect.left - svgRect.left) + (targetRect.width / 2);
    const targetY = (targetRect.top - svgRect.top) + (targetRect.height / 2);
    
    // Menentukan baris (row) dari slot untuk mengetahui orientasi parkir
    const slotIndex = slots.findIndex(s => s.id === slot.id);
    const row = Math.floor(slotIndex / 8);
    
    // Slot baris genap (0, 2, 4) menghadap ke driveway di ATAS-nya
    // Slot baris ganjil (1, 3, 5) menghadap ke driveway di BAWAH-nya
    const isAccessedFromAbove = (row % 2 === 0);
    const drivewayY = isAccessedFromAbove 
        ? (targetRect.top - svgRect.top) - 16 // 16px di atas slot
        : (targetRect.bottom - svgRect.top) + 16; // 16px di bawah slot

    let d = "";
    
    if (type === 'entrance') {
        // Pintu masuk ada di bawah kiri (Area Padding)
        const startX = 16; 
        const startY = svgRect.height - 16;
        pathEl.setAttribute('stroke', '#06B6D4'); // Cyan
        
        // Rute: Masuk -> Jalan Lurus ke Atas via Lorong Kiri -> Belok Kanan ke Driveway -> Masuk Slot
        d = `M ${startX} ${startY} L ${startX} ${drivewayY} L ${targetX} ${drivewayY} L ${targetX} ${targetY}`;
    } else {
        // Pintu keluar ada di bawah kanan
        const startX = targetX;
        const startY = targetY;
        const exitX = svgRect.width - 16;
        const exitY = svgRect.height - 16;
        pathEl.setAttribute('stroke', '#22C55E'); // Green for exit
        
        // Rute: Keluar Slot -> Maju ke Driveway -> Belok Kanan/Kiri ke Lorong Kanan -> Turun ke Exit
        d = `M ${startX} ${startY} L ${startX} ${drivewayY} L ${exitX} ${drivewayY} L ${exitX} ${exitY}`;
    }
    
    pathEl.setAttribute('d', d);
    
    animatePath();
    
    // Ubah status ke process setelah delay untuk mensimulasikan mobil masuk
    if (type === 'entrance') {
        setTimeout(() => {
            slot.status = 'process';
            updateSlotUI(slot);
            setTimeout(() => {
                slot.status = 'occupied';
                updateSlotUI(slot);
                updateStats();
                hideNavigationPath();
            }, 3000);
        }, 4000);
    }
}

function animatePath() {
    const pathEl = document.getElementById('nav-path');
    // Reset animation
    pathEl.style.animation = 'none';
    pathEl.offsetHeight; // trigger reflow
    pathEl.style.animation = null; 
    pathEl.classList.add('route-path');
}

function hideNavigationPath() {
    const svgLayer = document.getElementById('nav-svg');
    if (svgLayer) svgLayer.style.display = 'none';
}

// ==========================================
// FEEDBACK FORM
// ==========================================

function toggleFeedback() {
    const modal = document.getElementById('feedback-modal');
    const content = document.getElementById('feedback-modal-content');
    
    if (modal.classList.contains('hidden')) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            content.classList.remove('scale-95');
        }, 10);
    } else {
        modal.classList.add('opacity-0');
        content.classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
        }, 300);
    }
}

function submitFeedback(e) {
    e.preventDefault();
    // Simulasi pengiriman data
    setTimeout(() => {
        toggleFeedback();
        document.getElementById('feedback-form').reset();
        
        // Buat custom toast notification
        const toast = document.createElement('div');
        toast.className = "fixed bottom-8 left-1/2 -translate-x-1/2 glass px-6 py-3 rounded-full flex items-center gap-2 border border-success/30 shadow-[0_0_20px_rgba(34,197,94,0.3)] z-[100] animate-float";
        toast.innerHTML = `
            <i data-lucide="check-circle" class="w-5 h-5 text-success"></i>
            <span class="text-sm font-medium text-white">Laporan berhasil dikirim! Terima kasih.</span>
        `;
        document.body.appendChild(toast);
        lucide.createIcons();
        
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.5s';
            setTimeout(() => toast.remove(), 500);
        }, 3000);
        
    }, 500);
}

// ==========================================
// GEMINI AI CHAT PANEL
// ==========================================

document.getElementById("ai-chat-toggle")?.addEventListener("click", () => {
    const panel = document.getElementById("ai-chat-panel");
    panel.classList.toggle("hidden");
    panel.classList.toggle("flex");
});

document.getElementById("ai-chat-send")?.addEventListener("click", sendChat);
document.getElementById("ai-chat-input")?.addEventListener("keydown", e => {
    if (e.key === "Enter") sendChat();
});

async function sendChat() {
    const input   = document.getElementById("ai-chat-input");
    const msgs    = document.getElementById("ai-chat-messages");
    const userMsg = input.value.trim();
    if (!userMsg) return;

    // Show user bubble
    msgs.innerHTML += `<div class="text-right"><span class="bg-blue/30 px-3 py-1.5 rounded-xl inline-block">${userMsg}</span></div>`;
    input.value = "";
    msgs.scrollTop = msgs.scrollHeight;

    // Show typing indicator
    const typingId = "typing-" + Date.now();
    msgs.innerHTML += `<div id="${typingId}" class="text-slate-400 italic text-xs">FlowParking AI is thinking...</div>`;
    msgs.scrollTop = msgs.scrollHeight;

    try {
        const reply = await window.GeminiAssistant.chatWithAssistant(userMsg);
        document.getElementById(typingId)?.remove();
        msgs.innerHTML += `<div class="text-left"><span class="bg-white/5 px-3 py-1.5 rounded-xl inline-block">${reply}</span></div>`;
    } catch (err) {
        document.getElementById(typingId)?.remove();
        msgs.innerHTML += `<div class="text-left"><span class="bg-danger/10 border border-danger/30 text-danger px-3 py-1.5 rounded-xl inline-block text-xs">${err.message}</span></div>`;
    }

    msgs.scrollTop = msgs.scrollHeight;
}

// ==========================================
// LIVE WEBCAM DETECTION (Teachable Machine)
// ==========================================

let liveDetectionActive = false;

async function startLiveDetection() {
    if (liveDetectionActive) {
        stopLiveDetection();
        return;
    }

    const btn    = document.getElementById("cam-toggle-btn");
    const video  = document.getElementById("parking-cam");
    const canvas = document.getElementById("parking-canvas");
    const panel  = document.getElementById("cam-preview-panel");
    const label  = document.getElementById("cam-label");
    const ctx    = canvas.getContext("2d");

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        await video.play();

        canvas.width  = video.videoWidth  || 320;
        canvas.height = video.videoHeight || 240;

        // Show the preview panel
        if (panel) panel.classList.remove("hidden");
        if (btn) {
            btn.innerHTML = `<i data-lucide="video-off" class="w-4 h-4"></i><span>Stop Camera</span>`;
            btn.classList.replace("bg-cyan/10", "bg-danger/20");
            btn.classList.replace("border-cyan/20", "border-danger/30");
            btn.classList.replace("text-cyan", "text-danger");
            lucide.createIcons({ root: btn });
        }

        liveDetectionActive = true;
        window._liveStream = stream;

        // Detection loop
        window._detectionInterval = setInterval(async () => {
            if (!liveDetectionActive) return;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            if (window.ParkingDetector && model) {
                try {
                    const prediction = await window.ParkingDetector.classifySlot(canvas);
                    if (label) label.textContent = `AI: ${prediction.toUpperCase()}`;
                    console.log("Live prediction:", prediction);
                    
                    // Map parameter Teachable Machine ke UI (contoh: slot A01)
                    const normalizedLabel = prediction.toLowerCase().trim();
                    if (["empty", "occupied", "process", "unavailable"].includes(normalizedLabel)) {
                        const slotA01 = slots.find(s => s.id === "A01");
                        if (slotA01 && slotA01.status !== normalizedLabel) {
                            slotA01.status = normalizedLabel;
                            updateSlotUI(slotA01);
                            updateStats();
                        }
                    }
                } catch (e) {
                    if (label) label.textContent = "Model loading...";
                }
            } else {
                if (label) label.textContent = "Camera active (model not loaded)";
            }
        }, 2000);

    } catch (err) {
        alert("Camera error: " + err.message + "\n\nMake sure you allow camera access in the browser.");
    }
}

function stopLiveDetection() {
    liveDetectionActive = false;
    clearInterval(window._detectionInterval);

    if (window._liveStream) {
        window._liveStream.getTracks().forEach(t => t.stop());
        window._liveStream = null;
    }

    const btn   = document.getElementById("cam-toggle-btn");
    const panel = document.getElementById("cam-preview-panel");
    const video = document.getElementById("parking-cam");

    if (panel) panel.classList.add("hidden");
    if (video) video.srcObject = null;
    if (btn) {
        btn.innerHTML = `<i data-lucide="video" class="w-4 h-4"></i><span>Live Camera</span>`;
        btn.classList.replace("bg-danger/20", "bg-cyan/10");
        btn.classList.replace("border-danger/30", "border-cyan/20");
        btn.classList.replace("text-danger", "text-cyan");
        lucide.createIcons({ root: btn });
    }
}
