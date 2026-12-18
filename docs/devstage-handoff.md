# DevStage — handoff: repozycjonowanie, migracja artykułów, runda 2 pytań
Data: 2026-12-16 · Do wklejenia agentom obsługującym strony · Nic nie opublikowano

## Decyzje Pawła (2026-12-16)

- **DevStage = jeden wykonawca.** Profil Pawła: Developer Experience + Backstage. Żadnego języka zespołu. Za DevStage stoi Paweł, z siecią znajomych specjalistów Backstage, których może dobrać do projektu — to nie jest stały zespół i strona nie może tak sugerować.
- **Kupujący:** organizacje 500+; role: Head of Platform, CTO, VP Engineering.
- **Szerzej niż Backstage:** DevEx + Agentic Experience. AX to DevEx, nie wizualny UX — agent nie korzysta z UI, tylko z API, komend i tekstu.
- **Nie wykonawca, tylko rozwiązujący problemy.** W poprzedniej pracy IDP/Backstage ból wyglądał na chaos, brak centralizacji, management nie wiedział, co się dzieje, czasy reakcji były za wolne — ale Paweł był traktowany jako wdrożeniowiec, więc nigdy nie dowiedział się, co klienta naprawdę bolało. Nowa oferta ma zaczynać się od diagnozy, nie od wdrożenia.
- **Teksty DevEx/AX przenosimy na DevStage.** zentala.agency linkuje do nich.
- **Harness engineering też na DevStage (decyzja Pawła 2026-12-18, zmienia wcześniejszy plan podstrony harness na agencji).** Uzasadnienie Pawła: Backstage integruje się z Developer Portalem, a jego naczelne hasło brzmi: **Backstage jest gateway'em dla agentów AI do infrastruktury i do systemu.** Harness jest więc częścią tej samej opowieści, nie osobnym tematem agencji.
- **Wąskie gardło to ludzka uwaga.** Agenci produkują więcej treści i dokumentacji, niż ludzie chcą czytać; ambicja rośnie, bo produkcja jest tania, a czytanie nie.

## Najważniejszy nowy wątek: feedback na fragment, nie odpowiedź tekstowa

Paweł, to, co opisałeś jako irytację, to gotowy artykuł — i to Twój, bo masz już wszystkie klocki w repo:

- `point-dont-describe-deixis.md` — „wskaż, nie opisuj”: klik w element 3D daje agentowi stabilny identyfikator zamiast słownego opisu. W notatkach do tego tekstu sam zapisałeś kandydujące demo: adnotacje dokumentów z kotwicami cytatowymi.
- `the-context-ladder.md` — agent ma dawkować kontekst, bo wąskim gardłem jest to, ile człowiek przyjmie.
- `confidence-and-story-points-as-throttle.md` — liczby decydują, co agent robi sam, a co wraca do człowieka.

Brakuje czwartego klocka, który dziś nazwałeś: **review tekstu na poziomie fragmentu**. Kod ma diffy i inline comments, więc review kodu Cię nie boli. Tekst od agenta nie ma nic — dostajesz ścianę, część dobra, część zła, i musisz prozą opisywać, która część jest która. To jest dokładnie deixis, tylko w tekście.

