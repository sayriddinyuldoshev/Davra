
const $ = id => document.getElementById(id);

const cfg = window.DAVRA_CONFIG || {};

const configured =
  cfg.SUPABASE_URL?.includes("supabase.co") &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_ANON_KEY.includes("YOUR_");

const db = configured && window.supabase
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    )
  : null;

let currentProfile = null;
let currentQuiz = null;
let friendQuiz = null;

const sections = ["landing", "welcome", "dashboard", "friend"];

function show(id) {
  sections.forEach(x => {
    $(x)?.classList.toggle("hidden", x !== id);
  });
}

function note(message) {
  $("notice").textContent = message;
  $("notice").classList.remove("hidden");

  setTimeout(() => {
    $("notice").classList.add("hidden");
  }, 3500);
}

function ready() {
  if (!db) {
    note("Supabase sozlamalarini tekshiring.");
    return false;
  }
  return true;
}

function makeQuestions(container, values = []) {
  $(container).innerHTML = Array.from({ length: 10 }, (_, i) => `
    <div class="question">
      <b>${i + 1}. Savol</b>

      <label>Savol matni
        <input
          data-q="${i}"
          class="qtext"
          required
          maxlength="140"
          placeholder="Masalan: Mening sevimli rangim?"
          value="${escapeHtml(values[i]?.question || "")}">
      </label>

      <label>To‘g‘ri javob
        <input
          data-a="${i}"
          class="atext"
          required
          maxlength="100"
          placeholder="To‘g‘ri javob"
          value="${escapeHtml(values[i]?.answer || "")}">
      </label>
    </div>
  `).join("");
}

function slug() {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 12);
}

function normalize(value) {
  return value.trim().toLocaleLowerCase("uz-UZ").replace(/\s+/g, " ");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

// ISM BILAN KIRISH
async function init() {
  makeQuestions("questions");

  const { data: { session } } = await db.auth.getSession();

  if (session) {
    await loadDashboard();
  } else {
    show("landing");
  }

  db.auth.onAuthStateChange(async (_event, session) => {
    if (session) {
      await loadDashboard();
    } else {
      currentProfile = null;
      currentQuiz = null;
      show("landing");
    }
  });
}

$("showSignup").onclick = () => show("welcome");

$("welcomeForm").onsubmit = async e => {
  e.preventDefault();

  if (!ready()) return;

  const name = $("welcomeName").value.trim();

  if (!name) {
    return note("Ismingizni kiriting.");
  }

  if (name.length > 32) {
    return note("Ism 32 ta belgidan oshmasligi kerak.");
  }

  localStorage.setItem("davra_name", name);

  const { data, error } = await db.auth.signInAnonymously();

  if (error) {
    return note("Kirish amalga oshmadi: " + error.message);
  }

  if (data.session) {
    await loadDashboard(name);
  }
};

// CHIQISH TUGMASI ATAYLAB O‘CHIRILGAN.
// Anonim sessiyadan chiqilsa, eski testni tiklash qiyin bo‘lishi mumkin.
$("logout").classList.add("hidden");

async function loadDashboard(chosenName) {
  const {
    data: { user },
    error: userError
  } = await db.auth.getUser();

  if (userError || !user) return;

  const savedName =
    chosenName ||
    localStorage.getItem("davra_name") ||
    "Do‘stim";

  const profilePayload = {
    id: user.id,
    display_name: savedName
  };

  const { data: profile, error } = await db
    .from("profiles")
    .upsert(profilePayload, { onConflict: "id" })
    .select()
    .single();

  if (error) {
    note("Profilni saqlashda xatolik: " + error.message);
    return;
  }

  currentProfile = profile;

  $("ownerName").textContent =
    profile.display_name || savedName;

  $("displayName").value =
    profile.display_name || savedName;

  const { data: quiz, error: quizError } = await db
    .from("quizzes")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (quizError) {
    note("Testni yuklashda xatolik: " + quizError.message);
    return;
  }

  currentQuiz = quiz || null;

  if (quiz) {
    $("displayName").value = quiz.display_name;
    makeQuestions("questions", quiz.questions);

    $("shareUrl").value =
      location.origin + location.pathname + "?p=" + quiz.slug;

    $("sharePanel").classList.remove("hidden");
  } else {
    makeQuestions("questions");
    $("sharePanel").classList.add("hidden");
  }

  show("dashboard");
  await loadScores();
}

// TESTNI SAQLASH
$("quizForm").onsubmit = async e => {
  e.preventDefault();

  if (!ready() || !currentProfile) return;

  const name = $("displayName").value.trim();

  const questions = [...document.querySelectorAll(".qtext")]
    .map((element, i) => ({
      question: element.value.trim(),
      answer: document.querySelector(`[data-a="${i}"]`).value.trim()
    }));

  if (!name) return note("Ismingizni kiriting.");

  if (questions.some(q => !q.question || !q.answer)) {
    return note("10 ta savol va javobning hammasini to‘ldiring.");
  }

  const payload = {
    owner_id: currentProfile.id,
    display_name: name,
    questions,
    slug: currentQuiz?.slug || slug()
  };

  const result = currentQuiz
    ? await db.from("quizzes")
        .update(payload)
        .eq("id", currentQuiz.id)
        .select()
        .single()
    : await db.from("quizzes")
        .insert(payload)
        .select()
        .single();

  if (result.error) {
    return note("Saqlashda xatolik: " + result.error.message);
  }

  currentQuiz = result.data;

  $("shareUrl").value =
    location.origin + location.pathname + "?p=" + currentQuiz.slug;

  $("sharePanel").classList.remove("hidden");

  note("Testingiz saqlandi! Havolani do‘stlaringizga yuboring.");
};

// HAVOLANI NUSXALASH
$("copyLink").onclick = async () => {
  const url = $("shareUrl").value;

  try {
    await navigator.clipboard.writeText(url);
    note("Havola nusxalandi!");
  } catch {
    $("shareUrl").select();
    note("Havolani belgilang va nusxalang.");
  }
};

// REYTING
$("refresh").onclick = loadScores;

async function loadScores() {
  if (!currentQuiz) {
    $("leaderboard").textContent =
      "Hozircha natijalar yo‘q. Avval testingizni yarating!";
    return;
  }

  $("leaderboard").textContent = "Yuklanmoqda...";

  const { data, error } = await db
    .from("submissions")
    .select("friend_name,score,created_at")
    .eq("quiz_id", currentQuiz.id)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) {
    $("leaderboard").textContent = error.message;
    return;
  }

  if (!data?.length) {
    $("leaderboard").textContent =
      "Hozircha natijalar yo‘q. Havolangni do‘stlaringga yubor!";
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];

  $("leaderboard").innerHTML = data.map((result, i) => `
    <div class="rank">
      <span class="ranknum">${medals[i] || (i + 1) + "."}</span>
      <span class="rankname">${escapeHtml(result.friend_name)}</span>
      <span class="score">${result.score}/10</span>
    </div>
  `).join("");
}

