let video;
let hands;
let detections = [];
let score = 0;
let targetGesture = 0; // 0: 槍 (1.png), 1: 拳頭 (2.webp), 2: 布 (3.jpg)
let targetImages = [];
let lastCheckTime = 0;
let checkInterval = 3000; // 每回合 3 秒
let gameState = 'PLAYING'; // 'PLAYING' 或 'GAMEOVER'
let currentGesture = "Unknown";
let message = "";
let messageTimer = 0;

function preload() {
  // 載入三張圖片
  targetImages[0] = loadImage('pic/1.png');
  targetImages[1] = loadImage('pic/2.webp');
  targetImages[2] = loadImage('pic/3.jpg');
}

function setup() {
  // 產生全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  
  // 擷取攝影機影像
  video = createCapture(VIDEO);
  video.hide(); // 隱藏預設產生的 HTML 影片元素

  // 初始化 MediaPipe Hands
  hands = new Hands({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
  }});
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });
  hands.onResults(gotFaces);

  // 透過 Camera utility 來啟動攝影機並傳送影像給 MediaPipe
  const camera = new Camera(video.elt, {
    onFrame: async () => {
      await hands.send({image: video.elt});
    },
    width: 640,
    height: 480
  });
  camera.start();

  // 遊戲初始設定
  lastCheckTime = millis();
  targetGesture = floor(random(3));
}

// 當 MediaPipe 辨識到手部時的 callback
function gotFaces(results) {
  detections = results.multiHandLandmarks;
  if (detections && detections.length > 0) {
    currentGesture = detectGesture(detections[0]);
  } else {
    currentGesture = "Unknown";
  }
}

// 判斷手勢邏輯
function detectGesture(landmarks) {
  let getDist = (p1, p2) => dist(p1.x, p1.y, p2.x, p2.y);
  let wrist = landmarks[0];

  // 判斷手指是否伸直 (指尖到手腕的距離 > 關節到手腕的距離)
  let thumbOpen = getDist(wrist, landmarks[4]) > getDist(wrist, landmarks[3]);
  let indexOpen = getDist(wrist, landmarks[8]) > getDist(wrist, landmarks[6]);
  let middleOpen = getDist(wrist, landmarks[12]) > getDist(wrist, landmarks[10]);
  let ringOpen = getDist(wrist, landmarks[16]) > getDist(wrist, landmarks[14]);
  let pinkyOpen = getDist(wrist, landmarks[20]) > getDist(wrist, landmarks[18]);

  if (thumbOpen && indexOpen && !middleOpen && !ringOpen && !pinkyOpen) return "Gun"; // 槍
  if (!indexOpen && !middleOpen && !ringOpen && !pinkyOpen) return "Fist"; // 握拳
  if (thumbOpen && indexOpen && middleOpen && ringOpen && pinkyOpen) return "Paper"; // 布

  return "Unknown";
}

function draw() {
  // 設定背景顏色
  background('#e7c6ff');
  
  // 若過關則停止更新畫面，直接顯示過關訊息
  if (gameState === 'GAMEOVER') {
    fill(0);
    textSize(64);
    textAlign(CENTER, CENTER);
    text("成功過關！", width / 2, height / 2);
    return;
  }

  // 計算 50% 畫布的寬高
  let vw = width * 0.5;
  let vh = height * 0.5;
  
  // 計算置中時的左上角 x, y 座標
  let x = (width - vw) / 2;
  let y = (height - vh) / 2;
  
  push();
  // 左右顛倒處理 (以畫布中心線做翻轉)
  translate(width, 0);
  scale(-1, 1);
  
  // 繪製影像。因為畫布已經左右翻轉，在正中間的 x 座標不變
  image(video, x, y, vw, vh);

  // 在影像上繪製藍色骨架
  if (detections && detections.length > 0) {
    drawSkeleton(detections[0], x, y, vw, vh);
  }
  pop();

  // 顯示當前抽取的目標圖片 (置於攝影機畫面正上方)
  let img = targetImages[targetGesture];
  if (img) {
    imageMode(CENTER);
    image(img, width / 2, y / 2, 120, 120);
    imageMode(CORNER);
  }

  // 顯示分數於右上角
  fill(0);
  textSize(32);
  textAlign(RIGHT, TOP);
  text("分數: " + score, width - 20, 20);

  // 顯示倒數計時
  let timeLeft = max(0, checkInterval - (millis() - lastCheckTime));
  textAlign(LEFT, TOP);
  text("倒數: " + ceil(timeLeft / 1000) + " 秒", 20, 20);

  // 顯示判定結果訊息 (停留一秒)
  if (millis() - messageTimer < 1000) {
    textAlign(CENTER, CENTER);
    textSize(48);
    fill(message === "答對了！+1分" ? 'green' : 'red');
    text(message, width / 2, height - y / 2);
  }

  // 時間到時，觸發遊戲判定
  if (timeLeft === 0) {
    checkGameLogic();
  }
}

// 遊戲判定邏輯
function checkGameLogic() {
  // 目標陣列對應: [0]1.png = 槍(Gun), [1]2.webp = 拳頭(Fist), [2]3.jpg = 布(Paper)
  let expected = ["Gun", "Fist", "Paper"][targetGesture];
  
  if (currentGesture === expected) {
    score += 1;
    message = "答對了！+1分";
  } else {
    score -= 2;
    message = "答錯了！-2分";
  }
  
  messageTimer = millis(); // 紀錄提示訊息出現的時間

  // 判斷是否過關或進入下一回合
  if (score >= 5) {
    gameState = 'GAMEOVER';
  } else {
    targetGesture = floor(random(3));
    lastCheckTime = millis();
  }
}

// 繪製手部骨架
function drawSkeleton(landmarks, vx, vy, vw, vh) {
  stroke('blue');
  strokeWeight(4);
  fill('blue');

  // 定義手部骨架連線方式
  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  // 畫出連線
  for (let i = 0; i < connections.length; i++) {
    let p1 = landmarks[connections[i][0]];
    let p2 = landmarks[connections[i][1]];
    let x1 = vx + p1.x * vw;
    let y1 = vy + p1.y * vh;
    let x2 = vx + p2.x * vw;
    let y2 = vy + p2.y * vh;
    line(x1, y1, x2, y2);
  }

  // 畫出關節點
  for (let i = 0; i < landmarks.length; i++) {
    let p = landmarks[i];
    let px = vx + p.x * vw;
    let py = vy + p.y * vh;
    circle(px, py, 8);
  }
}

// 當視窗改變大小時，自動調整畫布與重新計算比例
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}