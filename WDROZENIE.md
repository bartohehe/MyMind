# Wdrożenie redesignu na serwer (Raspberry Pi, Docker Compose)

Ta wersja dodaje logowanie i jedną migrację (`0001_redesign_additive`). Migracja jest
**wyłącznie addytywna**: tworzy 3 nowe tabele i dodaje 5 kolumn z wartościami domyślnymi.
Niczego nie usuwa ani nie przepisuje. Mimo to: **najpierw kopia, potem podmiana obrazu.**

Polecenia zakładają katalog z repo na Pi (tam, gdzie leży `docker-compose.yml`) i
użytkownika bazy `mymind`. Jeśli w `.env` masz inne `POSTGRES_USER` / `POSTGRES_DB`,
podmień je w poleceniach.

---

## 1. Kopia bazy — PRZED czymkolwiek innym

```bash
mkdir -p backups
```

```bash
docker compose exec -T db pg_dump -U mymind -d mymind --format=custom > backups/mymind-przed-redesignem-$(date +%Y%m%d-%H%M).dump
```

Sprawdź, że kopia nie jest pusta i że Postgres potrafi ją przeczytać:

```bash
ls -lh backups/
```

```bash
docker compose exec -T db pg_restore --list < backups/mymind-przed-redesignem-*.dump | grep -c "TABLE DATA"
```

Powinno wyjść `11` (tyle tabel ma wersja sprzed redesignu).

**Skopiuj plik poza Pi** (na komputer albo NAS). Kopia na tej samej karcie SD co baza
to nie jest kopia.

Zapisz liczby wierszy „przed":

```bash
docker compose exec -T db psql -U mymind -d mymind -At -c "SELECT 'activity_days', count(*) FROM activity_days UNION ALL SELECT 'events', count(*) FROM events UNION ALL SELECT 'journal_entries', count(*) FROM journal_entries UNION ALL SELECT 'medication_logs', count(*) FROM medication_logs UNION ALL SELECT 'medications', count(*) FROM medications UNION ALL SELECT 'notes', count(*) FROM notes UNION ALL SELECT 'profile', count(*) FROM profile UNION ALL SELECT 'project_tasks', count(*) FROM project_tasks UNION ALL SELECT 'projects', count(*) FROM projects UNION ALL SELECT 'todos', count(*) FROM todos UNION ALL SELECT 'workouts', count(*) FROM workouts" > backups/counts-przed.txt
```

### (Zalecane) Próba generalna na komputerze

Na komputerze z tym repo i lokalnym `mymind-db` (`docker compose up -d db`) wrzuć kopię
do `data/backups/` i uruchom:

```bash
npm run db:verify-migration -- data/backups/mymind-przed-redesignem-RRRRMMDD-GGMM.dump
```

Skrypt odtwarza kopię do bazy `mymind_verify_test`, zapisuje liczby wierszy, stosuje
migracje i porównuje. Musi skończyć się linią `✓ Migracja na kopii przeszła, dane nietknięte.`
Jeśli nie — **zatrzymaj się**, nie wdrażaj.

Możesz też obejrzeć swoje prawdziwe dane w nowym interfejsie, wciąż na kopii: w `.env`
ustaw `DATABASE_URL=postgres://mymind:mymind@localhost:5432/mymind_verify_test` i uruchom
`npm run dev`.

---

## 2. Dane logowania (secret)

Dopisz do `.env` na Pi:

```bash
MYMIND_USERNAME=bartek
MYMIND_PASSWORD=tu-twoje-haslo
```

- Konto zakłada się **tylko raz** — przy pierwszym starcie, gdy tabela `users` jest pusta.
  Później te zmienne są ignorowane.
- `$` w haśle zapisz jako `$$` (docker compose interpretuje `$` w `.env`) albo go unikaj.
- Ogranicz dostęp do pliku:

```bash
chmod 600 .env
```

- Po pierwszym zalogowaniu możesz zmienić hasło w Profilu i usunąć `MYMIND_PASSWORD` z `.env`.

Nawet gdy zmienne nie zadziałają, nie zablokujesz się: konto założysz albo hasło
ustawisz poleceniem `docker exec -it mymind npm run reset-password` (krok 5).

---

## 3. Zachowaj stary obraz (szybki powrót)

```bash
docker tag mymind:latest mymind:przed-redesignem
```

---

## 4. Nowa wersja

```bash
git fetch
```

```bash
git checkout redesign
```

(albo `git pull` na `main`, jeśli gałąź jest już scalona)

Przebuduj i uruchom **tylko aplikację** — baza i jej wolumen zostają bez zmian:

```bash
docker compose up -d --build mymind
```

Obejrzyj start:

```bash
docker compose logs -f mymind
```

Powinieneś zobaczyć:

```
[db] Migracje aktualne.
[auth] Utworzono konto „bartek" ze zmiennych środowiska.
```

