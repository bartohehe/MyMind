# MyMind

Osobisty, jednoużytkownikowy „second brain": notatki, dziennik, projekty z zadaniami
i podstawowe dane o zdrowiu. Chodzi na Raspberry Pi 5 w sieci domowej, za logowaniem
na jedno konto. Bez zewnętrznych integracji.

> Wdrażasz nową wersję na serwer? Zacznij od [WDROZENIE.md](WDROZENIE.md) — kopia bazy
> **przed** podmianą obrazu, zmienne logowania, plan B.

## Stack

| Warstwa    | Wybór                                                          |
| ---------- | -------------------------------------------------------------- |
| Framework  | Next.js 15 (App Router), TypeScript strict                      |
| Mutacje    | Server Actions (bez osobnej warstwy API)                        |
| Baza       | PostgreSQL 17 przez Drizzle ORM + `pg` (node-postgres)           |
| Migracje   | drizzle-kit, aplikowane automatycznie przy starcie serwera       |
| Logowanie  | jedno konto, hasło argon2id (`@node-rs/argon2`), sesje w bazie   |
| Dane       | nazwany wolumen Dockera `mymind-pgdata`                          |
| Interfejs  | tylko po polsku, fonty Bricolage Grotesque + Newsreader          |
| Testy      | Vitest na osobnej bazie `*_test`, ESLint (`next/core-web-vitals`) |
| Deployment | Docker multi-stage, ARM64, `output: 'standalone'`               |

## Ekrany

| Ekran      | Route        | Tabele                                   | Co robi |
| ---------- | ------------ | ---------------------------------------- | ------- |
| Logowanie  | `/login`     | `users`, `sessions`, `login_attempts`    | Login + hasło, „Zapamiętaj to urządzenie przez 30 dni", blokada po 5 nieudanych próbach |
| Dziś       | `/`          | czyta z pozostałych                      | Data, szybki zapis „Co masz w głowie?" (notatka / wpis do dziennika / pomysł na projekt), ostatnio zapisane, projekty w toku z następnym krokiem, tydzień dziennika, „Leki na dziś" |
| Notatki    | `/notatki`   | `notes`                                  | Lista z wyszukiwaniem, filtrem po tagach (`notes.tags`) i przypiętymi na górze + edytor |
| Dziennik   | `/dziennik`  | `journal_entries`                        | Kalendarz miesiąca, wpis na dziś, wcześniejsze wpisy z pieczątką daty, opcjonalny nastrój |
| Projekty   | `/projekty`  | `projects`, `project_tasks`              | Grupy w toku / pomysły / zrobione, status, zadania (dodawanie, odhaczanie, usuwanie) |
| Profil     | `/profil`    | `profile`, `medications`, `medication_logs`, `sessions` | Ty, Zdrowie (z lekami i suplementami), Logowanie i bezpieczeństwo, Dane (eksport JSON) |
| Szukaj     | `/szukaj`    | `notes`, `journal_entries`, `projects`   | Wyniki z pola wyszukiwania na stronie Dziś |

Stary adres `/leki` przekierowuje do `/profil#leki`.

### Zadania w projektach i „następny krok"

Zadania leżą w `project_tasks` (`position`, `done`, `done_at`). Kolejność to
`(position, id)` — zadania sprzed redesignu mają `position = 0`, więc zachowują swoją
kolejność, a nowe trafiają na koniec. **„Następny krok" nie jest nigdzie zapisany**: to
pierwsze zadanie z `done = false` w tej kolejności ([`src/lib/projects.ts`](src/lib/projects.ts)).

Kolor kafelka projektu to `projects.color` albo — gdy pusty — kolor wybrany
deterministycznie z nazwy z palety `#FFC25C #FF8F84 #7CC4FF #C8D0FF #FFC9B5 #D9C6FF #FFE36E #BDEFD3`.
Inicjały liczone są z nazwy (2 litery).

### Leki: reset o północy bez crona