Propozycja wzorca (robocza nazwa: **Review, Don't Reply**):
- Zaznaczasz fragment, klikasz reakcję, nie piszesz zdania.
- Zestaw reakcji do zaprojektowania z Tobą, np.: ✅ zostaw/zablokuj · ✂️ wytnij · 🔁 przepisz · 📌 do artykułu · ❓ niejasne/udowodnij · ⚠️ błędne/ryzykowne · ➕ rozwiń · 🎯 trafna teza.
- Agent zmienia **tylko oznaczone fragmenty**; zablokowane są nietykalne. Zwraca diff na poziomie fragmentów i krótkie podsumowanie liczbowe („3 przyjęte, 2 przepisane, 1 usunięty”), a nie nową ścianę tekstu.
- Kotwice muszą przeżyć edycję (jak orphaned targets w artykule o deixis): stabilne ID fragmentu + cytat, nie numer linii.

To jest jednocześnie: artykuł filarowy, demo, które możesz zbudować, i usługa („projektujemy powierzchnie review dla zespołów człowiek–agent”), której nie ma żaden konkurent od Backstage.

## Mapa migracji artykułów (repo zentala.agency, `src/content/blog`, stan 2026-12-16)

35 artykułów + 2 sidecary LinkedIn. Kategorie: DevEx 20, Harness 5, Agent Orchestration 4, Innovation 3, IA 1, Knowledge 1, WebDev 1. Opublikowanych: 7. Reszta to szkice, część to notatki/outline'y po polsku, nie gotowe teksty.

Zasada podziału: jeśli czytelnikiem jest Head of Platform/CTO kupujący platformę i DevEx → **DevStage** (kanoniczny adres tam, agencja linkuje). Jeśli czytelnikiem jest właściciel firmy kupujący innowacje/fabrykę AI → **agencja**. Harness = dowód kompetencji na agencji, DevStage linkuje wybrane teksty jako „z mojego własnego harnessu”.

### A. DevStage — filary, rozwinąć i publikować najpierw
1. `one-interface-two-audiences-human-and-agentic.md` (715w, szkic) — teza AX. Uwaga redakcyjna: ciało tekstu nadal argumentuje trzy audytoria, TODO w pliku mówi przepisać na dwa. To jest artykuł-manifest DevStage.
2. `point-dont-describe-deixis.md` (560w, outline PL) — rozwinąć o fragment-feedback dla tekstu (powyżej). Najbardziej oryginalny materiał.
3. `the-context-ladder.md` (453w, outline PL) — obciążenie poznawcze, drabina kontekstu. Połączyć z wątkiem review albo jako część 2 cyklu.
4. `autonomous-agents-on-backstage.md` (1721w) — IDP jako brakujące ogniwo dla agentów; najbliżej kupującego 500+.
5. `documentation-as-substrate.md` (1995w) — dokumentacja dla ludzi i agentów.
6. `async-continous-onboarding-on-demand.md` (1815w) — onboarding jako wzorzec DevEx. Poprawić literówkę w slugu (`continous`).
7. `how-to-deal-with-resistance-when-implementing-dev-portal.mdx` (873w, opublikowany) — adopcja/change management. Przenieść z przekierowaniem.
8. `kickart-backstage-implementation.md` (727w, opublikowany) — praktyczny Backstage. Poprawić slug (`kickart` → `kickstart`) z przekierowaniem ze starego.
9. `devex-purpose.md` (1137w, opublikowany, 2024) — generyczny; zaktualizować pod tezę dwóch użytkowników albo wchłonąć do artykułu-manifestu.

### B. DevStage — praktyka AX / labs (publikować po filarach)
- `agent-native-how-a-company-processes-data.md` (1374w) — „four doors”: button, agent tool, HTTP, MCP.
- `confidence-and-story-points-as-throttle.md` (1242w) — bramki autonomii, governance review.
- `bang-commands-zero-token-cli-for-agents.md` (1432w) — CLI jako interfejs agenta.
- `markdown-and-mdx-as-the-substrate.md` (356w) + `no-more-localhost-3000.md` (384w) — krótkie; połączyć w jeden tekst o adresowaniu dla dwóch audytoriów albo rozwinąć.
- `agents-leave-feedback-about-their-tooling.md` (127w) — notatka; rozwinąć, bo to lustro fragment-feedbacku (agent ocenia narzędzia, człowiek ocenia agenta).
- `autogeneration-agent-writes-its-own-environment.md` (474w), `shaking-the-idea-tree.md` (218w) — krótkie eseje, rozwinąć albo połączyć.
- `hidden-bottleneck-of-agentic-development.md` (786w, PL) — wąskie gardło; wersja EN na DevStage, PL może zostać na agencji.
- `i-start-from-the-prototype.md` (1872w) — granica DevStage/agencja; propozycja: DevStage (bottleneck = projektowanie interfejsu), agencja linkuje.

### C. Harness engineering — też DevStage (decyzja 2026-12-18; wcześniej planowana podstrona agencji)
- `software-factory-tour.mdx` (3144w), `software-factory-is-an-automated-sdlc.md` (648w)
- `filesystem-is-your-agents-interface.md` (834w), `self-executing-instructions.md` (1337w, opublikowany — nie ruszać adresu bez przekierowania)
- `repeatable-data-structures-agents-generate.md` (646w), `backlog-as-a-self-improvement-structure.md` (795w)
- `the-personal-knowledge-base-system.md` (165w) — notatka, rozwinąć w ramach harnessu.
- **Duplikat do połączenia:** `file-based-lease-for-parallel-agents.md` (2153w) + `the-lease-one-writer-at-a-time.md` (2188w) + `parallel-agents-in-one-repo.md` (129w) — trzy teksty o tym samym; jeden kanoniczny, reszta archiwum/redirect. Sidecar `_file-based-lease-for-parallel-agents.li.md` to wersja LinkedIn.

### D. Agencja — innowacje i reszta (zostaje)
- `ai-advice-for-business-owners.md`, `do-you-want-your-own-ai-factory.md` — oferta agencji.
- `future-of-agentic-ai-automation.md` (opublikowany, 2024, generyczny i automation-first) — zaktualizować albo zarchiwizować, bo przeczy creation-first.
- `polymorphic-links-knowledge-graph.md` — techniczny; harness albo archiwum.
- `ia.md` (6444w, opublikowany e-book o information architecture) — korzenie UX Pawła; decyzja: zostaje na agencji jako dowód, DevStage może linkować.
- `static-webistes-no-time.md` (2023, literówka w slugu) — archiwum.

## Instrukcje dla agentów obsługujących strony (handoff)

DevStage:
1. Usunąć język zespołu: „Backstage Specialists”, „Get Your DevEx Team”, „5 specialists”, „we” jako zespół. Zastąpić profilem Pawła w pierwszej osobie; sieć specjalistów tylko jako „I bring in trusted Backstage specialists when a project needs them”.
2. Nagłówek pod kupującego 500+ i tezę dwóch użytkowników (człowiek + agent); Backstage jako specjalizacja i narzędzie, nie cała tożsamość. Usługa „AI Chat” do usunięcia albo przepisania na integrację agentów z portalem (MCP, katalog, golden paths) — nie chatbot.
3. Dodać sekcję artykułów; przenieść teksty z grup A i B, kanoniczne adresy na devstage.io.
4. Oferta zaczyna się od diagnozy (DevEx/AX audit, review workflow), wdrożenie Backstage jako jeden z etapów, nie punkt startu.

zentala.agency:
5. Usunąć przeniesione teksty z bloga, zostawić przekierowania na devstage.io dla opublikowanych (punkty A7–A9) i stronę/link sekcji „Developer & Agentic Experience → DevStage”.
6. Harness engineering też przechodzi na DevStage (grupa C); na agencji zostaje tylko link, bez osobnej podstrony harness.
7. Nic nie publikować bez akceptacji Pawła; szkice zostają szkicami do czasu redakcji.

## Pytania do Pawła — runda 2 (kreatywna, odpowiedz głosowo)

Fragment-feedback (projektujemy razem):
1. Jaki zestaw reakcji klikasz najczęściej w głowie, czytając output agenta? Moja propozycja wyżej — co byś dodał, co usunął, co znaczy dla Ciebie każda ikona?
2. Czy agent po Twoich reakcjach ma poprawiać od razu, czy najpierw pokazać plan poprawek do jednego kliknięcia „tak”?
3. Co agentowi wolno zmienić bez pytania, a czego nie wolno ruszyć nigdy (np. zablokowane fragmenty, liczby, cytaty, decyzje)?
4. Gdzie jeszcze „wskaż, nie opisuj” by Ci pomogło: slajdy, maile, kod, projekty graficzne, dane? Wymyśl zastosowania, których nie ma w artykule o 3D.

Diagnoza zamiast wdrożenia (surowiec na ofertę i artykuł):
5. Gdybyś dziś wchodził do tamtej organizacji 500+ od nowa: jakie 5 pytań zadałbyś managementowi, zanim ktokolwiek dotknie Backstage?
6. Po czym poznasz w pierwszym tygodniu, że problemem jest chaos/brak centralizacji, a nie technologia? Jakie objawy liczysz, co mierzysz?
7. Kiedy odradziłbyś Backstage organizacji 500+? Co zamiast tego?
8. Pierwszy przypadek użycia agentów w portalu deweloperskim, który ma sens biznesowy, a nie jest chatbotem — co by to było?

DevEx/AX — tezy do rozwinięcia:
9. Onboarding: co deweloper w organizacji 500+ powinien móc zrobić pierwszego dnia sam, bez pytania człowieka? A co agent pierwszego dnia?
10. Dokumentacja: kto jest jej właścicielem, gdy czyta ją głównie agent? Czy człowiek powinien pisać dokumentację, czy tylko zatwierdzać fragmentami?
11. Jaką jedną metrykę DevEx pokazałbyś CTO co miesiąc, żeby wiedział, czy platforma działa? A jaką metrykę obciążenia poznawczego?
12. Wymyśl nazwę dla tego, co robisz, lepszą niż „DevEx consultant”: jak ma się nazywać rola człowieka, który projektuje doświadczenie deweloperów i agentów?

## Review artykułów DevEx/AX — co przenieść i co poprawić (2026-12-18)

Przeglądane na branchu `dev` repo zentala.agency. Wniosek ogólny: tak, nad tekstami trzeba popracować. Tylko 4 z 24 tekstów DevEx/Agent Orchestration są opublikowane; większość szkiców to albo pełne teksty bez źródeł do statystyk, albo notatki/outline'y po polsku z „coming soon”. Żaden nie jest gotowy do przeniesienia 1:1 bez redakcji.

### Przenieść na DevStage — najpierw te (pełne teksty, najbliżej kupującego 500+)
| Plik | Stan | Co poprawić przed publikacją |
|---|---|---|
| `autonomous-agents-on-backstage.md` | szkic, 1721w, pełny | Zweryfikować i podlinkować każdą statystykę (MCP 1200→9400, Roadie 100:1, Copilot PR, Cursor ARR) — dziś zero linków źródłowych. Dodać rekomendację Red Hat Developer Portal zamiast gołego Backstage (stanowisko Pawła). Dodać własny głos: czego nie dowiedziałeś się jako wdrożeniowiec. |
| `async-continous-onboarding-on-demand.md` | szkic, 1815w, pełny | Poprawić slug (`continous`). Zweryfikować/podlinkować DORA, McKinsey, DX Core 4, Copilot 46%/61%. Skrócić przegląd literatury, dodać przykład z praktyki i sekcję „co mierzyć w 90 dni”. |
| `documentation-as-substrate.md` | szkic, 1995w, pełny | Najdłuższy; przyciąć roadmapę 2026–2028 do konkretów, dodać źródła, połączyć z wątkiem gatekeeperów tylko anonimowo (silosy blokują wiedzę) — bez identyfikowania klienta, za zgodą Pawła. |
| `how-to-deal-with-resistance-when-implementing-dev-portal.mdx` | opublikowany, 873w | Przenieść z przekierowaniem. Rozwinąć: dziś głównie summary; dodać mechanizm adopcji i anonimową tezę o gatekeepingu jako ryzyku wdrożenia. |
| `kickart-backstage-implementation.md` | opublikowany, 727w | Poprawić slug (`kickart`→`kickstart`) z przekierowaniem; brakuje kroku 4 w numeracji. Dodać: kiedy Red Hat Developer Portal zamiast własnego Backstage, koszty utrzymania, kryteria stopu. |
| `devex-purpose.md` | opublikowany, 1137w, 2024 | Generyczny, bez źródeł, brzmi jak każdy blog DevEx. Albo gruntowna aktualizacja pod tezę dwóch użytkowników, albo wchłonąć do manifestu i przekierować. Nie przenosić w obecnej formie jako filaru. |

### Przenieść na DevStage — manifest i AX (oryginalne, ale niedokończone)
| Plik | Stan | Co poprawić |
|---|---|---|
| `one-interface-two-audiences-human-and-agentic.md` | szkic, 715w | TODO w pliku: ciało argumentuje trzy audytoria, tytuł mówi dwie. Przepisać na dwie, usunąć „coming soon”, to ma być manifest DevStage. |
| `point-dont-describe-deixis.md` | outline PL, 560w | Napisać właściwy artykuł EN z outline'u; dodać fragment-feedback dla tekstu; demo meblarza jako dowód. |
| `the-context-ladder.md` | outline PL, 453w | Napisać artykuł EN; połączyć z obciążeniem poznawczym i review outputu agentów. |
| `agent-native-how-a-company-processes-data.md` | szkic PL/EN, 1374w | Ujednolicić język na EN, usunąć wewnętrzne notatki („moja firma administracyjna”), zostawić framework four doors. |
| `confidence-and-story-points-as-throttle.md` | szkic, 1242w, pełny | Dobry mechanizm; dodać przykład liczbowy z praktyki i związek z bramkami akceptacji w organizacji 500+. |
| `bang-commands-zero-token-cli-for-agents.md` | szkic, 1432w, pełny | Bardziej harness niż oferta; DevStage jako labs albo agencja/harness z linkiem. Decyzja przy migracji, nie blokuje. |
| `hidden-bottleneck-of-agentic-development.md` | szkic PL, 786w | Wersja EN na DevStage; teza zgodna z wąskim gardłem uwagi. |
| `i-start-from-the-prototype.md` | szkic, 1872w, pełny | Granica DevStage/agencja; propozycja DevStage, agencja linkuje. |

### Nie przenosić osobno — połączyć, rozwinąć albo zostawić w harnessie
- Notatki „coming soon” (127–384w): `agents-leave-feedback-about-their-tooling.md`, `parallel-agents-in-one-repo.md`, `shaking-the-idea-tree.md`, `the-personal-knowledge-base-system.md`, `no-more-localhost-3000.md`, `markdown-and-mdx-as-the-substrate.md`, `autogeneration-agent-writes-its-own-environment.md` — to zalążki, nie artykuły. Rozwinąć w ramach cykli albo połączyć; nie publikować jako osobnych tekstów.
- Harness (też na DevStage, decyzja 2026-12-18): `file-based-lease-for-parallel-agents.md` + `the-lease-one-writer-at-a-time.md` (duplikat, połączyć w jeden), `self-executing-instructions.md` (opublikowany — przenieść tylko z przekierowaniem ze starego adresu).

### Zasady redakcyjne przy migracji
1. Każda statystyka: źródło + link + data, albo usunąć. Dziś prawie wszystkie teksty mają zero linków źródłowych.
2. Każdy artykuł: jeden czytelnik (Head of Platform/CTO/VP Eng), jedna teza, jeden mechanizm, jeden następny krok do Pawła.
3. Historia gatekeeperów: tylko anonimowo jako teza o silosach, nic identyfikującego klienta ani ludzi, tylko za wyraźną zgodą Pawła — Paweł obawia się, że publikacja mogłaby zaszkodzić zatrudnieniu.
4. Stanowisko Pawła: doradza Red Hat Developer Portal zamiast gołego Backstage — wpisać do tekstów o wdrożeniu IDP.
5. Nic nie publikować bez akceptacji Pawła; szkice zostają szkicami.

## Odpowiedzi Pawła (2026-12-18) — surowiec do artykułów

- **Gateway:** przez Backstage agent eksploruje katalog entities (nie ma w firmie innego centralnego katalogu), używa software templates i stawia repo na ich podstawie, czyta TechDocs, odkrywa API i integracje, może feedbackować repozytorium oceniając je względem standardów. Im większa firma i więcej mikroserwisów, tym większe znaczenie; agent przeszukuje katalog w poszukiwaniu bibliotek, żeby nie duplikować pracy.
- **Agenci w portalu ≠ agenci korzystający z portalu.** To dwie różne rzeczy. Podobno agenci korzystają z portalu dużo więcej niż ludzie; agent stale sprawdza, co jest dostępne, jakie narzędzia, jak łączyć się z API — daje mu to połączenie z istniejącą infrastrukturą i unikanie duplikacji.
- **Uprawnienia:** człowiek decyduje, co agentowi wolno; organizacja definiuje to w politykach Backstage. Domyślnie Paweł dałby agentowi głównie read-only oraz generowanie z software templates, bez akcji destruktywnych. Właścicielem jest zawsze człowiek albo zespół; agenci nie pracują autonomicznie, człowiek odbiera pracę.
- **Red Hat Developer Portal:** dużo bardziej rozwinięty i dopracowany, lepszy design i UX, dużo mniej pracy, żeby zrobić z tego coś wartościowego.
- **Kolejność startu:** podpiąć entities do katalogu → autoryzacja i użytkownicy → software templates → przejrzeć gotowe wtyczki i skonfigurować je pod infrastrukturę → dopiero po wyeksplorowaniu gotowych wtyczek rozbudowa, customizacja, integracja.
- **Test onboardingu:** nowy deweloper dostaje tylko dostęp do portalu i zadanie — czy znajdzie infrastrukturę, dokumentację i sposób uzyskania dostępu, czy sam się onboarduje przez Backstage? Agent tworzący projekt musi wiedzieć, jaki software template użyć, jakie gotowe moduły są w katalogu, pobrać ich dokumentację i wiedzieć, z jakimi API się połączyć.
- **Harness:** projektowany pod solo dev; Paweł nie wie jeszcze, co przenosi się do organizacji 500+, musi się zastanowić. Nie twierdzić w tekstach, że harness jest gotowy dla enterprise.
- **Lease:** nie naprawia jednej awarii, zapobiega chaosowi równoległej pracy agentów na jednym komputerze: wzajemne edytowanie plików i konflikty, commitowanie cudzej niedokończonej pracy, niejasność co do którego brancha commitować, testy psujące się, bo inny agent w tym samym czasie tymczasowo zepsuł aplikację.
- **Confidence throttle:** cztery progi pewności; tylko czwarty (najwyższy) poziom agent może wdrażać sam, do maksimum 3 story pointów; przy stabilniejszych systemach limit niższy. Tak agent robi self-improvement: samodzielnie wprowadza poprawki, co do których jest pewny i które są relatywnie proste.
- **Pierwszy artykuł na DevStage:** gateway — szkic `docs/devstage-articles/backstage-agentic-gateway.draft.md` w PR #6, do akceptacji Pawła.
- **Fragment-feedback:** Paweł nie kojarzy tego wątku z pracą nad artykułami i uważa, że coś pomieszałem. Nie wracać do tego w tym kontekście.