Jeśli zamiast drugiej linii jest `[auth] UWAGA: brak konta…`, przejdź do kroku 5.

---

## 5. Sprawdzenie

1. Liczby wierszy „po" i porównanie z „przed" (nie może być żadnej różnicy):

```bash
docker compose exec -T db psql -U mymind -d mymind -At -c "SELECT 'activity_days', count(*) FROM activity_days UNION ALL SELECT 'events', count(*) FROM events UNION ALL SELECT 'journal_entries', count(*) FROM journal_entries UNION ALL SELECT 'medication_logs', count(*) FROM medication_logs UNION ALL SELECT 'medications', count(*) FROM medications UNION ALL SELECT 'notes', count(*) FROM notes UNION ALL SELECT 'profile', count(*) FROM profile UNION ALL SELECT 'project_tasks', count(*) FROM project_tasks UNION ALL SELECT 'projects', count(*) FROM projects UNION ALL SELECT 'todos', count(*) FROM todos UNION ALL SELECT 'workouts', count(*) FROM workouts" > backups/counts-po.txt
```

```bash
diff backups/counts-przed.txt backups/counts-po.txt && echo "Liczby wierszy bez zmian"
```

2. Otwórz `http://<adres-pi>:3000` → przekierowanie na `/login` → zaloguj się.
3. Przejrzyj Notatki, Dziennik, Projekty i Profil → Leki: stare dane powinny być na miejscu.
4. Jeśli logowanie nie działa (np. literówka w haśle w `.env`):

```bash
docker exec -it mymind npm run reset-password
```

### HTTPS

Jeśli MyMind stoi za reverse proxy z HTTPS, proxy powinno wysyłać `X-Forwarded-Proto: https`
— wtedy ciasteczko sesji dostaje flagę `secure` samo. Po zwykłym HTTP w sieci domowej
flaga jest wyłączona (inaczej przeglądarka nie odesłałaby ciasteczka). Wymuszenie:
`MYMIND_SECURE_COOKIES=true` w `docker-compose.yml`.

---

## Plan A: powrót do starej wersji (dane w porządku, nie podoba się / coś nie działa)

Migracja była addytywna, więc **stara wersja działa na nowej bazie** bez odtwarzania
czegokolwiek: nie zna nowych kolumn i tabel, więc ich nie dotyka, a jej migrator
widzi, że ma wszystko.

```bash
docker tag mymind:przed-redesignem mymind:latest
```

```bash
docker compose up -d --no-build mymind
```

Stara wersja nie ma logowania — jak przed wdrożeniem.

## Plan B: przywrócenie kopii

Tylko gdy dane naprawdę ucierpiały. Ten sposób **niczego nie kasuje**: odtwarza kopię do
nowej bazy, a obecną odkłada pod inną nazwą.

1. Zatrzymaj aplikację (baza działa dalej):

```bash
docker compose stop mymind
```

2. Odtwórz kopię do nowej bazy `mymind_przywrocona`:

```bash
docker compose exec -T db createdb -U mymind mymind_przywrocona
```

```bash
docker compose exec -T db pg_restore -U mymind -d mymind_przywrocona --no-owner --exit-on-error < backups/mymind-przed-redesignem-RRRRMMDD-GGMM.dump
```

3. Sprawdź liczby wierszy w odtworzonej bazie (to samo zapytanie co wyżej, z
   `-d mymind_przywrocona`) i porównaj z `backups/counts-przed.txt`.

4. Zamień bazy miejscami — stara zostaje jako `mymind_po_redesignie`:

```bash
docker compose exec -T db psql -U mymind -d postgres -c "ALTER DATABASE mymind RENAME TO mymind_po_redesignie" -c "ALTER DATABASE mymind_przywrocona RENAME TO mymind"
```

5. Uruchom **starą** wersję (Plan A, oba polecenia). Odtworzona baza nie ma migracji
   `0001`, więc gdy kiedyś wrócisz do nowej wersji, ta migracja po prostu wykona się
   jeszcze raz — na kopii przetestuj to wcześniej `npm run db:verify-migration`.

`mymind_po_redesignie` usuń dopiero wtedy, gdy będziesz pewien, że nic z niej nie
potrzebujesz (`dropdb` to operacja nieodwracalna).

---

## Kubernetes (jeśli kiedyś)

W repo nie ma manifestów k8s. Odpowiedniki poleceń:

- secret: `kubectl create secret generic mymind-auth --from-literal=MYMIND_USERNAME=bartek --from-literal=MYMIND_PASSWORD='…'`
  i w Deployment `envFrom: [{ secretRef: { name: mymind-auth } }]`,
- kopia: `kubectl exec <pod-postgresa> -- pg_dump -U mymind -d mymind --format=custom > kopia.dump`,
- reset hasła: `kubectl exec -it deploy/mymind -- npm run reset-password`.