Stan checkboxa to „czy w `medication_logs` jest wiersz `(lek, dzisiejsza data, pora)`
z `taken = true`". Kliknięcie robi jeden atomowy upsert
(`ON CONFLICT … DO UPDATE SET taken = NOT taken`). Nowy dzień = brak wiersza = odznaczone.
Listę „Leki na dziś" na stronie Dziś włącza i wyłącza `profile.show_meds_on_today`
(Profil → Zdrowie → „Przypominaj na stronie Dziś").

### Nieużywane tabele (dane zostają)

Redesign usunął z interfejsu zakładki **Aktywność**, **Kalendarz** i **Zadania** (to-do).
Ich tabele i dane **zostały w bazie nietknięte** — żadna migracja ich nie usuwa:

| Była zakładka | Tabele |
| ------------- | ------ |
| Aktywność | `activity_days`, `workouts` |
| Kalendarz | `events` |
| Zadania   | `todos` |

Aplikacja ich nie czyta ani nie zapisuje, ale trafiają do eksportu JSON (Profil → Dane →
„Pobierz eksport (JSON)"), więc w każdej chwili można je wyeksportować. Usunięcie tych
tabel to świadoma decyzja na później — osobna migracja i kopia zapasowa przed nią.

## Logowanie

MyMind ma **jedno konto**.

- **Pierwsze konto** zakłada się samo przy starcie serwera, jeśli tabela `users` jest
  pusta — z `MYMIND_USERNAME` i `MYMIND_PASSWORD`. Gdy konto już istnieje, te zmienne są
  ignorowane (hasło zmieniasz w Profilu albo skryptem niżej).
- **Hasła:** argon2id (19 MiB, 2 przebiegi). W bazie tylko hash.
- **Sesje:** w ciasteczku `mymind_session` jest losowy token (32 bajty), w bazie tylko
  jego SHA-256. Ciasteczko jest `httpOnly`, `sameSite=lax`, a `secure` — gdy żądanie
  przyszło po HTTPS (nagłówek `X-Forwarded-Proto` z reverse proxy; wymuszenie:
  `MYMIND_SECURE_COOKIES=true|false`).
  - „Zapamiętaj to urządzenie" — sesja ważna 30 dni,
  - bez tego — ciasteczko sesji przeglądarki, a w bazie wygasa po 24 h bezczynności.
- **Blokada:** 5 nieudanych prób w ciągu 15 minut → logowanie zablokowane na 15 minut
  (globalnie — to jedno konto). Liczone z tabeli `login_attempts`.
- **Ochrona tras:** [`src/middleware.ts`](src/middleware.ts) sprawdza tylko, czy ciasteczko
  jest (middleware działa w edge, gdzie nie ma sterownika Postgresa) i bez niego
  przekierowuje na `/login`. Pełna walidacja sesji w bazie dzieje się w `requireUser()`
  ([`src/lib/auth/server.ts`](src/lib/auth/server.ts)) — w layoucie chronionej części, na
  każdej stronie, w eksporcie i na początku **każdej** server action.
- **Klucze dostępu (passkey)** — na razie nie ma.

### Nie pamiętam hasła / zablokowałem się

```bash
docker exec -it mymind npm run reset-password
```

Skrypt pyta o login (Enter = obecny) i dwa razy o nowe hasło, potem **wylogowuje
wszystkie urządzenia** i zeruje blokadę. Działa też bez terminala (kolejne linie ze stdin)
i przez `kubectl exec -it … -- npm run reset-password`. Jeśli kont nie ma — zakłada nowe.

## Uruchomienie w trybie deweloperskim

```bash
npm install
```

```bash
docker compose up -d db
```

```bash
npm run dev
```

Aplikacja stoi na http://localhost:3000. Przy starcie serwer sam stosuje migracje
i zakłada konto z `.env`. **Lokalnie pracuj na kopii bazy**, nie na prawdziwej — ustaw w
`.env` np. `DATABASE_URL=postgres://mymind:mymind@localhost:5432/mymind_test`
(kopię zrobisz skryptami niżej). Wzór: [`.env.example`](.env.example).

| Skrypt                         | Co robi |
| ------------------------------ | ------- |
| `npm run dev`                  | Serwer deweloperski |
| `npm run build`                | Build produkcyjny (sprawdza też typy i lint) |
| `npm run typecheck`            | `tsc --noEmit` |
| `npm run lint`                 | ESLint |
| `npm test`                     | Vitest — zakłada od zera bazę `mymind_vitest_test` i na niej testuje logowanie i zadania |
| `npm run db:backup`            | Spójna kopia bazy (`pg_dump -Fc` w kontenerze `mymind-db`) do `data/backups/mymind-RRRRMMDD-GGMM.dump` + sprawdzenie, czy się czyta |
| `npm run db:counts`            | Liczba wierszy w każdej tabeli; `-- --save plik.json` zapisuje, `-- --compare plik.json` porównuje |
| `npm run db:restore-test -- plik.dump [baza_test]` | Odtwarza kopię do bazy testowej (tylko nazwy kończące się na `_test`) |
| `npm run db:verify-migration -- plik.dump` | Próba generalna: kopia → liczby „przed" → migracje → porównanie |
| `npm run db:generate`          | Generuje plik migracji z `src/db/schema.ts` |
| `npm run db:migrate`           | Ręcznie aplikuje migracje (zwykle zbędne — robi to start serwera) |
| `npm run db:studio`            | Drizzle Studio |
| `npm run reset-password`       | Nowe hasło + wylogowanie wszystkich urządzeń |

`data/backups/` i pliki `*.dump` są w `.gitignore` i `.dockerignore` — prawdziwe dane
nie trafiają ani do repo, ani do obrazu.

## Docker na Raspberry Pi

```bash
docker compose up -d --build
```

Wstają dwa kontenery: `mymind` (port 3000) i `mymind-db` (Postgres 17). Aplikacja czeka
na healthcheck bazy, przy starcie stosuje migracje i — jeśli trzeba — zakłada konto.

Dane leżą w wolumenie `mymind-pgdata` i **przetrwają przebudowę obrazów i
`docker compose down`**. Znikają dopiero przy `docker compose down -v` — tej flagi nie
używaj na Pi.

Przed pierwszym startem skopiuj `.env.example` do `.env` i ustaw własne hasło do bazy
oraz `MYMIND_USERNAME` / `MYMIND_PASSWORD`. Uwaga: docker compose interpretuje `$` w `.env`
— znak dolara w haśle zapisz jako `$$` (albo go unikaj).

Obraz nie potrzebuje kompilatora: `pg` to czysty JS, a `@node-rs/argon2` ma gotowe binarki
dla linux-arm64 i linux-x64. Build potrzebuje internetu (npm, fonty), działająca aplikacja nie.

### Strefa czasowa

`docker-compose.yml` ustawia `TZ=Europe/Warsaw`. Od tego zależy, kiedy „dziś" przeskakuje
na nowy dzień (leki, dziennik, strona Dziś).

### Kopia zapasowa

`pg_dump` robi spójną kopię działającej bazy — nie trzeba niczego zatrzymywać:

```bash
docker compose exec -T db pg_dump -U mymind -d mymind --format=custom > mymind-backup.dump
```

Na maszynie z Node.js to samo robi `npm run db:backup`. Odtwarzanie krok po kroku
(bez kasowania obecnej bazy) jest w [WDROZENIE.md](WDROZENIE.md#plan-b-przywrocenie-kopii).

## Migracje

Schemat: [`src/db/schema.ts`](src/db/schema.ts). Zasady, których się trzymamy:

1. **Tylko migracje addytywne**: nowe tabele, nowe kolumny z wartością domyślną albo
   nullable. Żadnych `DROP`, `DELETE`, zmian typów ani przebudów tabel.
2. Tylko `npm run db:generate` + migracje przy starcie. **Nigdy** `drizzle-kit push` ani `drop`.
3. Każdy wygenerowany `.sql` czytasz przed uruchomieniem.
4. Najpierw próba na kopii: `npm run db:verify-migration -- data/backups/<kopia>.dump`.

[`src/instrumentation.ts`](src/instrumentation.ts) stosuje brakujące migracje raz przy
starcie serwera (z ponawianiem połączenia i `pg_advisory_lock`), a Next czeka z obsługą
żądań, aż skończy. Pliki z `./drizzle` muszą być w repo i w obrazie.

| Migracja | Zawartość |
| -------- | --------- |
| `0000_cloudy_living_lightning` | schemat v1 |
| `0001_redesign_additive` | tabele `users`, `sessions`, `login_attempts`; kolumny `notes.tags`, `projects.color`, `project_tasks.position` i `done_at`, `profile.show_meds_on_today` |

## Architektura

```
src/
  middleware.ts          bez ciasteczka sesji → /login
  instrumentation.ts     start serwera: migracje + pierwsze konto
  app/
    layout.tsx           <html lang="pl">, fonty, style globalne
    tokens.css           kolory i promienie (jedyne miejsce z kolorami)
    ui.css               przyciski, pola, komunikaty, zakreślacz .mk
    globals.css          baza, panel boczny, nagłówki stron, arkusze, toast
    login/               ekran logowania (publiczny)
    (app)/               chroniona część — layout woła requireUser()
      layout.tsx         panel boczny + toast
      page.tsx           Dziś (+ capture-form, meds-today, today-actions)
      notatki/ dziennik/ projekty/ profil/ szukaj/
        page.tsx         Server Component: czyta dane, składa widok
        actions.ts       'use server' — każda akcja zaczyna od requireUser()
        *.tsx            Client Components (formularze, listy)
        *.css            style tego ekranu
  components/            sidebar, toast, nagłówek ekranu, ikony z makiet
  db/                    schema, pula `pg`, migracje, zakładanie pierwszego konta
  lib/
    auth/                logowanie: core.ts (bez Next.js, testowane), server.ts (ciasteczka)
    data/                odczyty z bazy wspólne dla ekranów
    tasks.ts             zadania w projektach (testowane)
    projects.ts          kolory, inicjały, następny krok, postęp
    format.ts            daty i liczby po polsku, odmiana liczebników
    date.ts              daty lokalne 'YYYY-MM-DD'
scripts/                 kopie, liczniki wierszy, próba migracji, reset hasła
tests/                   Vitest (baza mymind_vitest_test)
```

Server Actions zwracają mały stan `{ status, message, at }`; formularze trzymają wpisane
wartości w stanie Reacta, więc błąd walidacji niczego nie kasuje. Przełączniki (zadanie,
lek, status projektu) używają `useOptimistic` — klik działa od razu, zapis idzie w tle.

### Nowa sekcja

1. Tabela w `src/db/schema.ts` → `npm run db:generate` → przeczytaj `.sql` → próba na kopii.
2. Katalog `src/app/(app)/<sekcja>/` z `page.tsx` (`export const dynamic = 'force-dynamic'`,
   `await requireUser()`), `actions.ts` (`'use server'`, `await requireUser()` w każdej akcji)
   i własnym `.css`.
3. Wpis w `SECTIONS` w [`src/components/sidebar.tsx`](src/components/sidebar.tsx).
4. Jeśli dane mają być w eksporcie — dopisz tabelę w
   [`src/app/(app)/profil/eksport/route.ts`](src/app/(app)/profil/eksport/route.ts).

## Design

Makiety: `design/redesign/*.dc.html` (Claude Design), tokeny opisane w
`design/redesign/README.md`. Tokeny siedzą jako zmienne CSS w
[`src/app/tokens.css`](src/app/tokens.css).

Dostępność: prawdziwe `<button>` i `<label>`, widoczny focus (`:focus-visible`),
`aria-label` przy przyciskach z samą ikoną, `aria-pressed` / `aria-current` przy
przełącznikach i nawigacji, kontrast tekstu min. 4.5:1, „Przejdź do treści",
`prefers-reduced-motion` wyłącza animacje.

Świadome odstępstwa od makiet:

- brak przycisku „Użyj klucza dostępu" i sekcji „Klucze dostępu" (passkey później),
- Profil → Dane pokazuje PostgreSQL zamiast pliku SQLite; „Zrób kopię teraz" zastępuje
  instrukcja `npm run db:backup` (kontener aplikacji nie ma `pg_dump`),
- dane, których makiety nie przewidziały, zostały: nastrój we wpisach, waga, wzrost,
  data urodzenia, PESEL, ubezpieczenie, termin i wiele linków projektu, nieaktywne leki,
- dziennik ma strzałki do zmiany miesiąca, projekty — formularz tworzenia i edycji.
