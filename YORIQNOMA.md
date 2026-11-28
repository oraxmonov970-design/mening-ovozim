# MENING OVOZIM: o'rnatish yo'riqnomasi (telefonda)

## Fayllar (hammasi bitta papkada turadi)
| Fayl | Vazifasi |
|---|---|
| index.html, app.js | O'quvchilar sahifasi |
| admin.html, admin.js | Admin panel |
| common.js, style.css, logo.svg | Umumiy kod, dizayn, logotip |
| config.js | Supabase manzili va kaliti (faqat shuni tahrirlaysiz) |
| supabase.sql | Jadvallar, RLS siyosatlari, server funksiyalari |

## 1-bosqich. Supabase loyihasi
1. Brauzerda supabase.com ga kiring, ro'yxatdan o'ting.
2. **New project** bosing. Nom: `mening-ovozim`. Kuchli baza paroli qo'ying va yozib oling. Region: Yevropa (masalan, Frankfurt).
3. Chap menyudan **SQL Editor** ni oching. `supabase.sql` faylining HAMMA matnini nusxalab qo'ying va **Run** bosing. "Success" chiqishi kerak.

## 2-bosqich. Admin akkaunt
1. **Authentication > Users > Add user > Create new user**. O'z emailingiz va kuchli parol (12+ belgi) yozing, **Auto Confirm User** ni belgilang.
2. **SQL Editor** da quyidagini, emailni o'zgartirib, ishga tushiring:

```sql
insert into public.profiles (id, full_name, role)
select id, 'O. Raxmonov', 'admin' from auth.users where email = 'SIZNING@EMAIL.UZ'
on conflict (id) do update set role = 'admin';
```
Tekshirish uchun (admin qatori chiqishi kerak): `select * from public.profiles;`
3. **Authentication > Sign In / Providers** bo'limida **Allow new users to sign up** ni O'CHIRING.

Parol hech qaysi faylga yozilmaydi.

## 3-bosqich. Ulash
1. **Project Settings** dan **Project URL** ni va **API Keys** dan **anon** yoki **publishable** kalitni oling.
2. `config.js` dagi ikki qatorga qo'ying.
3. **service_role** yoki **secret** kalitni HECH QACHON qo'ymang.

## 4-bosqich. Internetga joylashtirish (GitHub Pages)
1. github.com da **New repository**: nomi `mening-ovozim`, **Public**.
2. ZIP ni telefonda oching (arxivdan chiqaring).
3. **Add file > Upload files** orqali barcha fayllarni yuklang (papkasiz, to'g'ridan-to'g'ri), **Commit changes**.
4. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
5. 1–3 daqiqadan keyin manzil tayyor:
   - O'quvchilar: `https://FOYDALANUVCHI.github.io/mening-ovozim/`
   - Admin: `https://FOYDALANUVCHI.github.io/mening-ovozim/admin.html`

## 5-bosqich. QR kod
Admin panelga **joylashtirilgan manzildan** kiring, **QR kod** bo'limi, **PNG yuklab olish**.
QR kod faqat manzilni saqlaydi. Sayt ichini qancha o'zgartirsangiz ham o'zgarmaydi.
Lekin GitHub foydalanuvchi nomini yoki repository nomini o'zgartirmang, aks holda QR ishlamay qoladi.

## 6-bosqich. Ishga tushirishdan oldin sinov
- [ ] Taklif yuborildi, ID va maxfiy kod chiqdi
- [ ] "Takliflarim" da holati ko'rindi
- [ ] Admin panelga kirildi, taklif ko'rindi
- [ ] "Ommaga ko'rsatish" bosildi, "Ovoz berish" da paydo bo'ldi
- [ ] Ovoz kodi yaratildi, ovoz berildi, ikkinchi urinish rad etildi
- [ ] Holat va izoh o'zgardi, o'quvchi tomonda ko'rindi
- [ ] Excel va PDF olindi (PDF: chop etish oynasida "PDF sifatida saqlash")

## Kundalik ish
- **Ovoz kodlari:** har sinf uchun yarating, chop eting, qirqib tarqating. Kim qaysi kodni olganini yozmang. Yo'qolgan yoki tarqalib ketgan kodni o'chiring.
- **Ommaga chiqarishdan oldin** matnda ism, telefon yoki birovni ayblovchi gap yo'qligini tekshiring. O'quvchi anonim yuborsa ham, matn ichida o'zini aytib qo'yishi mumkin.
- Rad etilgan taklif ommadan avtomatik olinadi. Tarix o'chmaydi.
- Maxfiy kodini yo'qotgan o'quvchining kodini tiklab bo'lmaydi.

## Bilib qo'ying
- **Bepul Supabase:** 7 kun davomida faollik kam bo'lsa loyiha to'xtatiladi. Dashboard'da **Resume project** bosiladi (1 yil ichida). Ta'tilda shuni yodda tuting.
- **Zaxira:** oyda bir marta Excel hisobotni yuklab oling.
- **Spam:** butun platforma bo'yicha 10 daqiqada 30 ta taklif qabul qilinadi. Katta tadbirda ko'proq kerak bo'lsa, `supabase.sql` dagi `>= 30` sonini o'zgartirib, qayta Run qiling. Yomon niyatli odam bu chegarani to'ldirib, boshqalarni vaqtincha to'sib qo'yishi mumkin.
- **Anonimlik:** anonim taklifda ism saqlanmaydi, ommaga sinf ham ko'rsatilmaydi. Admin sinfni ko'radi (sinflar bo'yicha tahlil uchun). Kichik sinfda matn uslubidan muallifni taxmin qilish mumkin. Xizmat ko'rsatuvchi serverlar (Supabase, GitHub) odatdagi texnik jurnallarni yuritadi.
- **Ovoz:** himoya "bir kod = bir ovoz". Kodini boshqaga bergan o'quvchining o'rniga ovoz berilishi mumkin.
- **Shaxsiy ma'lumotlar:** ishga tushirishdan oldin maktab direktori ruxsatini oling va ota-onalar roziligi masalasini aniqlang.
- **admin.html** manzilini kimdir bilsa ham, parolsiz va admin huquqisiz hech narsa ko'ra olmaydi: himoya bazaning o'zida (RLS).
