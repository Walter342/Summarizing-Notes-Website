let summaryText = "";
let utterance;

// ===== Particle Background =====
const canvas = document.getElementById('backgroundCanvas');
const ctx = canvas.getContext('2d');
let particles = [];
let particleCount = 80;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

for (let i = 0; i < particleCount; i++) {
  particles.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    radius: Math.random() * 3 + 1,
    speedX: (Math.random() - 0.5) * 0.5,
    speedY: (Math.random() - 0.5) * 0.5,
  });
}

function drawParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fill();
    ctx.closePath();
    p.x += p.speedX;
    p.y += p.speedY;
    if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
    if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;
  });
  requestAnimationFrame(drawParticles);
}
drawParticles();

// ===== Helper Functions for Smart Summarization =====
function isHeading(sentence) {
  return sentence.length < 100 && (sentence === sentence.toUpperCase() || sentence.endsWith(":"));
}

function isBullet(sentence) {
  return sentence.trim().startsWith("-") || sentence.trim().startsWith("•") || /^\d+\./.test(sentence.trim());
}

// ===== Robust Text Cleaning =====
function cleanText(text) {
  if (!text) return "";

  // 1. Add space between lowercase + uppercase
  text = text.replace(/([a-z])([A-Z])/g, "$1 $2");

  // 2. Add space between number + letter
  text = text.replace(/([0-9])([A-Za-z])/g, "$1 $2");
  text = text.replace(/([A-Za-z])([0-9])/g, "$1 $2");

  // 3. Replace multiple spaces/newlines with single space
  text = text.replace(/\s+/g, " ");

  return text.trim();
}

// ===== Smart Structured Summarization =====
function summarizeStructured(text) {
  text = cleanText(text);
  let sentences = text.match(/[^.!?]+[.!?]/g) || [];
  if (sentences.length === 0) return "No content found to summarize.";

  let summary = "";
  let currentHeading = "General";

  sentences.forEach(s => {
    s = s.trim();
    if (!s) return;

    if (isHeading(s)) {
      currentHeading = s;
      summary += "\n\n" + currentHeading + "\n";
    } else if (isBullet(s)) {
      summary += s + "\n";
    } else {
      if (s.split(" ").length > 3) summary += "- " + s + "\n";
    }
  });

  return summary.trim();
}

// ===== Line-by-Line Summary Display =====
function showSummaryAnimated(text) {
  const summaryBox = document.getElementById("summaryBox");
  summaryBox.innerText = "";
  summaryBox.classList.add("expanded");

  const lines = text.split("\n").filter(line => line.trim() !== "");
  let lineIndex = 0;

  function typeLine() {
    if (lineIndex < lines.length) {
      const line = lines[lineIndex].trim();
      const lineElement = document.createElement("div");
      lineElement.textContent = line;
      summaryBox.appendChild(lineElement);

      // Smooth fade-in animation
      lineElement.style.opacity = 0;
      let opacity = 0;
      const fadeIn = setInterval(() => {
        opacity += 0.05;
        lineElement.style.opacity = opacity;
        if (opacity >= 1) clearInterval(fadeIn);
      }, 20);

      lineIndex++;
      setTimeout(typeLine, 100);
    }
  }

  typeLine();
  summaryBox.scrollIntoView({ behavior: "smooth" });
}

// ===== Speech =====
function readSummary() {
  if (!summaryText) { alert("Please summarize first!"); return; }
  stopReading();
  utterance = new SpeechSynthesisUtterance(
    "Hello, this is Walter Notes Summarizer reading your summarized notes. " + summaryText
  );
  utterance.lang = "en-US";
  speechSynthesis.speak(utterance);
}
function stopReading() {
  if (speechSynthesis.speaking) speechSynthesis.cancel();
}

// ===== File Upload =====
function processFile() {
  const fileInput = document.getElementById("fileInput");
  const pasteInput = document.getElementById("pasteInput");
  const summaryBox = document.getElementById("summaryBox");

  if (!fileInput.files.length) { alert("Please upload a PDF or Word document."); return; }

  // Clear previous data
  summaryText = "";
  summaryBox.innerText = "";
  summaryBox.classList.remove("expanded");
  pasteInput.value = "";

  const file = fileInput.files[0];
  const reader = new FileReader();

  if (file.name.endsWith(".pdf")) {
    reader.onload = e => {
      const typedarray = new Uint8Array(e.target.result);
      pdfjsLib.getDocument(typedarray).promise.then(pdf => {
        let textContent = "";
        let promises = [];
        for (let i=1; i<=pdf.numPages; i++){
          promises.push(pdf.getPage(i).then(page =>
            page.getTextContent().then(content=>{
              let pageText = content.items.map(item => item.str).join(" ");
              pageText = cleanText(pageText);
              textContent += pageText + " ";
            })
          ));
        }
        Promise.all(promises).then(()=> {
          summaryText = summarizeStructured(textContent);
          showSummaryAnimated(summaryText);
        });
      });
    };
    reader.readAsArrayBuffer(file);
  } else if (file.name.endsWith(".docx")) {
    reader.onload = e => {
      mammoth.extractRawText({ arrayBuffer: e.target.result })
        .then(result => {
          let cleanedText = cleanText(result.value);
          summaryText = summarizeStructured(cleanedText);
          showSummaryAnimated(summaryText);
        })
        .catch(err => { console.error(err); alert("Error reading Word document."); });
    };
    reader.readAsArrayBuffer(file);
  } else {
    alert("Unsupported file type. Please upload PDF or DOCX.");
  }
}

// ===== Pasted Notes =====
function processPastedNotes() {
  const pasteInput = document.getElementById("pasteInput");
  const fileInput = document.getElementById("fileInput");
  const summaryBox = document.getElementById("summaryBox");

  if (!pasteInput.value.trim()) { alert("Please paste some notes first."); return; }

  // Clear previous data
  summaryText = "";
  summaryBox.innerText = "";
  summaryBox.classList.remove("expanded");
  fileInput.value = "";

  let cleanedText = cleanText(pasteInput.value);
  summaryText = summarizeStructured(cleanedText);
  showSummaryAnimated(summaryText);
}

// ===== Download =====
function downloadSummary() {
  if (!summaryText) { alert("No summary available to download!"); return; }
  const blob = new Blob([summaryText], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Walter_Notes_Summary.txt";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
