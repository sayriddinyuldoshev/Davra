const $ = id => document.getElementById(id);
const cfg = window.DAVRA_CONFIG || {};
const configured = cfg.SUPABASE_URL?.includes("supabase.co") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
const db = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

let currentProfile=null,currentQuiz=null,friendQuiz=null,friendAnswers=[],friendStep=0;
const sections=["landing","welcome","dashboard","friend"];
const templates={
"Do‘stlik":["Mening eng yaqin do‘stim kim?","Do‘stlar bilan qayerga borishni yoqtiraman?","Men uchun do‘stlikda eng muhim narsa nima?","Xafa bo‘lsam, odatda nima qilaman?","Qanday sovg‘a meni xursand qiladi?","Dam olish kunini qanday o‘tkazishni yoqtiraman?","Qanday hazillar menga yoqadi?","Do‘stlar orasida qanday rolga egaman?","Qaysi fazilatni qadrlayman?","Meni eng yaxshi kim tushunadi?"],
"Xarakter":["Men ko‘proq qanday insonman?","Biror ishni boshlashdan oldin nima qilaman?","Men tez qaror qilamanmi?","Qaysi vaziyatda ko‘proq kulaman?","Men ko‘proq gapiramanmi yoki tinglaymanmi?","Meni nima ruhlantiradi?","Men nimaga ko‘proq e’tibor beraman?","Qanday odamlar bilan chiqishaman?","Bo‘sh vaqtimda nimani tanlayman?","Mening eng kuchli fazilatim qaysi?"],
"Qiziqishlar":["Mening sevimli rangim qaysi?","Qaysi taomni yaxshi ko‘raman?","Qaysi fasl menga yoqadi?","Qaysi musiqa turini tinglayman?","Qaysi sport turiga qiziqaman?","Qaysi film janrini yoqtiraman?","Bo‘sh vaqtimda nima qilishni yoqtiraman?","Qaysi hayvon menga yoqadi?","Qaysi ichimlikni tanlayman?","Qaysi mashg‘ulot menga qiziq?"],
"Maktab":["Menga qaysi fan ko‘proq yoqadi?","Maktabda qaysi mashg‘ulotni yoqtiraman?","Qaysi fan menga qiyinroq?","Darsga qanday tayyorlanaman?","Tanaffusda nima qilaman?","Qaysi to‘garakka qiziqaman?","Men guruhda qanday ishlayman?","Qaysi mavzuda gapirishni yoqtiraman?","Kelajakda qaysi kasbni tanlashim mumkin?","Maktabdagi eng yoqimli vaqt qaysi?"],
"Orzular":["Eng katta orzum nima?","Qaysi davlatga borishni xohlayman?","Kelajakda qaysi kasbni tanlamoqchiman?","Qanday uyda yashashni istayman?","Qaysi ko‘nikmani o‘rganmoqchiman?","Nimaga erishishni juda xohlayman?","Qaysi mashhur joyni ko‘rishni istayman?","Kelajakdagi eng muhim maqsadim nima?","Kimdan ilhom olaman?","Meni eng ko‘p nima ruhlantiradi?"],
"Aralash":["Mening sevimli rangim qaysi?","Qaysi taomni tanlayman?","Qaysi faslni yaxshi ko‘raman?","Bo‘sh vaqtimda nima qilaman?","Qaysi sport turini yoqtiraman?","Mening eng katta orzum nima?","Qaysi musiqa turini tinglayman?","Men qanday xarakterdaman?","Qayerga sayohat qilishni istayman?","Meni nima xursand qiladi?"]
};
const blankOptions=["","","",""];
function show(id){sections.forEach(x=>$(x)?.classList.toggle("hidden",x!==id));}
function note(s){$("notice").textContent=s;$("notice").classList.remove("hidden");setTimeout(()=>$("notice").classList.add("hidden"),3500);}
function ready(){if(!db){note("Supabase sozlamalarini tekshiring.");return false;}return true;}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function slug(){return crypto.randomUUID().replaceAll("-","").slice(0,12);}
function makeQuestions(container,values=[]){
 const prompts=templates[$("templateSelect")?.value||"Aralash"]||templates["Aralash"];
 $(container).innerHTML=Array.from({length:10},(_,i)=>{
  const item=values[i]||{},opts=Array.isArray(item.options)&&item.options.length===4?item.options:blankOptions;
  const answerIndex=Math.max(0,opts.findIndex(v=>v===item.answer));
  return '<div class="question editor-question"><b>'+String(i+1)+'. SAVOL</b>'+
   '<label>Savol matni<input class="qtext" data-q="'+i+'" maxlength="140" required value="'+escapeHtml(item.question||prompts[i])+'"></label>'+
   '<div class="field-caption">4 TA JAVOB VARIANTI</div>'+
   opts.map((v,j)=>'<label class="option-input"><span>'+String.fromCharCode(65+j)+'</span><input class="option-text" data-q="'+i+'" data-option="'+j+'" maxlength="80" required placeholder="'+(j+1)+'-variant" value="'+escapeHtml(v)+'"></label>').join("")+
   '<label>To‘g‘ri javob<select class="correct-answer" data-q="'+i+'">'+opts.map((v,j)=>'<option value="'+j+'" '+(j===answerIndex?'selected':'')+'>'+String.fromCharCode(65+j)+'-variant</option>').join("")+'</select></label></div>';
 }).join("");
}
function collectQuestions(){return Array.from({length:10},(_,i)=>{
 const question=document.querySelector('.qtext[data-q="'+i+'"]')?.value.trim()||"";
 const options=[...document.querySelectorAll('.option-text[data-q="'+i+'"]')].map(x=>x.value.trim());
 const correct=Number(document.querySelector('.correct-answer[data-q="'+i+'"]')?.value||0);
 return {question,options,answer:options[correct]||""};
});}
async function init(){
 const {data:{session}}=await db.auth.getSession();
 if(session)await loadDashboard();else show("landing");
 db.auth.onAuthStateChange(async(_e,s)=>{if(s)await loadDashboard();else{currentProfile=null;currentQuiz=null;show("landing");}});
}
$("showSignup").onclick=()=>show("welcome");
$("welcomeForm").onsubmit=async e=>{
 e.preventDefault();if(!ready())return;
 const name=$("welcomeName").value.trim();
 if(!name||name.length>32)return note("Ismingizni kiriting (32 belgigacha).");
 localStorage.setItem("davra_name",name);
 const {data,error}=await db.auth.signInAnonymously();
 if(error)return note("Kirish xatosi: "+error.message);
 if(data.session)await loadDashboard(name);
};
$("logout").classList.add("hidden");
async function loadDashboard(chosenName){
 const {data:{user},error:userError}=await db.auth.getUser();if(userError||!user)return;
 const saved=chosenName||localStorage.getItem("davra_name")||"Do‘stim";
 const {data:profile,error}=await db.from("profiles").upsert({id:user.id,display_name:saved},{onConflict:"id"}).select().single();
 if(error)return note("Profil xatosi: "+error.message);
 currentProfile=profile;$("ownerName").textContent=profile.display_name||saved;$("displayName").value=profile.display_name||saved;
 const {data:quiz,error:qe}=await db.from("quizzes").select("*").eq("owner_id",user.id).maybeSingle();
 if(qe)return note("Testni yuklashda xatolik: "+qe.message);
 currentQuiz=quiz||null;
 if(quiz){$("displayName").value=quiz.display_name;makeQuestions("questions",quiz.questions);$("shareUrl").value=location.origin+location.pathname+"?p="+quiz.slug;$("sharePanel").classList.remove("hidden");}
 else{makeQuestions("questions");$("sharePanel").classList.add("hidden");}
 show("dashboard");await loadScores();
}
$("templateSelect").onchange=()=>makeQuestions("questions");
$("quizForm").onsubmit=async e=>{
 e.preventDefault();if(!ready()||!currentProfile)return;
 const name=$("displayName").value.trim(),questions=collectQuestions();
 if(!name)return note("Ismingizni kiriting.");
 if(questions.some(q=>!q.question||q.options.length!==4||q.options.some(x=>!x)||new Set(q.options.map(x=>x.toLocaleLowerCase())).size!==4))return note("Har bir savolga 4 ta turli javob variantini kiriting.");
 const payload={owner_id:currentProfile.id,display_name:name,questions,slug:currentQuiz?.slug||slug()};
 const result=currentQuiz?await db.from("quizzes").update(payload).eq("id",currentQuiz.id).select().single():await db.from("quizzes").insert(payload).select().single();
 if(result.error)return note("Saqlashda xatolik: "+result.error.message);
 currentQuiz=result.data;$("shareUrl").value=location.origin+location.pathname+"?p="+currentQuiz.slug;$("sharePanel").classList.remove("hidden");note("Test saqlandi! Havolani do‘stlaringizga yuboring.");
};
$("copyLink").onclick=async()=>{try{await navigator.clipboard.writeText($("shareUrl").value);note("Havola nusxalandi!");}catch{$("shareUrl").select();note("Havolani belgilang va nusxalang.");}};
$("refresh").onclick=loadScores;
async function loadScores(){
 if(!currentQuiz){$("leaderboard").textContent="Hozircha natijalar yo‘q. Avval testingizni yarating!";return;}
 $("leaderboard").textContent="Yuklanmoqda...";
 const {data,error}=await db.from("submissions").select("friend_name,score,created_at").eq("quiz_id",currentQuiz.id).order("score",{ascending:false}).order("created_at",{ascending:true});
 if(error){$("leaderboard").textContent=error.message;return;}
 if(!data?.length){$("leaderboard").textContent="Hozircha natijalar yo‘q. Havolangni do‘stlaringga yubor!";return;}
 const medals=["🥇","🥈","🥉"];
 $("leaderboard").innerHTML=data.map((r,i)=>'<div class="rank"><span class="ranknum">'+(medals[i]||(i+1)+".")+'</span><span class="rankname">'+escapeHtml(r.friend_name)+'</span><span class="score">'+r.score+'/10</span></div>').join("");
}
async function loadFriend(slugValue){
 if(!ready())return;
 const {data,error}=await db.from("public_quizzes").select("*").eq("slug",slugValue).maybeSingle();
 if(error||!data){show("friend");$("friendTitle").textContent="Test topilmadi";$("friendIntro").textContent="Havola noto‘g‘ri yoki test mavjud emas.";return;}
 friendQuiz=data;$("friendTitle").textContent=data.display_name+"ni qanchalik taniysan?";$("friendIntro").textContent="Ismingni yoz, keyin savollarga tugmalar orqali javob ber.";
 $("friendName").value="";$("friendQuestions").innerHTML="";$("friendQuestions").classList.add("hidden");$("startFriend").classList.remove("hidden");$("sendFriend").classList.add("hidden");$("friendProgress").classList.add("hidden");$("friendResult").classList.add("hidden");$("friendForm").classList.remove("hidden");show("friend");
}
$("startFriend").onclick=()=>{
 if(!$("friendName").value.trim())return note("Avval ismingni yoz.");
 friendAnswers=Array(10).fill(null);friendStep=0;$("friendQuestions").classList.remove("hidden");$("startFriend").classList.add("hidden");$("friendProgress").classList.remove("hidden");renderFriendQuestion();
};
function renderFriendQuestion(){
 const q=friendQuiz.questions[friendStep];
 $("friendProgressText").textContent="SAVOL "+(friendStep+1)+"/10";
 $("friendProgressFill").style.width=((friendStep+1)*10)+"%";
 $("friendQuestions").innerHTML='<div class="game-question"><div class="game-count">BEZAK '+(friendStep+1)+'/10</div><h2>'+escapeHtml(q.question)+'</h2><div class="answer-grid">'+q.options.map((o,i)=>'<button type="button" class="answer-choice"><span>'+String.fromCharCode(65+i)+'</span>'+escapeHtml(o)+'</button>').join("")+'</div><p class="game-hint">Javobni tanla — keyingi savol avtomatik ochiladi.</p></div>';
 $("friendQuestions").querySelectorAll(".answer-choice").forEach((btn,i)=>btn.onclick=()=>{
  friendAnswers[friendStep]=q.options[i];
  if(friendStep<9){friendStep++;renderFriendQuestion();}
  else{$("friendQuestions").innerHTML='<div class="game-question"><h2>10/10 — Ajoyib!</h2><p>Natijangni yuborishga tayyormisan?</p></div>';$("sendFriend").classList.remove("hidden");}
 });
}
$("friendForm").onsubmit=e=>e.preventDefault();
$("sendFriend").onclick=async()=>{
 if(!ready()||!friendQuiz)return;
 const name=$("friendName").value.trim();
 const {data:score,error}=await db.rpc("submit_davra_result",{p_slug:friendQuiz.slug,p_friend_name:name,p_answers:friendAnswers});
 if(error)return note("Natijani yuborishda xatolik: "+error.message);
 $("friendForm").classList.add("hidden");$("friendResult").classList.remove("hidden");
 $("friendResult").innerHTML='<div class="result-score">'+score+'/10</div><h2>'+(score>=8?"Ajoyib natija! 🎉":score>=5?"Yaxshi natija! 👏":"Yana bir bor sinab ko‘r! ✨")+'</h2><p>Natijang DAVRA reytingiga qo‘shildi.</p>';
};
const params=new URLSearchParams(location.search);
if(params.has("p"))loadFriend(params.get("p"));else if(ready())init();else show("landing");
