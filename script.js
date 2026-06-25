/* 
  STEM Quest - Core State & Gamification Engine
  Designed and Developed by Vaishnavi J. Choudhari
*/

// --- DEFAULT STATE ---
const DEFAULT_STATE = {
  user: {
    name: "Vaishnavi J. Choudhari",
    class: "Class 9",
    xp: 0,
    coins: 0,
    level: 1,
    streak: 3,
    lastActive: new Date().toISOString().split('T')[0],
    badges: ["Science Explorer"]
  },
  role: "student", // Current active view: student, teacher, parent
  completedQuizzes: {}, // quizId: highscore
  customQuizzes: [], // User-created quizzes
  completedChallenges: [], // challenge IDs completed today
  contactMessages: [],
  // Pre-populated leaderboard representing rural schools & villages
  leaderboard: [
    { name: "Suresh Rathod", school: "Z.P. High School", village: "Ralegan Siddhi", xp: 1250, level: 5, rank: 1 },
    { name: "Priya Patil", school: "Gram Vikas Vidyalaya", village: "Hiware Bazar", xp: 1100, level: 5, rank: 2 },
    { name: "Amit Gawande", school: "Sharda Mandir", village: "Punsari", xp: 950, level: 4, rank: 3 },
    { name: "Vaishnavi J. Choudhari", school: "Z.P. School", village: "Jawhar", xp: 0, level: 1, rank: 4 }, // Updated dynamically
    { name: "Rohan Mhaskar", school: "Z.P. School", village: "Jawhar", xp: 450, level: 3, rank: 5 },
    { name: "Sneha Wadkar", school: "Kasturba Gandhi Balika Vidyalaya", village: "Mulshi", xp: 380, level: 2, rank: 6 },
    { name: "Aniket Shinde", school: "Chatrapati Shivaji High School", village: "Kamshet", xp: 300, level: 2, rank: 7 }
  ]
};

// --- CORE UTILITIES ---

// Load state from LocalStorage
function getState() {
  const data = localStorage.getItem("stem_quest_state");
  if (!data) {
    saveState(DEFAULT_STATE);
    return DEFAULT_STATE;
  }
  try {
    const state = JSON.parse(data);
    // Ensure nested objects exist in case of schema upgrades
    if (!state.user) state.user = DEFAULT_STATE.user;
    if (!state.leaderboard) state.leaderboard = DEFAULT_STATE.leaderboard;
    if (!state.customQuizzes) state.customQuizzes = [];
    if (!state.completedQuizzes) state.completedQuizzes = {};
    if (!state.completedChallenges) state.completedChallenges = [];
    return state;
  } catch (e) {
    console.error("Error parsing state, resetting...", e);
    saveState(DEFAULT_STATE);
    return DEFAULT_STATE;
  }
}

// Save state to LocalStorage
function saveState(state) {
  localStorage.setItem("stem_quest_state", JSON.stringify(state));
}

