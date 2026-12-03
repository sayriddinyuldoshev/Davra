DAVRA 1.0 — Sayriddin Y.

LOYIHA TUZILISHI
- index.html: sayt sahifalari
- style.css: dizayn
- app.js: sayt logikasi
- config.js: Supabase ulanish sozlamalari
- supabase_schema.sql: ma'lumotlar bazasi va xavfsizlik siyosatlari

ISHGA TUSHIRISH
1. Supabase.com saytida yangi loyiha yarating.
2. SQL Editor bo'limiga kiring.
3. supabase_schema.sql faylini to'liq joylab, RUN bosing.
4. Project Settings -> API bo'limidan Project URL va anon/public key oling.
5. config.js ichidagi YOUR-PROJECT va YOUR_SUPABASE_ANON_KEY qiymatlarini almashtiring.
6. Fayllarni GitHub repository'ga yuklang.
7. Repository Settings -> Pages -> Deploy from branch -> main / root ni tanlang.
8. Sayt HTTPS orqali ochilgach, ro'yxatdan o'ting.

MUHIM
- Bu versiya haqiqiy Supabase backend bilan ishlashga mo'ljallangan.
- Supabase sozlanmaguncha login, testlarni saqlash va do'stlar natijalarini yig'ish ishlamaydi.
- config.js ichiga faqat Project URL va anon/public key yoziladi. service_role key'ni hech qachon saytga joylamang.
- Supabase Auth -> URL Configuration ichida GitHub Pages sayt URL'ini Site URL va Redirect URLs ro'yxatiga qo'shing.
- Email tasdiqlash yoqilgan bo'lsa, ro'yxatdan o'tgach emailni tasdiqlash kerak.
- Sayt egasining nomi: Sayriddin Y.
