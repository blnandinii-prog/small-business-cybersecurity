
// ====================================
// CYBERSHIELD - MAIN JAVASCRIPT
// ====================================

const STORAGE_KEY = "cybershield_assessments";

// ------------------------------------
// SHARED API HELPER
// ------------------------------------

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(endpoint, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        throw new Error("The server did not return JSON. Please check the backend.");
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || `Server error (${response.status})`);
    }

    return data;
}

// ------------------------------------
// LOCAL ASSESSMENT STORAGE
// ------------------------------------

function getAssessments() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const assessments = saved ? JSON.parse(saved) : [];
        return Array.isArray(assessments) ? assessments : [];
    } catch (error) {
        console.error("Could not read assessment history:", error);
        return [];
    }
}

function saveAssessment(assessment) {
    const assessments = getAssessments();

    assessments.unshift({
        ...assessment,
        completedAt: assessment.completedAt || new Date().toISOString()
    });

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(assessments.slice(0, 50))
        );
    } catch (error) {
        console.error("Could not save assessment:", error);
        throw new Error("Your browser could not save the assessment history.");
    }
}

// ------------------------------------
// URL SCANNER
// ------------------------------------

const scanForm = document.getElementById("scanForm");
const urlInput = document.getElementById("urlInput");
const scanResult = document.getElementById("scanResult");

if (scanForm && urlInput && scanResult) {
    scanForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const url = urlInput.value.trim();
        const button = scanForm.querySelector('button[type="submit"]');

        try {
            const parsedURL = new URL(url);

            if (!["http:", "https:"].includes(parsedURL.protocol)) {
                throw new Error("Please enter a valid HTTP or HTTPS website address.");
            }
        } catch {
            scanResult.className = "result-box warning";
            scanResult.textContent = "Please enter a valid website address.";
            return;
        }

        button.disabled = true;
        button.textContent = "Analysing website...";
        scanResult.className = "result-box";
        scanResult.textContent = "Checking available threat intelligence...";

        try {
            const data = await apiRequest("/api/analyse", {
                method: "POST",
                body: JSON.stringify({ url })
            });

            scanResult.replaceChildren();

            const heading = document.createElement("strong");
            const message = document.createElement("p");

            if (data.threat === true) {
                scanResult.className = "result-box danger";
                heading.textContent = "⚠ Potential threat detected";
            } else if (data.queryStatus === "no_results") {
                scanResult.className = "result-box success";
                heading.textContent = "✓ No known threat found";
            } else {
                scanResult.className = "result-box warning";
                heading.textContent = "Scan inconclusive";
            }

            message.textContent =
                data.message || "No additional information is available.";

            scanResult.append(heading, message);

            if (data.threat === true || data.queryStatus === "no_results") {
                const note = document.createElement("p");

                note.textContent = data.threat
                    ? "Avoid visiting this potentially dangerous website."
                    : "A clean result does not guarantee that a website is safe.";

                scanResult.appendChild(note);
            }
        } catch (error) {
            scanResult.className = "result-box warning";
            scanResult.textContent =
                "Unable to complete scan: " + error.message;

            console.error("URL Scanner Error:", error);
        } finally {
            button.disabled = false;
            button.textContent = "Analyse Website →";
        }
    });
}

// ------------------------------------
// SECURITY CHECKUP
// ------------------------------------

const startCheckup = document.getElementById("startCheckup");
const checkupArea = document.getElementById("checkupArea");
const calculateScore = document.getElementById("calculateScore");
const scoreResult = document.getElementById("scoreResult");

if (startCheckup && checkupArea) {
    startCheckup.addEventListener("click", function () {
        checkupArea.hidden = false;

        checkupArea.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });
}

function displayAssessment(assessment) {
    if (!scoreResult) return;

    scoreResult.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent =
        `Your security practice score: ${assessment.score}/100`;

    const message = document.createElement("p");
    message.textContent =
        assessment.message || `Your security status is ${assessment.status}.`;

    const count = document.createElement("p");
    count.textContent =
        `${assessment.checkedCount} out of ${assessment.totalQuestions} practices selected.`;

    const note = document.createElement("small");
    note.textContent =
        "This is an educational self-assessment, not a professional security audit.";

    scoreResult.append(heading, message, count, note);

    const recommendationHeading = document.createElement("h4");
    recommendationHeading.textContent = "Your recommended actions";
    scoreResult.appendChild(recommendationHeading);

    const recommendations = Array.isArray(assessment.recommendations)
        ? assessment.recommendations
        : [];

    if (recommendations.length === 0) {
        const completeMessage = document.createElement("p");
        completeMessage.textContent =
            "Excellent! You selected all six security practices.";
        scoreResult.appendChild(completeMessage);
    } else {
        const list = document.createElement("ul");

        recommendations.forEach(recommendation => {
            const item = document.createElement("li");
            item.textContent = recommendation;
            list.appendChild(item);
        });

        scoreResult.appendChild(list);
    }
}