// DO‘STNING TESTINI OCHISH
async function loadFriend(slugValue) {
  if (!ready()) return;

  const { data, error } = await db
    .from("public_quizzes")
    .select("*")
    .eq("slug", slugValue)
    .maybeSingle();

  if (error || !data) {
    show("friend");
    $("friendTitle").textContent = "Test topilmadi";
    $("friendIntro").textContent =
      "Havola noto‘g‘ri yoki test mavjud emas.";
    return;
  }

  friendQuiz = data;

  $("friendTitle").textContent =
    `${data.display_name} seni qanchalik taniysan?`;

  $("friendIntro").textContent =
    "Savollarga javob ber va natijangni bilib ol.";

  $("friendResult").classList.add("hidden");
  $("friendForm").classList.remove("hidden");

  $("friendQuestions").innerHTML = data.questions
    .map((question, i) => `
      <div class="question">
        <b>${i + 1}. ${escapeHtml(question.question)}</b>

        <label>Javob
          <input
            class="friendAnswer"
            required
            maxlength="120"
            data-i="${i}"
            placeholder="Javobingni yoz">
        </label>
      </div>
    `).join("");

  show("friend");
}

// JAVOBLARNI YUBORISH
$("friendForm").onsubmit = async e => {
  e.preventDefault();

  if (!ready() || !friendQuiz) return;

  const name = $("friendName").value.trim();

  const answers = [
    ...document.querySelectorAll(".friendAnswer")
  ].map(input => input.value.trim());

  if (!name) return note("Ismingizni kiriting.");

  if (answers.length !== 10 || answers.some(a => !a)) {
    return note("Barcha savollarga javob bering.");
  }

  const { data: score, error } = await db.rpc(
    "submit_davra_result",
    {
      p_slug: friendQuiz.slug,
      p_friend_name: name,
      p_answers: answers
    }
  );

  if (error) {
    return note("Natijani yuborishda xatolik: " + error.message);
  }

  $("friendResult").classList.remove("hidden");

  $("friendResult").textContent =
    `${score}/10 — ${
      score >= 8
        ? "Ajoyib! Juda yaxshi taniysan!"
        : score >= 5
          ? "Yaxshi natija! Yana ozgina bilib olishing mumkin."
          : "Bu do‘sting haqida yana ko‘proq bilib ol!"
    }`;

  $("friendForm").classList.add("hidden");
};

// SAHIFA MANZILINI TEKSHIRISH
const params = new URLSearchParams(location.search);

if (params.has("p")) {
  loadFriend(params.get("p"));
} else if (ready()) {
  init();
} else {
  show("landing");
}
