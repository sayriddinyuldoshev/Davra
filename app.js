const $=id=>document.getElementById(id);
const cfg=window.DAVRA_CONFIG||{};
const configured=cfg.SUPABASE_URL?.includes("supabase.co")&&!cfg.SUPABASE_URL.includes("YOUR-")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
const db=configured&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
let mode="signup",currentProfile=null,currentQuiz=null,friendQuiz=null;
const sections=["landing","auth","dashboard","friend"];
function show(id){sections.forEach(x=>$(x).classList.toggle("hidden",x!==id));}
function note(s){$("notice").textContent=s;$("notice").classList.remove("hidden");setTimeout(()=>$("notice").classList.add("hidden"),3500);}
function ready(){if(!db){note("Avval config.js fayliga Supabase URL va anon key kiriting.");return false;}return true;}
function makeQuestions(container,values=[]){$(container).innerHTML=Array.from({length:10},(_,i)=>`<div class="question"><b>${i+1}. Savol</b><label>Savol matni<input data-q="${i}" class="qtext" required maxlength="140" placeholder="Masalan: Mening sevimli rangim?" value="${values[i]?.question||""}"></label><label>To‘g‘ri javob<input data-a="${i}" class="atext" required maxlength="100" placeholder="To‘g‘ri javob" value="${values[i]?.answer||""}"></label></div>`).join("");}
function slug(){return crypto.randomUUID().replaceAll("-","").slice(0,12);}
function normalize(s){return s.trim().toLocaleLowerCase("uz-UZ").replace(/\s+/g," ");}
async function init(){
 makeQuestions("questions");
 const {data:{session}}=await db.auth.getSession();
 if(session)await loadDashboard();else show("landing");
 db.auth.onAuthStateChange(async(_e,s)=>{if(s)await loadDashboard();else {currentProfile=null;show("landing");$("logout").classList.add("hidden");}});
}
$("showSignup").onclick=()=>{mode="signup";$("authTitle").textContent="Akkaunt yaratish";$("authSubmit").textContent="Ro‘yxatdan o‘tish";$("authHint").textContent="Akkauntingiz bormi? Kirish tugmasini bosing.";show("auth");};
$("showLogin").onclick=()=>{mode="login";$("authTitle").textContent="Akkauntga kirish";$("authSubmit").textContent="Kirish";$("authHint").textContent="Yangi foydalanuvchimisiz? Boshlash tugmasini bosing.";show("auth");};
$("backHome").onclick=()=>show("landing");
$("authHint").onclick=()=>{mode=mode==="signup"?"login":"signup";$("authTitle").textContent=mode==="signup"?"Akkaunt yaratish":"Akkauntga kirish";$("authSubmit").textContent=mode==="signup"?"Ro‘yxatdan o‘tish":"Kirish";};
$("authForm").onsubmit=async e=>{e.preventDefault();if(!ready())return;const email=$("email").value.trim(),password=$("password").value;let r=mode==="signup"?await db.auth.signUp({email,password}):await db.auth.signInWithPassword({email,password});if(r.error)return note(r.error.message);if(mode==="signup"&&!r.data.session)note("Emailingizga tasdiqlash xati yuborildi. Emailni tasdiqlang.");else await loadDashboard();};
$("logout").onclick=()=>db?.auth.signOut();
async function loadDashboard(){
 const {data:{user}}=await db.auth.getUser();if(!user)return;
 $("logout").classList.remove("hidden");$("ownerName").textContent=user.email.split("@")[0];
 const {data:p,error}=await db.from("profiles").upsert({id:user.id,email:user.email},{onConflict:"id"}).select().single();
 if(error){note(error.message);return;}currentProfile=p;
 const {data:q}=await db.from("quizzes").select("*").eq("owner_id",user.id).maybeSingle();currentQuiz=q||null;
 if(q){$("displayName").value=q.display_name;makeQuestions("questions",q.questions);$("shareUrl").value=location.origin+location.pathname+"?p="+q.slug;$("sharePanel").classList.remove("hidden");}else{$("sharePanel").classList.add("hidden");}
 show("dashboard");await loadScores();
}
$("quizForm").onsubmit=async e=>{e.preventDefault();if(!ready())return;const name=$("displayName").value.trim();const qs=[...document.querySelectorAll(".qtext")].map((el,i)=>({question:el.value.trim(),answer:document.querySelector(`[data-a="${i}"]`).value.trim()}));if(qs.some(x=>!x.question||!x.answer))return note("10 ta savol va javobning hammasini to‘ldiring.");const payload={owner_id:currentProfile.id,display_name:name,questions:qs,slug:currentQuiz?.slug||slug()};let res=currentQuiz?await db.from("quizzes").update(payload).eq("id",currentQuiz.id).select().single():await db.from("quizzes").insert(payload).select().single();if(res.error)return note(res.error.message);currentQuiz=res.data;$("shareUrl").value=location.origin+location.pathname+"?p="+currentQuiz.slug;$("sharePanel").classList.remove("hidden");note("Testingiz saqlandi! Havolani ulashing.");};
$("copyLink").onclick=async()=>{try{await navigator.clipboard.writeText($("shareUrl").value);note("Havola nusxalandi!");}catch{ $("shareUrl").select();note("Havolani belgilang va nusxalang.");}};
$("refresh").onclick=loadScores;
async function loadScores(){if(!currentQuiz)return;$("leaderboard").innerHTML='<div class="empty">Yuklanmoqda...</div>';const {data,error}=await db.from("submissions").select("friend_name,score,created_at").eq("quiz_id",currentQuiz.id).order("score",{ascending:false}).order("created_at",{ascending:true});if(error){$("leaderboard").textContent=error.message;return;}if(!data?.length){$("leaderboard").innerHTML='<div class="empty">Hozircha natijalar yo‘q. Havolangni do‘stlaringga yubor!</div>';return;}const medals=["🥇","🥈","🥉"];$("leaderboard").innerHTML=data.map((r,i)=>`<div class="rank"><span class="ranknum">${medals[i]||`${i+1}.`}</span><span class="rankname"></span><span class="score">${r.score}/10</span></div>`).join("");[...$("leaderboard").querySelectorAll(".rankname")].forEach((el,i)=>el.textContent=data[i].friend_name);}
async function loadFriend(slugValue){if(!ready())return;const {data,error}=await db.from("public_quizzes").select("*").eq("slug",slugValue).maybeSingle();if(error||!data){show("friend");$("friendTitle").textContent="Test topilmadi";$("friendIntro").textContent="Havola noto‘g‘ri yoki test mavjud emas.";return;}friendQuiz=data;$("friendTitle").textContent=`${data.display_name} seni qanchalik taniysan?`;$("friendIntro").textContent="Savollarga javob ber va natijangni bilib ol.";const holder=$("friendQuestions");holder.innerHTML=data.questions.map((q,i)=>`<div class="question"><b>${i+1}. ${escapeHtml(q.question)}</b><label>Javob<input class="friendAnswer" required maxlength="120" data-i="${i}" placeholder="Javobingni yoz"></label></div>`).join("");show("friend");}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("friendForm").onsubmit=async e=>{e.preventDefault();if(!ready()||!friendQuiz)return;const name=$("friendName").value.trim();const answers=[...document.querySelectorAll(".friendAnswer")].map(x=>x.value.trim());const {data:score,error}=await db.rpc("submit_davra_result",{p_slug:friendQuiz.slug,p_friend_name:name,p_answers:answers});if(error)return note(error.message);$("friendResult").classList.remove("hidden");$("friendResult").textContent=`${score}/10 — ${score>=8?"Ajoyib! Juda yaxshi taniysan!":score>=5?"Yaxshi natija! Yana ozgina bilib olishing mumkin.":"Bu do‘sting haqida yana ko‘proq bilib ol!"}`;$("friendForm").classList.add("hidden");};
const params=new URLSearchParams(location.search);if(params.has("p"))loadFriend(params.get("p"));else if(ready())init();else show("landing");
