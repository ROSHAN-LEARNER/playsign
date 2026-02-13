const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('canvas');
const canvasCtx = canvasElement.getContext('2d');

const numberDisplay = document.getElementById('number');
const questionDisplay = document.getElementById('q-text');
const scoreDisplay = document.getElementById('score');
const feedbackOverlay = document.getElementById('feedback-overlay');

let currentAnswer = 0;
let score = 0;
let isCelebrating = false;
let wrongCooldown = false;
let lastCheckedAnswer = null;

let fingerHistory = [];
const STABLE_FRAMES = 7;

function generateQuestion() {
    const operator = Math.random() > 0.5 ? "+" : "-";
    let num1, num2, answer;

    do {
        num1 = Math.floor(Math.random() * 6);
        num2 = Math.floor(Math.random() * 6);

        if (operator === "-" && num2 > num1) {
            [num1, num2] = [num2, num1];
        }

        answer = operator === "+" ? num1 + num2 : num1 - num2;
    } while (answer > 5);

    currentAnswer = answer;

    questionDisplay.innerText = `${num1} ${operator} ${num2}`;
    isCelebrating = false;
    wrongCooldown = false;
    lastCheckedAnswer = null;
    feedbackOverlay.classList.add('hidden');
}

function countFingers(landmarks, handedness) {
    let count = 0;

    if (handedness === "Right") {
        if (landmarks[4].x < landmarks[3].x) count++;
    } else {
        if (landmarks[4].x > landmarks[3].x) count++;
    }

    const tips = [8, 12, 16, 20];
    const pips = [6, 10, 14, 18];

    for (let i = 0; i < tips.length; i++) {
        if (landmarks[tips[i]].y < landmarks[pips[i]].y) {
            count++;
        }
    }

    return count;
}

function celebrate() {
    isCelebrating = true;
    score += 10;
    scoreDisplay.innerText = score;

    feedbackOverlay.classList.remove('hidden');
    feedbackOverlay.innerText = "🎉 Correct!";
    feedbackOverlay.style.backgroundColor = "rgba(0, 180, 0, 0.85)";

    if (typeof confetti === "function") {
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 }
        });
    }

    setTimeout(() => {
        generateQuestion();
    }, 2000);
}

function showWrong() {
    if (wrongCooldown || isCelebrating) return;

    wrongCooldown = true;

    feedbackOverlay.classList.remove('hidden');
    feedbackOverlay.innerText = "❌ Wrong! Try Again";
    feedbackOverlay.style.backgroundColor = "rgba(220, 0, 0, 0.85)";

    setTimeout(() => {
        feedbackOverlay.classList.add('hidden');
        wrongCooldown = false;
    }, 1500);
}

const hands = new Hands({
    locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7
});

hands.onResults(onResults);

const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({ image: videoElement });
    },
    width: 640,
    height: 480
});

camera.start();

function onResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    canvasCtx.drawImage(
        results.image,
        0,
        0,
        canvasElement.width,
        canvasElement.height
    );

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {

        const landmarks = results.multiHandLandmarks[0];
        const handedness = results.multiHandedness[0].label;

        drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
            color: "#FFFFFF",
            lineWidth: 4
        });

        drawLandmarks(canvasCtx, landmarks, {
            color: "#FF4081",
            radius: 4
        });

        const fingers = countFingers(landmarks, handedness);

        fingerHistory.push(fingers);

        if (fingerHistory.length > STABLE_FRAMES) {
            fingerHistory.shift();
        }

        const isStable =
            fingerHistory.length === STABLE_FRAMES &&
            fingerHistory.every(val => val === fingerHistory[0]);

        if (isStable) {
            const detected = fingerHistory[0];
            numberDisplay.innerText = detected;

        if (!isCelebrating) {
            if (detected === currentAnswer) {
              celebrate();
            } else if (detected !== 0 && detected !== lastCheckedAnswer) {
              showWrong();
            }
            lastCheckedAnswer = detected;
            }
        }

    } else {
        numberDisplay.innerText = "0";
        fingerHistory = [];
    }

    canvasCtx.restore();
}

generateQuestion();

videoElement.onloadedmetadata = () => {
    canvasElement.width = videoElement.videoWidth;
    canvasElement.height = videoElement.videoHeight;
};