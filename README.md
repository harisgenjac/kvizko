# Kvizko

Aplikacija za vježbanje web developmenta: **dokumentacija** (lekcije s objašnjenjima koda) i **kvizovi** (ponuđeni odgovori, pisani odgovori i kod zadaci sa samoocjenom). Napredak se čuva u PostgreSQL bazi po profilu, a aplikacija je prilagođena telefonu.

**Tehnologije:** React 19 · Vite · TypeScript · Tailwind v4 · React Router · CodeMirror 6 · Express 5 · PostgreSQL (pg) · Zod · Vitest

## Funkcionalnosti

- 📖 **Dokumentacija** po sekcijama, s pretragom, oznakom "pročitano" i pojmovnikom
- 📝 **Kviz** za jednu ili više sekcija, u 4 moda:
  - **Mješovito:** 50 pitanja (30 ponuđenih + 10 pisanih + 10 kod; za sekcije bez koda 35 + 15)
  - **Samo ponuđeni:** 20 · **Samo pisanje:** 10 · **Samo kod:** 10
- ✅ Odmah nakon svakog odgovora vidiš feedback i objašnjenje; na kraju pregled po tipu i sekciji
- ✍️ Pisani odgovori i kod se **samoocjenjuju** (tačno / djelimično / netačno) uz uzorno rješenje
- 💻 Code editor s oznakom sintakse i trakom simbola za mobilnu tastaturu
- ▶️ **Nastavak kviza:** svaki odgovor i započet tekst se odmah sprema; možeš izaći ili otići na lekciju i vratiti se
- 🔁 **Greške:** kviz od pogrešnih pitanja (pitanje izlazi s liste nakon 2 tačna odgovora)
- 📊 **Statistika** i historija kvizova po profilu
- 🔒 Nema brisanja iz aplikacije (API nema DELETE rute)

---

## Pokretanje (Windows)

### 1. Preduslovi

- **Node.js 20+** (provjeri: `node -v`)
- **PostgreSQL** instaliran i pokrenut (servis "postgresql-x64-…" u Windows Services)

### 2. Instalacija

U terminalu (PowerShell), u folderu projekta:

```powershell
npm run install:all
```

To instalira pakete za korijen, `server` i `client`.

### 3. Podesi bazu

Kopiraj primjer env fajla:

```powershell
copy server\.env.example server\.env
```

Otvori `server\.env` i upiši **svoju lozinku** za korisnika `postgres`:

```
PORT=3000
DATABASE_URL=postgres://postgres:TVOJA_LOZINKA@localhost:5432/kvizko
JWT_SECRET=...
```

Za `JWT_SECRET` (ključ kojim se potpisuje sesija) napravi nasumičnu vrijednost i zalijepi je umjesto placeholdera:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Napravi bazu, tabele i profile (Haris, Tester):

```powershell
npm run db:setup
```

Komandu je sigurno pokrenuti više puta: nikad ne briše postojeće podatke.

**Lozinka profila (opcionalno):** profil bez lozinke se otvara jednim dodirom. Da postaviš ili promijeniš lozinku:

```powershell
npm run user:password
```

Skripta pita ime profila i dvaput lozinku (skriveno, najmanje 8 znakova). U bazu ide samo bcrypt hash, a stare prijave tog profila prestaju važiti.

### 4. Pokreni aplikaciju

```powershell
npm run dev
```

Ovo pokreće i server (port 3000) i client (port 5173). Na laptopu otvori **http://localhost:5173**.

---

## Otvaranje na telefonu

Telefon i laptop moraju biti na **istoj Wi-Fi mreži**.

1. Kad pokreneš `npm run dev`, Vite u terminalu ispiše adresu tipa:
   ```
   ➜  Network: http://192.168.1.15:5173/
   ```
   Možeš je naći i komandom `ipconfig` (red **IPv4 Address** pod Wi-Fi adapterom).
2. Na telefonu u Chromeu otvori tu adresu.
3. **Prvi put:** Windows može pitati da dozvoliš Node.js u firewallu. Izaberi **Private networks** i potvrdi. Ako se stranica na telefonu ne otvara, provjeri da je Wi-Fi mreža na laptopu označena kao **Private** (Settings → Network → Wi-Fi → Network profile type).
4. U Chromeu: meni ⋮ → **Add to Home screen** i dobiješ ikonu Kvizka na početnom ekranu.

> **Savjet:** da adresa laptopa uvijek bude ista (pa i prečica na telefonu radi), u postavkama routera rezerviši fiksnu IP adresu za laptop (obično "DHCP reservation" ili "Address reservation").

Napredak se čuva u bazi na laptopu, pa brisanje keša ili podataka na telefonu ništa ne briše.

---

## Skripte

| Komanda (iz korijena) | Šta radi |
|---|---|
| `npm run install:all` | instalira sve pakete |
| `npm run db:setup` | pravi bazu, tabele i profile (bez brisanja) |
| `npm run user:password` | postavi ili promijeni lozinku profila (interaktivno) |
| `npm run dev` | pokreće server i client zajedno |
| `npm test` | testovi (banka pitanja + logika kviza) |
| `npm run build` | produkcijski build oba dijela |