// Show a floating toast notification
function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast glass-card ${type}`;
  
  let icon = "💡";
  if (type === "success") icon = "🎉";
  if (type === "warning") icon = "⚠️";
  
  toast.innerHTML = `<div>${icon}</div><div>${message}</div>`;
  container.appendChild(toast);

  // Remove toast after 3.5s
  setTimeout(() => {
    toast.style.animation = "slideIn 0.3s ease reverse forwards";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Award XP and handle level ups
function addXP(amount) {
  const state = getState();
  const oldLevel = state.user.level;
  state.user.xp += amount;
  
  // Floating XP indicator in DOM if active
  createFloatingText(`+${amount} XP`, "#6C4CF1");

  // XP progression scale: Level N requires N * 200 XP
  // Level 1: 0 - 200, Level 2: 200 - 600, Level 3: 600 - 1200, Level 4: 1200 - 2000, Level 5: 2000+
  let level = 1;
  let xpNeeded = 200;
  let cumulativeXp = 0;
  
  while (state.user.xp >= cumulativeXp + xpNeeded) {
    cumulativeXp += xpNeeded;
    level++;
    xpNeeded = level * 200;
  }
  
  state.user.level = level;
  
  // Sync in leaderboard
  const userEntry = state.leaderboard.find(e => e.name === state.user.name);
  if (userEntry) {
    userEntry.xp = state.user.xp;
    userEntry.level = state.user.level;
  }

  // Recalculate ranks in leaderboard based on XP
  state.leaderboard.sort((a, b) => b.xp - a.xp);
  state.leaderboard.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  saveState(state);
  updateNavbarHUD();

  if (level > oldLevel) {
    triggerLevelUpModal(level);
  } else {
    showToast(`Earned +${amount} XP! Keep learning!`, "success");
  }
  
  // Notify listeners that state changed
  window.dispatchEvent(new CustomEvent("statechange", { detail: state }));
}

// Award Coins
function addCoins(amount) {
  const state = getState();
  state.user.coins += amount;
  createFloatingText(`+${amount} Coins 🪙`, "#FFD700");
  saveState(state);
  updateNavbarHUD();
  showToast(`Collected ${amount} STEM Coins! 🪙`, "success");
  window.dispatchEvent(new CustomEvent("statechange", { detail: state }));
}

// Unlock a Badge
function unlockBadge(badgeId) {
  const state = getState();
  if (!state.user.badges.includes(badgeId)) {
    state.user.badges.push(badgeId);
    saveState(state);
    showToast(`Achievement Unlocked: ${badgeId}! 🏆`, "success");
    createConfetti();
    window.dispatchEvent(new CustomEvent("statechange", { detail: state }));
  }
}

// Create a floating text effect at the center of screen
function createFloatingText(text, color) {
  const element = document.createElement("div");
  element.innerText = text;
  element.style.position = "fixed";
  element.style.left = "50%";
  element.style.top = "50%";
  element.style.transform = "translate(-50%, -50%)";
  element.style.fontSize = "2rem";
  element.style.fontWeight = "800";
  element.style.color = color;
  element.style.textShadow = "0 0 10px rgba(0,0,0,0.3)";
  element.style.zIndex = "99999";
  element.style.pointerEvents = "none";
  element.style.transition = "all 1s ease-out";
  
  document.body.appendChild(element);
  
  setTimeout(() => {
    element.style.transform = "translate(-50%, -150%) scale(1.2)";
    element.style.opacity = "0";
    setTimeout(() => element.remove(), 1000);
  }, 50);
}

// Trigger level up screen
function triggerLevelUpModal(newLevel) {
  let modal = document.getElementById("level-up-modal-overlay");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "level-up-modal-overlay";
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="level-up-modal glass-card">
        <h1 style="font-size: 2.5rem; color: var(--primary); margin-bottom: 10px;">LEVEL UP! 🚀</h1>
        <p style="color: var(--text-muted); margin-bottom: 24px;">You have reached a new milestone in your STEM journey.</p>
        <div class="level-badge-large" id="modal-level-val">${newLevel}</div>
        <h3 id="modal-level-title" style="margin-bottom: 30px;">STEM Explorer</h3>
        <button class="btn btn-primary" onclick="closeLevelUpModal()">Continue Quest</button>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    document.getElementById("modal-level-val").innerText = newLevel;
  }

  // Set title based on level
  const titles = {
    1: "STEM Beginner",
    2: "STEM Explorer",
    3: "STEM Innovator",
    4: "STEM Scientist",
    5: "STEM Hero"
  };
  document.getElementById("modal-level-title").innerText = titles[newLevel] || "STEM Champion";

  modal.classList.add("active");
  createConfetti();
}

function closeLevelUpModal() {
  const modal = document.getElementById("level-up-modal-overlay");
  if (modal) {
    modal.classList.remove("active");
  }
}

// Confetti particle effect
function createConfetti() {
  const colors = ["#6C4CF1", "#FFD700", "#10B981", "#EF4444", "#3B82F6"];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement("div");
    p.style.position = "fixed";
    p.style.width = `${Math.random() * 10 + 5}px`;
    p.style.height = `${Math.random() * 10 + 5}px`;
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = `${Math.random() * 100}vw`;
    p.style.top = "-20px";
    p.style.zIndex = "100000";
    p.style.borderRadius = "50%";
    p.style.pointerEvents = "none";
    p.style.transition = `transform ${Math.random() * 2 + 1.5}s ease-out, opacity ${Math.random() * 2 + 1.5}s ease-out`;
    
    document.body.appendChild(p);
    
    setTimeout(() => {
      p.style.transform = `translate(${Math.random() * 300 - 150}px, ${window.innerHeight + 50}px) rotate(${Math.random() * 360}deg)`;
      p.style.opacity = "0";
      setTimeout(() => p.remove(), 3500);
    }, 50);
  }
}

// --- HUD & VIEW RENDERING ---

// Render and Update Navbar
function updateNavbarHUD() {
  const state = getState();
  
  // Find or create HUD containers
  const xpBadge = document.getElementById("nav-xp");
  const coinBadge = document.getElementById("nav-coins");
  const streakBadge = document.getElementById("nav-streak");
  const levelBadge = document.getElementById("nav-level");
  
  if (xpBadge) xpBadge.innerText = `${state.user.xp} XP`;
  if (coinBadge) coinBadge.innerText = `${state.user.coins}`;
  if (streakBadge) streakBadge.innerText = `${state.user.streak} Days`;
  if (levelBadge) levelBadge.innerText = `Lvl ${state.user.level}`;
}

// Setup common page layout (Navbar, Footer, Modals) dynamically if needed
function setupCommonLayout() {
  const state = getState();
  
  // 1. Dark/Light Theme setup
  const theme = localStorage.getItem("theme") || "light";
  document.documentElement.setAttribute("data-theme", theme);

  // 2. Setup theme toggle listener if button exists
  const toggleBtn = document.getElementById("theme-toggle-btn");
  if (toggleBtn) {
    toggleBtn.innerHTML = theme === "dark" ? "☀️" : "🌙";
    toggleBtn.addEventListener("click", () => {
      const currentTheme = document.documentElement.getAttribute("data-theme");
      const newTheme = currentTheme === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", newTheme);
      localStorage.setItem("theme", newTheme);
      toggleBtn.innerHTML = newTheme === "dark" ? "☀️" : "🌙";
      showToast(`Theme switched to ${newTheme} mode!`, "info");
    });
  }

  // 3. Update HUD immediately
  updateNavbarHUD();

  // 4. Handle responsive mobile menu toggle
  const menuToggle = document.getElementById("menu-toggle-btn");
  const navLinks = document.getElementById("nav-links-container");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      if (navLinks.style.display === "flex") {
        navLinks.style.display = "none";
      } else {
        navLinks.style.display = "flex";
        navLinks.style.flexDirection = "column";
        navLinks.style.position = "absolute";
        navLinks.style.top = "72px";
        navLinks.style.left = "0";
        navLinks.style.width = "100%";
        navLinks.style.background = "var(--card-bg)";
        navLinks.style.padding = "20px";
        navLinks.style.borderBottom = "1px solid var(--border-color)";
      }
    });
  }
}

// Initialize on DOM load
document.addEventListener("DOMContentLoaded", () => {
  setupCommonLayout();
});
