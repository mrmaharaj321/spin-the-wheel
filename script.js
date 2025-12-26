const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const resultModal = document.getElementById('resultModal');
const resultTitle = document.getElementById('resultTitle');
const resultText = document.getElementById('resultText');
const closeModalBtn = document.getElementById('closeModalBtn');

// Configuration
const colors = ['#6b3a1d', '#d47e2e', '#f4e6c6'];
const items = [
    { label: 'Better Luck Next Time', probability: 35 },
    { label: 'Flat 5% Off', probability: 10 },
    { label: 'Flat 10% Off', probability: 20 },
    { label: 'Flat 15% Off', probability: 15 },
    { label: 'BOGO', probability: 5 },
    { label: 'Spin Again', probability: 15 }
    // { label: 'Free KriGoRu Journals', probability: 5 }
];

// Verify probabilities sum to 100 (for debugging)
const totalProb = items.reduce((sum, item) => sum + item.probability, 0);
console.log('Total Probability:', totalProb);

const numSegments = items.length;
const arcSize = (2 * Math.PI) / numSegments;
let currentRotation = 0;

// Sound Manager using Web Audio API
class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.5; // Increased volume
        this.masterGain.connect(this.ctx.destination);
        this.initialized = false;
    }

    init() {
        if (!this.initialized) {
            this.ctx.resume().then(() => {
                this.initialized = true;
                console.log('AudioContext resumed');
            });
        }
    }

    playTone(freq, type, duration, startTime = 0) {
        if (this.ctx.state === 'suspended') this.init();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);

        // Envelope
        gain.gain.setValueAtTime(0, this.ctx.currentTime + startTime);
        gain.gain.linearRampToValueAtTime(1, this.ctx.currentTime + startTime + 0.01); // Attack
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + startTime + duration); // Decay

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    }

    playClick() {
        this.playTone(800, 'sine', 0.1);
    }

    playTick() {
        if (this.ctx.state === 'suspended') this.init();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);

        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.5, this.ctx.currentTime + 0.01);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.05);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + 0.05);
    }

    playWin() {
        if (this.ctx.state === 'suspended') this.init();
        // Major chord fanfare
        const now = 0;
        this.playTone(523.25, 'sine', 0.4, now);       // C5
        this.playTone(659.25, 'sine', 0.4, now + 0.1); // E5
        this.playTone(783.99, 'sine', 0.4, now + 0.2); // G5
        this.playTone(1046.50, 'sine', 1.0, now + 0.3); // C6
    }
}

const soundManager = new SoundManager();

// Initialize audio on first user interaction
document.addEventListener('click', () => {
    soundManager.init();
}, { once: true });

// Draw the wheel
function drawWheel() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = canvas.width / 2 - 10; // Padding

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < numSegments; i++) {
        const angle = i * arcSize;

        // Draw segment
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, angle, angle + arcSize);
        ctx.closePath();

        // Fill color (Alternating pattern)
        // Special case for the last segment if it matches the first (in a circle)
        let colorIndex = i % colors.length;
        if (i === numSegments - 1 && colorIndex === 0) {
            colorIndex = 1;
        }
        ctx.fillStyle = colors[colorIndex];
        ctx.fill();

        // Stroke
        ctx.strokeStyle = '#3b3b3b';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw Text
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angle + arcSize / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = (i % colors.length === 2) ? '#3b3b3b' : '#ffffff'; // Dark text on light color
        ctx.font = 'bold 18px Outfit';
        ctx.fillText(items[i].label, radius - 30, 10);
        ctx.restore();
    }

    // Draw center circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, 2 * Math.PI);
    ctx.fillStyle = '#3b3b3b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffd700';
    ctx.fill();
}

// Weighted Random Selection
function getWeightedResult() {
    const random = Math.random() * 100;
    let cumulativeProbability = 0;

    for (let i = 0; i < items.length; i++) {
        cumulativeProbability += items[i].probability;
        if (random < cumulativeProbability) {
            return i;
        }
    }
    return items.length - 1; // Fallback
}

// Spin Logic
function spin() {
    if (spinBtn.disabled) return;

    // Resume AudioContext on user interaction
    soundManager.init();

    soundManager.playClick();

    spinBtn.disabled = true;
    resultModal.classList.remove('show');

    const winningIndex = getWeightedResult();
    const winningItem = items[winningIndex];

    // Calculate rotation
    const spins = 5;
    const degreesPerSegment = 360 / numSegments;
    const randomOffset = (Math.random() - 0.5) * (degreesPerSegment * 0.8);
    const segmentCenterAngle = (winningIndex * degreesPerSegment) + (degreesPerSegment / 2);

    let targetRotation = 270 - segmentCenterAngle + randomOffset;
    targetRotation += (360 * spins);

    const finalAngle = (270 - segmentCenterAngle + randomOffset) % 360;
    let newRotation = currentRotation + (360 * spins) + (finalAngle - (currentRotation % 360));

    if (newRotation < currentRotation + (360 * spins)) {
        newRotation += 360;
    }

    currentRotation = newRotation;

    // Apply CSS
    canvas.style.transform = `rotate(${currentRotation}deg)`;

    // Ticking Sound Effect Simulation
    let tickCount = 0;
    const initialInterval = 50;
    let currentInterval = initialInterval;
    let tickTimer;

    const playTicks = () => {
        soundManager.playTick();
        tickCount++;

        // Slow down the ticks
        currentInterval += 15;

        if (currentInterval < 400) { // Stop ticking when it gets too slow
            tickTimer = setTimeout(playTicks, currentInterval);
        }
    };

    playTicks();

    // Show result after animation
    setTimeout(() => {
        clearTimeout(tickTimer); // Ensure ticks stop
        showResult(winningItem);
        spinBtn.disabled = false;
    }, 4000); // Matches CSS transition time
}

function showResult(item) {
    resultTitle.textContent = "Result";
    resultText.textContent = `You got: ${item.label}`;

    if (item.label === "Better Luck Next Time") {
        resultTitle.textContent = "Oh no!";
    } else if (item.label === "Spin Again") {
        resultTitle.textContent = "So Close!";
        // soundManager.playClick();
    } else {
        resultTitle.textContent = "Congratulations!";
        soundManager.playWin();
        triggerConfetti();
    }

    resultModal.classList.add('show');
}

function triggerConfetti() {
    if (typeof confetti === 'function') {
        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#ffd700', '#d47e2e', '#ffffff']
        });
    }
}

closeModalBtn.addEventListener('click', () => {
    resultModal.classList.remove('show');
});

spinBtn.addEventListener('click', spin);

// Initial Draw
drawWheel();