## Struktura

```
kvizko/
├── client/                    React aplikacija
│   └── src/
│       ├── content/
│       │   ├── sections.ts    sve sekcije i lekcije (metapodaci)
│       │   ├── lessons/js/    lekcije kao Markdown (.md)
│       │   └── questions/     banka pitanja po sekciji (.ts)
│       ├── lib/               API klijent, sastavljanje kviza
│       ├── components/        UI, Markdown, CodeEditor
│       └── pages/             ekrani
└── server/                    Express API
    └── src/
        ├── db/schema.sql      tabele (CREATE IF NOT EXISTS)
        ├── db/repo.ts         svi SQL upiti
        ├── auth.ts            sesija (JWT u httpOnly kolačiću)
        └── routes/            auth, users, quizzes
```

## Baza

| Tabela | Šta čuva |
|---|---|
| `users` | profili (Haris, Tester) |
| `lesson_progress` | pročitane lekcije |
| `quiz_sessions` | kvizovi: mod, sekcije, status, rezultat |
| `quiz_answers` | svaki odgovor: tekst, draft, ocjena, vrijeme |

Statistika i lista grešaka se računaju iz `quiz_answers` SQL upitima (GROUP BY, FILTER, CTE).

## API

| Metoda | Putanja | Opis |
|---|---|---|
| POST | `/api/auth/login` | prijava `{ userId, password? }` (max 10 pokušaja / 15 min) |
| POST | `/api/auth/logout` | odjava |
| GET | `/api/auth/me` | prijavljeni profil ili 401 |
| GET | `/api/users` | profili (`id`, `name`, `hasPassword`), javno |
| GET | `/api/users/:id/dashboard` | kviz u toku, zadnji rezultat, slabe sekcije |
| GET / PUT | `/api/users/:id/lessons[/:lessonId]` | pročitane lekcije / označi pročitano |
| GET | `/api/users/:id/stats` | statistika i historija |
| GET | `/api/users/:id/mistakes` | pitanja za vježbanje grešaka |
| GET | `/api/users/:id/question-stats` | koliko puta je viđeno svako pitanje |
| POST | `/api/users/:id/quizzes` | novi kviz |
| GET / PATCH | `/api/quizzes/:id` | učitaj kviz / zapamti trenutno pitanje |
| PATCH | `/api/quizzes/:id/answers/:position` | spremi odgovor, draft ili ocjenu |
| POST | `/api/quizzes/:id/finish` | završi kviz i izračunaj rezultat |

## Dodavanje sadržaja

- **Lekcija:** dodaj `client/src/content/lessons/<sekcija>/<id>.md` (npr. `ts/2.1.md`). Pojavi se automatski.
- **Pitanja:** dodaj ili dopuni fajl u `content/questions/<sekcija>.ts` (učitava se automatski). `npm test` provjerava da su pitanja ispravna i da ih ima dovoljno za kviz od 50.
- **Id pitanja se nikad ne mijenja**, jer je vezan za statistiku u bazi.

## Status sadržaja

Sav sadržaj je gotov: 17 sekcija, 118 lekcija + pojmovnik za svaku sekciju, ukupno 1.750 pitanja.

| Sekcija | Lekcije | Ponuđena | Pisana | Kod |
|---|---|---|---|---|
| 1. JavaScript | 9 | 120 | 35 | 35 |
| 2. TypeScript | 8 | 90 | 25 | 25 |
| 3. React | 12 | 90 | 25 | 25 |
| 4. Tailwind | 6 | 60 | 15 | 15 |
| 5. Express | 9 | 70 | 20 | 20 |
| 6. PostgreSQL | 7 | 70 | 20 | 20 (SQL) |
| 7. Povezivanje | 4 | 60 | 20 | — |
| 8. Git | 3 | 60 | 20 | — |
| 9. HTML i CSS | 8 | 70 | 20 | 20 |
| 10. Autentifikacija | 8 | 70 | 20 | 20 |
| 11. Next.js | 7 | 60 | 15 | 15 |
| 12. Vue | 9 | 60 | 15 | 15 |
| 13. NestJS | 7 | 60 | 15 | 15 |
| 14. Testiranje | 6 | 60 | 15 | 15 |
| 15. Napredniji React | 6 | 60 | 15 | 15 |
| 16. Deploy i alati | 6 | 60 | 20 | — |
| 17. Ostalo (EJS, jQuery, Bootstrap) | 3 | 45 | 15 | — |

Pitanja svake sekcije su u `questions/<sekcija>.ts` i `questions/<sekcija>-extra.ts`. U extra fajlovima broj u `M(55, ...)` je stalni id pitanja (`js-mcq-055`): postojeće brojeve ne mijenjaj, nova pitanja dodaj na kraj sa sljedećim brojem.

## Kasnije (opcionalno)

Da se aplikacija na telefonu otvara kao prava aplikacija bez URL trake, treba HTTPS. Najjednostavnije je preko Tailscalea (`tailscale serve`); Vite je već podešen da prihvata `*.ts.net` adrese (`allowedHosts` u `client/vite.config.ts`).
