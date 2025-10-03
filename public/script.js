const apiKey = "YOUR_API_KEY_HERE";
const endpoint = "https://api.uptimerobot.com/v2/getMonitors";

const footerTimer = document.getElementById('footer-timer');
const lastUpdate = document.getElementById('footer-last-update');
const monitorList = document.getElementById('monitor-list');

let lastRefreshTime = null;

// --- Global Status ---
const globalStatus = document.createElement("div");
globalStatus.id = "global-status";
Object.assign(globalStatus.style, {
    fontWeight: "700",
    fontSize: "1.4rem",
    textAlign: "center",
    marginBottom: "25px",
    padding: "10px 20px",
    borderRadius: "12px",
    letterSpacing: "1px",
    textTransform: "uppercase",
    transition: "all 0.3s ease"
});
globalStatus.textContent = "Loading status...";
monitorList.parentNode.insertBefore(globalStatus, monitorList);

// --- Create HP Bar ---
function createHPBar(monitorId) {
    const hpBar = document.createElement("div");
    hpBar.className = "hp-bar-big";
    hpBar.id = "hp-" + monitorId;
    const beats = [];
    for (let i = 0; i < 50; i++) {
        const beat = document.createElement("div");
        beat.className = "beat online"; // start green
        hpBar.appendChild(beat);
        beats.push(beat);
    }
    return { hpBar, beats };
}

// --- Update Triangle Pattern with persistent down streak ---
function updateTriangleBeats(beats, logs, currentStatus) {
    const totalBeats = beats.length;
    const now = Math.floor(Date.now() / 1000);
    let downStreak = 0;

    for (let i = 0; i < totalBeats; i++) {
        const windowStart = now - (totalBeats - i) * 120;
        const windowEnd = windowStart + 120;
        const isDown = logs.some(log => log.datetime >= windowStart && log.datetime < windowEnd && log.type === 1);

        if (isDown) {
            downStreak++;
        } else if (currentStatus !== 2) {
            downStreak++;
        } else {
            downStreak = 0;
        }

        // Apply triangle pattern: last N beats red
        for (let j = 0; j < totalBeats; j++) {
            if (j >= totalBeats - downStreak) {
                beats[j].classList.remove("online");
                beats[j].classList.add("offline"); // red
            } else {
                beats[j].classList.remove("offline");
                beats[j].classList.add("online"); // green
            }
        }
    }
}

// --- Update Beats, Badge, Card ---
function updateBeatsAndBadge(beats, badge, wrapper, logs, status) {
    updateTriangleBeats(beats, logs, status);

    const onlineCount = beats.filter(beat => beat.classList.contains("online")).length;
    const percentage = onlineCount * 2; // 2% per green bar
    badge.textContent = `${percentage}%`;

    wrapper.classList.remove("up", "down");
    wrapper.classList.add(status === 2 ? "up" : "down");
}

// --- Create Monitor Card ---
function createMonitorItem(m) {
    const wrapper = document.createElement("div");
    wrapper.className = "item";

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.id = "badge-" + m.id;
    badge.textContent = "0%";

    const link = document.createElement("a");
    link.href = m.url || "#";
    link.className = "service-name";
    link.textContent = m.friendly_name;
    link.target = "_blank";

    const statusWrapper = document.createElement("span");
    statusWrapper.className = "type";
    const statusDot = document.createElement("span");
    Object.assign(statusDot.style, {
        display: "inline-block",
        width: "10px",
        height: "10px",
        borderRadius: "50%",
        marginRight: "5px",
        backgroundColor: m.status === 2 ? "green" : "red"
    });

    const statusText = document.createElement("span");
    statusText.textContent = m.status === 2 ? "Operational" : "Down";

    statusWrapper.appendChild(statusDot);
    statusWrapper.appendChild(statusText);

    const { hpBar, beats } = createHPBar(m.id);
    wrapper.appendChild(badge);
    wrapper.appendChild(link);
    wrapper.appendChild(statusWrapper);
    wrapper.appendChild(hpBar);
    monitorList.appendChild(wrapper);

    return { beats, badge, wrapper, status: m.status };
}

// --- Global Status ---
function updateGlobalStatus(monitors) {
    const statuses = monitors.map(m => m.status);
    if (statuses.every(s => s === 2)) {
        globalStatus.textContent = "All systems Operational";
        globalStatus.style.color = "#0dcaf0";
    } else if (statuses.every(s => s !== 2)) {
        globalStatus.textContent = "All systems Down";
        globalStatus.style.color = "#ff3333";
    } else {
        globalStatus.textContent = "Some systems down";
        globalStatus.style.color = "#ff9900";
    }
}

// --- Update Last Updated with Smooth Fade + Live Time Ago ---
function updateLastUpdated() {
    const now = new Date();
    lastRefreshTime = now;

    lastUpdate.style.opacity = 0;
    setTimeout(() => {
        const timestamp = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
        lastUpdate.textContent = `Last Updated: ${timestamp} (just now)`;
        lastUpdate.style.opacity = 1;
    }, 100);
}

// --- Update time ago label every second ---
function updateTimeSinceLastRefresh() {
    if (!lastRefreshTime) return;

    const now = new Date();
    const diffSec = Math.floor((now - lastRefreshTime) / 1000);

    let timeAgo = "";
    if (diffSec < 5) {
        timeAgo = "just now";
    } else if (diffSec < 60) {
        timeAgo = `${diffSec} seconds ago`;
    } else if (diffSec < 3600) {
        const mins = Math.floor(diffSec / 60);
        timeAgo = `${mins} minute${mins !== 1 ? "s" : ""} ago`;
    } else {
        const hours = Math.floor(diffSec / 3600);
        timeAgo = `${hours} hour${hours !== 1 ? "s" : ""} ago`;
    }

    const date = lastRefreshTime;
    const timestamp = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}:${String(date.getSeconds()).padStart(2,'0')}`;
    lastUpdate.textContent = `Last Updated: ${timestamp} (${timeAgo})`;
}

// --- Load Monitors ---
async function loadStatus() {
    try {
        const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ api_key: apiKey, format: "json", logs: "1" })
        });
        const data = await res.json();
        const monitors = data.monitors.filter(m => m.type === 1);
        monitorList.innerHTML = "";
        monitors.forEach(m => {
            const { beats, badge, wrapper } = createMonitorItem(m);
            updateBeatsAndBadge(beats, badge, wrapper, m.logs || [], m.status);
        });
        updateGlobalStatus(monitors);
        updateLastUpdated();
    } catch (err) {
        console.error("Failed to fetch status:", err);
        globalStatus.textContent = "Failed to fetch status";
        globalStatus.style.color = "#ff3333";
    }
}

// --- Global Countdown Synced to Real Time + Auto Refresh Page ---
function startGlobalCountdown() {
    setInterval(() => {
        const now = new Date();
        const seconds = now.getSeconds();
        const countdown = 30 - (seconds % 30);

        footerTimer.style.opacity = 0;
        setTimeout(() => {
            footerTimer.textContent = `Refreshing in ${countdown}s`;
            footerTimer.style.opacity = 1;
        }, 100);

        if (countdown === 0) {
            location.reload(); // Refresh the entire page every 30s
        }
    }, 1000);
}

// --- Initial Load ---
loadStatus();
startGlobalCountdown();
setInterval(updateTimeSinceLastRefresh, 1000); // Update "x seconds ago"
