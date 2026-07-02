// js/data.js
// Mock Data untuk mensimulasikan file JSON database agar dapat diakses tanpa server lokal (CORS)

const ParkingData = {
  config: {
    totalSlots: 48,
    entrances: [{ id: 'E1', name: 'Main Entrance', x: 0, y: 10 }],
    exits: [{ id: 'EX1', name: 'West Exit', x: 0, y: 50 }, { id: 'EX2', name: 'East Exit', x: 100, y: 50 }],
    lifts: [{ id: 'L1', name: 'Lobby Lift', x: 50, y: 0 }]
  },
  
  // Mengenerate 48 slot parkir dengan letak x,y untuk grid 8 kolom x 6 baris
  slots: Array.from({ length: 48 }, (_, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    
    // Status acak awal (sebagian besar terisi atau kosong)
    const rand = Math.random();
    let status = 'empty';
    if (rand < 0.6) status = 'occupied';
    else if (rand < 0.65) status = 'process';
    else if (rand < 0.7) status = 'unavailable';

    // Menghitung jarak relatif dari pintu (0,10), lift (50,0) untuk AI logic
    const xPos = col * 12 + 5; // Posisi x kasar dalam persen
    const yPos = row * 15 + 10; // Posisi y kasar dalam persen
    
    const distanceToEntrance = Math.sqrt(Math.pow(xPos - 0, 2) + Math.pow(yPos - 10, 2));
    const distanceToLift = Math.sqrt(Math.pow(xPos - 50, 2) + Math.pow(yPos - 0, 2));
    const distanceToExit = Math.sqrt(Math.pow(xPos - 100, 2) + Math.pow(yPos - 50, 2)); // Ambil exit terdekat
    
    return {
      id: `A${(i + 1).toString().padStart(2, '0')}`,
      type: 'car',
      status: status, // empty, occupied, process, unavailable
      x: xPos,
      y: yPos,
      distanceToEntrance: Math.round(distanceToEntrance),
      distanceToLift: Math.round(distanceToLift),
      distanceToExit: Math.round(distanceToExit),
      block: row < 3 ? 'A' : 'B'
    };
  })
};

// Export ke global window untuk digunakan di app.js
window.ParkingData = ParkingData;
