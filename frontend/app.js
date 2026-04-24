/**
 * NutriSync — Frontend Application (Fully Offline / No Backend)
 * All analysis is done locally with a hardcoded nutritional knowledge base.
 * Meal history is persisted in localStorage.
 */

(() => {
  "use strict";

  // ── Config ──────────────────────────────────────────────────────────
  const CIRCUMFERENCE = 2 * Math.PI * 70; // matches SVG circle r=70
  const STORAGE_KEY = "nutrisync_meals";

  // ── DOM Refs ────────────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    form:          $("#meal-form"),
    mealDesc:      $("#meal-description"),
    moodInput:     $("#user-mood"),
    timeInput:     $("#time-of-day"),
    submitBtn:     $("#submit-btn"),
    // Hero
    scoreRingFill: $("#score-ring-fill"),
    scoreRingVal:  $("#score-ring-value"),
    mealsCount:    $("#hero-meals-count"),
    insightText:   $("#hero-insight-text"),
    // Result
    resultCard:    $("#result-card"),
    resultBadge:   $("#result-score-badge"),
    resultInsight: $("#result-insight"),
    resultHabit:   $("#result-habit"),
    resultMeal:    $("#result-meal-desc"),
    resultTime:    $("#result-timestamp"),
    // History
    historyList:   $("#history-list"),
    historyEmpty:  $("#history-empty"),
    // Nav
    navDashboard:  $("#nav-dashboard"),
    navHistory:    $("#nav-history"),
    // Toast
    toastContainer:$("#toast-container"),
  };

  // ── State ───────────────────────────────────────────────────────────
  let selectedMood = null;
  let selectedTime = null;
  let isSubmitting = false;

  // ── Persistence Helpers ────────────────────────────────────────────
  function loadMeals() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function saveMeals(meals) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meals));
  }

  // ══════════════════════════════════════════════════════════════════════
  // HARDCODED NUTRITIONAL ANALYSIS ENGINE
  // ══════════════════════════════════════════════════════════════════════

  // ── Food Score Database (keyword → score contribution) ─────────────
  const FOOD_SCORES = {
    // ── Excellent (score boost: +18..+25) ──
    "salad":          22, "grilled chicken": 24, "quinoa":       23,
    "salmon":         25, "avocado":         21, "spinach":      23,
    "broccoli":       22, "kale":            24, "oatmeal":      20,
    "oats":           20, "berries":         21, "blueberries":  22,
    "almonds":        19, "walnuts":         19, "greek yogurt": 20,
    "yogurt":         17, "eggs":            19, "boiled egg":   20,
    "brown rice":     18, "sweet potato":    19, "lentils":      21,
    "chickpeas":      20, "tofu":            18, "edamame":      19,
    "fish":           21, "tuna":            20, "sardines":     21,
    "olive oil":      17, "hummus":          18, "chia seeds":   20,
    "flaxseed":       19, "vegetables":      20, "veggies":      20,
    "grilled":        12, "steamed":         14, "baked":        12,
    "smoothie":       16, "green tea":       15, "fruit":        17,
    "apple":          16, "banana":          15, "mango":        14,
    "orange":         15, "pear":            15, "grapes":       13,
    "watermelon":     12, "pomegranate":     18, "papaya":       15,
    "cucumber":       14, "tomato":          14, "carrot":       15,
    "mushroom":       16, "beans":           18, "dal":          19,
    "paneer":         16, "cottage cheese":  17, "whole wheat":  16,
    "multigrain":     17, "roti":            14, "chapati":      14,
    "idli":           16, "dosa":            13, "upma":         14,
    "poha":           15, "sprouts":         20, "soup":         15,
    "stew":           16, "roasted":         13, "lean meat":    18,
    "turkey":         19, "protein shake":   16,

    // ── Moderate (score boost: +5..+12) ──
    "rice":            10, "bread":           8, "pasta":         9,
    "noodles":          8, "sandwich":       10, "wrap":         11,
    "cereal":           9, "milk":           11, "cheese":       10,
    "chicken":         14, "meat":           12, "peanut butter":12,
    "honey":            9, "granola":        11, "juice":         8,
    "corn":            10, "potato":          9, "paratha":       8,
    "biryani":          9, "pulao":          10, "curd":         12,
    "buttermilk":      13, "lassi":          10, "coconut water":13,
    "dates":           12,

    // ── Poor / Junk (score penalty: −8..−20) ──
    "pizza":           -12, "burger":        -14, "fries":       -16,
    "french fries":    -16, "fried":         -14, "deep fried":  -18,
    "chips":           -13, "soda":          -18, "coke":        -18,
    "cola":            -18, "pepsi":         -18, "candy":       -15,
    "chocolate":        -8, "cake":          -14, "pastry":      -13,
    "donut":           -15, "doughnut":      -15, "ice cream":   -12,
    "cookie":          -12, "cookies":       -12, "brownie":     -13,
    "hot dog":         -16, "nachos":        -13, "fried chicken":-15,
    "nuggets":         -14, "instant noodles":-16, "maggi":       -14,
    "ramen":            -8, "beer":          -16, "wine":         -8,
    "alcohol":         -18, "whiskey":       -18, "vodka":       -18,
    "cocktail":        -14, "energy drink":  -15, "red bull":    -15,
    "junk":            -18, "fast food":     -18, "processed":   -14,
    "sugary":          -14, "sugar":         -10, "cream":        -6,
    "bacon":           -12, "sausage":       -13, "mayo":         -8,
    "mayonnaise":       -8, "ketchup":        -4, "white bread":  -6,
    "samosa":          -12, "pakora":        -13, "vada pav":    -12,
    "bhaji":           -10, "mithai":        -14, "gulab jamun":  -15,
    "jalebi":          -16, "halwa":         -12,
  };

  // ── Mood-based modifiers ───────────────────────────────────────────
  const MOOD_MODIFIERS = {
    "Energetic":  { scoreMod: +5, label: "energetic" },
    "Happy":      { scoreMod: +3, label: "happy" },
    "Neutral":    { scoreMod:  0, label: "neutral" },
    "Tired":      { scoreMod: -3, label: "tired" },
    "Stressed":   { scoreMod: -5, label: "stressed" },
    "Anxious":    { scoreMod: -4, label: "anxious" },
  };

  // ── Time-of-day modifiers ──────────────────────────────────────────
  const TIME_MODIFIERS = {
    "Morning":    { scoreMod: +3, label: "morning" },
    "Afternoon":  { scoreMod:  0, label: "afternoon" },
    "Evening":    { scoreMod: -2, label: "evening" },
    "Late Night": { scoreMod: -6, label: "late night" },
  };

  // ── Contextual Insight Templates ───────────────────────────────────
  const INSIGHTS = {
    high: {
      Energetic: "Great choice! This nutrient-dense meal perfectly complements your high energy levels and will sustain you throughout the day.",
      Happy:     "Your positive mood paired with this healthy meal creates an excellent foundation. Keep this momentum going!",
      Neutral:   "This well-balanced meal will help elevate your mood and provide steady energy. Excellent food decision!",
      Tired:     "Smart pick! This nutritious meal will help replenish your energy stores. You should start feeling more alert soon.",
      Stressed:  "Choosing healthy food under stress shows great discipline. This meal contains nutrients that help regulate cortisol levels.",
      Anxious:   "This wholesome meal is rich in nutrients that support calm and mental clarity. Great choice for managing anxiety.",
    },
    mid: {
      Energetic: "Decent meal, but you could optimize further! Adding more leafy greens or lean protein would take this to the next level.",
      Happy:     "Not bad! Consider swapping one component for a whole-food alternative to boost nutritional value without sacrificing taste.",
      Neutral:   "This meal is average nutritionally. Try incorporating more colorful vegetables and whole grains for a better balance.",
      Tired:     "This meal provides moderate nutrition but may not give you the energy boost you need. Consider adding protein-rich foods.",
      Stressed:  "When stressed, your body needs more magnesium and B-vitamins. Try adding dark leafy greens or nuts to your next meal.",
      Anxious:   "Consider adding omega-3 rich foods like salmon or walnuts, which have been shown to help reduce anxiety symptoms.",
    },
    low: {
      Energetic: "This meal might drain your energy quickly due to high sugar or processed content. Swap for whole foods to maintain your buzz!",
      Happy:     "While comfort food feels good momentarily, this meal may cause an energy crash. Balance it with something nutritious soon.",
      Neutral:   "This meal is heavy on processed ingredients. Your body deserves better fuel — try a whole-food-based alternative next time.",
      Tired:     "This low-nutrition meal will likely make you feel even more tired. Prioritize protein, complex carbs, and hydration instead.",
      Stressed:  "Stress-eating junk food creates a vicious cycle. High-sugar foods spike cortisol further. Let's reset with a balanced next meal.",
      Anxious:   "Processed and sugary foods can worsen anxiety by causing blood sugar fluctuations. Try calming foods like oats, bananas, or chamomile tea.",
    },
  };

  // ── Micro-Habit Suggestion Pool ────────────────────────────────────
  const HABITS = {
    high: {
      Morning:    "Keep up the great start! Try adding a handful of mixed nuts as a mid-morning snack to maintain stable blood sugar.",
      Afternoon:  "Excellent lunch choice! Drink a glass of water now — most people are mildly dehydrated by afternoon without realizing it.",
      Evening:    "Great dinner! To optimize digestion, try taking a 10-minute walk after eating. It aids nutrient absorption significantly.",
      "Late Night": "Healthy late-night eating is rare — well done! Try finishing meals 2 hours before bed for optimal sleep quality.",
    },
    mid: {
      Morning:    "For your next breakfast, try overnight oats with chia seeds and berries — it's prep-free and packed with nutrients.",
      Afternoon:  "Replace one processed snack this afternoon with a piece of fruit or a handful of almonds. Small swaps make big differences!",
      Evening:    "Try the 'half plate rule': fill half your dinner plate with colorful vegetables before adding anything else.",
      "Late Night": "If you're eating late, keep portions small and protein-focused. A small bowl of Greek yogurt with nuts works wonders.",
    },
    low: {
      Morning:    "Tomorrow morning, try starting with a glass of warm lemon water before breakfast. It kickstarts digestion and hydration.",
      Afternoon:  "For your next meal, try the 3-color rule: include at least 3 different colored vegetables. It ensures diverse nutrients.",
      Evening:    "Before your next dinner, drink a full glass of water. It reduces overeating and helps your body distinguish hunger from thirst.",
      "Late Night": "Late-night cravings often signal dehydration or boredom. Try drinking herbal tea first — if you're still hungry after 15 min, eat something light.",
    },
  };

  /**
   * Core analysis function — replaces the Gemini API call entirely.
   * Uses keyword matching, mood context, and time-of-day to produce
   * a health score (0–100), contextual insight, and micro-habit.
   */
  function analyzeMealLocally(mealDescription, userMood, timeOfDay) {
    const desc = mealDescription.toLowerCase();

    // ── Step 1: Calculate base score from food keywords ──
    let rawScore = 50; // neutral baseline
    let matchCount = 0;

    // Sort keys by length descending so multi-word matches come first
    const sortedKeys = Object.keys(FOOD_SCORES).sort((a, b) => b.length - a.length);
    const matchedKeys = new Set();

    for (const keyword of sortedKeys) {
      // Skip if a longer keyword already matched this region
      if ([...matchedKeys].some(mk => mk.includes(keyword) || keyword.includes(mk) && matchedKeys.has(mk))) {
        // Only skip if a LONGER match already captured this
        const dominated = [...matchedKeys].some(mk => mk.length > keyword.length && mk.includes(keyword));
        if (dominated) continue;
      }

      if (desc.includes(keyword)) {
        rawScore += FOOD_SCORES[keyword];
        matchedKeys.add(keyword);
        matchCount++;
      }
    }

    // ── Step 2: Apply mood modifier ──
    const mood = MOOD_MODIFIERS[userMood] || { scoreMod: 0, label: "neutral" };
    rawScore += mood.scoreMod;

    // ── Step 3: Apply time-of-day modifier ──
    const time = TIME_MODIFIERS[timeOfDay] || { scoreMod: 0, label: "afternoon" };
    rawScore += time.scoreMod;

    // ── Step 4: Add slight randomness for realism (±3) ──
    rawScore += Math.floor(Math.random() * 7) - 3;

    // ── Step 5: Clamp to 0–100 ──
    const healthScore = Math.max(0, Math.min(100, Math.round(rawScore)));

    // ── Step 6: Pick tier for insights & habits ──
    let tier;
    if (healthScore >= 70)      tier = "high";
    else if (healthScore >= 40) tier = "mid";
    else                        tier = "low";

    // ── Step 7: Generate contextual insight ──
    const contextualInsight = INSIGHTS[tier][userMood]
      || INSIGHTS[tier]["Neutral"];

    // ── Step 8: Generate micro-habit suggestion ──
    const microHabit = HABITS[tier][timeOfDay]
      || HABITS[tier]["Afternoon"];

    return {
      health_score: healthScore,
      contextual_insight: contextualInsight,
      micro_habit_suggestion: microHabit,
      meal_description: mealDescription,
      user_mood: userMood,
      time_of_day: timeOfDay,
      timestamp: new Date().toISOString(),
    };
  }

  // ══════════════════════════════════════════════════════════════════════
  // DAILY SUMMARY (computed from localStorage)
  // ══════════════════════════════════════════════════════════════════════

  function getDailySummary() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const allMeals = loadMeals();
    const todayMeals = allMeals.filter(m => m.timestamp.startsWith(todayStr));

    if (todayMeals.length === 0) {
      return {
        date: todayStr,
        total_meals_logged: 0,
        average_health_score: 0,
        meals: [],
        overall_insight: "No meals logged today. Start tracking to receive insights!",
      };
    }

    const avgScore = todayMeals.reduce((sum, m) => sum + m.health_score, 0) / todayMeals.length;

    let overall;
    if (avgScore >= 80)      overall = "Excellent day! Your meal choices are fuelling peak performance. 🎯";
    else if (avgScore >= 60) overall = "Good progress! A few small tweaks could push you into the green zone. 💪";
    else if (avgScore >= 40) overall = "Room for improvement. Try adding more whole foods to your next meal. 🥗";
    else                     overall = "Today's been rough nutrition-wise. Let's reset with a balanced next meal. 🔄";

    return {
      date: todayStr,
      total_meals_logged: todayMeals.length,
      average_health_score: Math.round(avgScore * 10) / 10,
      meals: todayMeals,
      overall_insight: overall,
    };
  }

  // ══════════════════════════════════════════════════════════════════════
  // UI LOGIC (unchanged from original, minus API calls)
  // ══════════════════════════════════════════════════════════════════════

  // ── Navigation ──────────────────────────────────────────────────────
  function switchView(viewName) {
    $$(".view").forEach((v) => v.classList.remove("active"));
    $$(".nav-btn").forEach((b) => b.classList.remove("active"));
    $(`#view-${viewName}`)?.classList.add("active");
    $(`#nav-${viewName}`)?.classList.add("active");

    if (viewName === "history") refreshSummary();
  }

  els.navDashboard.addEventListener("click", () => switchView("dashboard"));
  els.navHistory.addEventListener("click", () => switchView("history"));

  // ── Mood & Time Selectors ──────────────────────────────────────────
  $$(".mood-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".mood-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedMood = btn.dataset.mood;
      els.moodInput.value = selectedMood;
    });
  });

  $$(".time-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".time-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedTime = btn.dataset.time;
      els.timeInput.value = selectedTime;
    });
  });

  // Auto-select time of day based on current hour
  (function autoSelectTime() {
    const h = new Date().getHours();
    let timeLabel;
    if (h >= 5 && h < 12)       timeLabel = "Morning";
    else if (h >= 12 && h < 17) timeLabel = "Afternoon";
    else if (h >= 17 && h < 21) timeLabel = "Evening";
    else                        timeLabel = "Late Night";

    const btn = $(`.time-btn[data-time="${timeLabel}"]`);
    if (btn) btn.click();
  })();

  // ── Toast Notifications ────────────────────────────────────────────
  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("leaving");
      toast.addEventListener("animationend", () => toast.remove());
    }, 4000);
  }

  // ── Score Ring Update ──────────────────────────────────────────────
  function updateScoreRing(score) {
    const offset = CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE;
    els.scoreRingFill.style.strokeDasharray = CIRCUMFERENCE;
    els.scoreRingFill.style.strokeDashoffset = offset;
    els.scoreRingVal.textContent = Math.round(score);

    // Color based on score
    if (score >= 70)      els.scoreRingFill.style.stroke = "#00F5A0";
    else if (score >= 40) els.scoreRingFill.style.stroke = "#FBBF24";
    else                  els.scoreRingFill.style.stroke = "#F43F5E";
  }

  // ── Score class helper ─────────────────────────────────────────────
  function scoreClass(score) {
    if (score >= 70) return "score-high";
    if (score >= 40) return "score-mid";
    return "score-low";
  }

  // ── Display Latest Result ──────────────────────────────────────────
  function showResult(data) {
    els.resultCard.classList.remove("hidden");
    // Force re-animation
    els.resultCard.style.animation = "none";
    requestAnimationFrame(() => {
      els.resultCard.style.animation = "";
    });

    els.resultBadge.textContent = `${data.health_score}/100`;
    els.resultBadge.className = `result-card__badge ${scoreClass(data.health_score)}`;
    els.resultInsight.textContent = data.contextual_insight;
    els.resultHabit.textContent = data.micro_habit_suggestion;
    els.resultMeal.textContent = data.meal_description;
    els.resultTime.textContent = new Date(data.timestamp).toLocaleTimeString([], {
      hour: "2-digit", minute: "2-digit",
    });
  }

  // ── Refresh Summary (hero + history) ───────────────────────────────
  function refreshSummary() {
    const summary = getDailySummary();

    // Hero
    if (summary.total_meals_logged > 0) {
      updateScoreRing(summary.average_health_score);
    }
    els.mealsCount.textContent = `${summary.total_meals_logged} meal${summary.total_meals_logged !== 1 ? "s" : ""} logged today`;
    els.insightText.textContent = summary.overall_insight;

    // History list
    if (summary.meals.length === 0) {
      els.historyEmpty.style.display = "";
    } else {
      els.historyEmpty.style.display = "none";
      // Rebuild list
      const items = els.historyList.querySelectorAll(".history-item");
      items.forEach((i) => i.remove());

      summary.meals.slice().reverse().forEach((m, idx) => {
        const item = document.createElement("div");
        item.className = "history-item";
        item.style.animationDelay = `${idx * 0.06}s`;
        item.innerHTML = `
          <div class="history-item__score ${scoreClass(m.health_score)}">${m.health_score}</div>
          <div class="history-item__info">
            <div class="history-item__meal">${escapeHtml(m.meal_description)}</div>
            <div class="history-item__meta">${m.user_mood} · ${m.time_of_day} · ${new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
          <div class="history-item__insight">${escapeHtml(m.micro_habit_suggestion)}</div>
        `;
        els.historyList.appendChild(item);
      });
    }
  }

  // ── Form Submit ────────────────────────────────────────────────────
  els.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const mealDesc = els.mealDesc.value.trim();
    if (!mealDesc) { showToast("Please describe your meal.", "error"); return; }
    if (!selectedMood) { showToast("Please select your current mood.", "error"); return; }
    if (!selectedTime) { showToast("Please select the time of day.", "error"); return; }

    isSubmitting = true;
    els.submitBtn.classList.add("loading");
    els.submitBtn.disabled = true;

    // Simulate a brief "analysis" delay for UX polish
    await new Promise((resolve) => setTimeout(resolve, 800 + Math.random() * 600));

    try {
      const data = analyzeMealLocally(mealDesc, selectedMood, selectedTime);

      // Persist to localStorage
      const meals = loadMeals();
      meals.push(data);
      saveMeals(meals);

      showResult(data);
      refreshSummary();
      showToast("Meal analyzed successfully! 🎉");

      // Reset form
      els.mealDesc.value = "";
    } catch (err) {
      console.error("Analysis error:", err);
      showToast(err.message || "Something went wrong.", "error");
    } finally {
      isSubmitting = false;
      els.submitBtn.classList.remove("loading");
      els.submitBtn.disabled = false;
    }
  });

  // ── Utility ────────────────────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ── Init ───────────────────────────────────────────────────────────
  refreshSummary();
})();