if (calculateScore && scoreResult) {
    calculateScore.addEventListener("click", async function () {
        const answers = Array.from(
            document.querySelectorAll(".security-answer")
        ).map(answer => answer.checked);

        if (answers.length !== 6) {
            scoreResult.textContent =
                "The checkup should contain six questions. Please check the page setup.";
            return;
        }

        calculateScore.disabled = true;
        calculateScore.textContent = "Calculating score...";
        scoreResult.textContent = "Submitting your answers...";

        try {
            const data = await apiRequest("/api/security-checkup", {
                method: "POST",
                body: JSON.stringify({ answers })
            });

            // Accept either { assessment: {...} } or a direct response.
            const returnedAssessment = data.assessment || data;

            if (typeof returnedAssessment.score !== "number") {
                throw new Error("The server did not return a valid assessment score.");
            }

            const assessment = {
                ...returnedAssessment,
                checkedCount: answers.filter(Boolean).length,
                totalQuestions: answers.length,
                message:
                    returnedAssessment.message ||
                    `Your security status is ${returnedAssessment.status || "being assessed"}.`,
                answers,
                completedAt:
                    returnedAssessment.completedAt || new Date().toISOString()
            };

            saveAssessment(assessment);
            displayAssessment(assessment);
            loadDashboard();
            loadAssessmentHistory();

        } catch (error) {
            scoreResult.textContent =
                "Unable to complete your assessment: " + error.message;

            console.error("Security Checkup Error:", error);
        } finally {
            calculateScore.disabled = false;
            calculateScore.textContent = "Calculate my score →";
        }
    });
}

// ------------------------------------
// DASHBOARD
// ------------------------------------

function loadDashboard() {
    const assessments = getAssessments();
    const assessment = assessments[0];

    if (!assessment) return;

    const scoreDisplay = document.getElementById("dashboardScore");
    const statusDisplay = document.getElementById("dashboardStatus");
    const recommendationsDisplay =
        document.getElementById("dashboardRecommendations");

    if (scoreDisplay) {
        scoreDisplay.textContent = `${assessment.score} / 100`;
    }

    if (statusDisplay) {
        statusDisplay.textContent =
            assessment.status || "Assessment completed";
    }

    if (recommendationsDisplay) {
        recommendationsDisplay.replaceChildren();

        const recommendations = Array.isArray(assessment.recommendations)
            ? assessment.recommendations
            : [];

        if (recommendations.length === 0) {
            const item = document.createElement("li");
            item.textContent = "Excellent! All six practices are selected.";
            recommendationsDisplay.appendChild(item);
        } else {
            recommendations.forEach(recommendation => {
                const item = document.createElement("li");
                item.textContent = recommendation;
                recommendationsDisplay.appendChild(item);
            });
        }
    }
}

// ------------------------------------
// ASSESSMENT HISTORY
// ------------------------------------

function loadAssessmentHistory() {
    const assessments = getAssessments();

    const total = document.getElementById("historyTotal");
    const latest = document.getElementById("historyLatest");
    const previous = document.getElementById("historyPrevious");
    const list = document.getElementById("historyList");
    const chart = document.getElementById("historyChart");

    if (!list || !chart) return;

    if (total) {
        total.textContent = String(assessments.length);
    }

    if (latest) {
        latest.textContent = assessments.length
            ? `${assessments[0].score}/100`
            : "—";
    }

    if (previous) {
        previous.textContent = assessments.length > 1
            ? `${assessments[1].score}/100`
            : "—";
    }

    list.replaceChildren();
    chart.replaceChildren();

    if (assessments.length === 0) {
        list.textContent =
            "No assessments yet. Complete a Security Checkup to begin your history.";

        chart.textContent = "Your score trend will appear here.";
        return;
    }

    assessments.forEach(assessment => {
        const row = document.createElement("div");
        row.className = "history-entry";

        const details = document.createElement("div");
        const heading = document.createElement("strong");

        heading.textContent =
            `Security assessment — ${assessment.score}/100`;

        const date = document.createElement("small");
        const parsedDate = new Date(assessment.completedAt);

        date.textContent = Number.isNaN(parsedDate.getTime())
            ? "Date unavailable"
            : parsedDate.toLocaleString();

        details.append(heading, date);

        const status = document.createElement("span");
        status.className = "status-pill";
        status.textContent = assessment.status || "Completed";

        row.append(details, status);
        list.appendChild(row);
    });

    assessments.slice(0, 10).reverse().forEach(assessment => {
        const wrap = document.createElement("div");
        wrap.className = "history-bar-wrap";

        const bar = document.createElement("div");
        bar.className = "history-bar";

        bar.style.height =
            Math.max(4, Math.min(100, Number(assessment.score) || 0)) + "px";

        bar.title = `Score: ${assessment.score}`;

        const label = document.createElement("span");
        label.textContent = String(assessment.score);

        wrap.append(bar, label);
        chart.appendChild(wrap);
    });
}

// ------------------------------------
// NAVIGATION HIGHLIGHT
// ------------------------------------

const navLinks = document.querySelectorAll(".main-nav a");

navLinks.forEach(link => {
    link.addEventListener("click", function () {
        navLinks.forEach(item => item.classList.remove("active"));
        link.classList.add("active");
    });
});

// ------------------------------------
// INITIAL PAGE LOAD
// ------------------------------------

loadDashboard();
loadAssessmentHistory();

// ====================================
// END OF CYBERSHIELD MAIN JAVASCRIPT
// ====================================
