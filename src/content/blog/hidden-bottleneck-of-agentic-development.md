---
title: 'Ukryte wąskie gardło programowania z agentami'
date: '2026-12-07'
category: 'Agent Orchestration'
excerpt: 'Agent napisze nowy kod szybko i tanio. Zmiana złożonego systemu nadal wymaga architektury, wymagań i makiet, a to robi człowiek. Tu leży wąskie gardło.'
published: false
---

<!-- NOTE(intent): first editorial pass on the owner's 32-point dump (raw text: .plan/dumps/2026-12-07-two-article-dumps.md). Engineering points grouped under five theses; business points 26-31 moved to ai-advice-for-business-owners.md. Polish for review, translate to English before publication. -->
<!-- TODO(owner): point 19 (headless UI + Line Icons, icon map as a skill) belongs to a separate design article. Keep it there? -->
<!-- TODO(owner): the closing section on complexity is personal (Indonesia, own unemployment). Keep it, shorten it, or cut it? Rule 2 of authorship says keep only what the reader needs. -->
<!-- TODO(owner): point 13 says context windows may be limited "for political reasons". Without a source it reads as speculation; keep or drop? -->

Agent napisze nowy kod szybko. Zmiana kodu, który już istnieje i jest złożony, idzie mu słabo. Przez cały 2026 rok pisałem z Claude i Codexem na najwyższych planach oprogramowanie dla siebie, firmy i klientów, po 15 latach pracy jako programista. Oto wąskie gardła, na które trafiłem.

## 1. Tworzenie idzie świetnie, modyfikacja słabo

- Nowy kod powstaje szybko. Zmiana złożonego oprogramowania wymaga profesjonalnej architektury.
- Powyżej około 150 punktów (story points) agent przeciąża się poznawczo, jeśli architektura nie jest modułowa i nie wyznacza wyraźnych granic.
- Wraz ze złożonością aplikacji koszt jej zmiany rośnie wykładniczo.
- Pisanie kodu z AI jest tanie, więc kusi, żeby go pisać. Utrzymanie jest drogie.
- Programowanie z AI nadal jest zaskakująco drogie.

## 2. Architektura to praca programisty, nie agenta

- Wymagania aplikacji pisanej przez AI musi zaprojektować programista, bo to on podejmuje decyzje architektoniczne. Inaczej nie ma gwarancji, że da się ją rozwijać.
- Architektura musi wymuszać ponowne użycie komponentów i danych.
- Unikam złożonego oprogramowania jak ognia. Dzielę je na monorepo i niezależne moduły o wąskich granicach i prostym kontrakcie. Używam bibliotek, żeby nie duplikować kodu.
- Tnij wszystko, co zbędne. Planuj dużą wersję, ale zostaw do niej tylko adaptery. Cięcie pozwala porządnie rozdzielić moduły i oszczędza tokeny.
- Im większa aplikacja, tym ważniejszy context engineering. Znasz żarty o niezastąpionych programistach, bo tylko oni wiedzą, jak coś działa? W czasach AI to też może się zdarzyć.
- Vibecoding jest dla tych, którzy nie rozumieją kodu. Dla tych, którzy rozumieją, jest AI-assisted engineering. Proste rozwiązanie napisze każdy; złożone nadal wymaga inżyniera.

## 3. Czas przesunął się na makiety i wymagania

- Odkąd fabryka AI produkuje z taśmy to, co zaplanuję, 35–40% czasu spędzam na wielokrotnym odbieraniu klikalnych makiet. Kolejną część na architekturze i wymaganiach funkcjonalnych do PRD. Na ich podstawie AI buduje plan wdrożenia, który potem wdraża.
- Makiety najlepiej robić od razu w docelowym stacku, np. w JSX, a nie w HTML.
- AI może oceniać własny wynik w trakcie pisania, bez osobnego modelu decyzyjnego, i ten wynik nadaje się wprost do decyzji, np. do wyceny zadań w backlogu.
- Słychać głównie o skopiowanym oprogramowaniu i reverse engineeringu. Napisać program od zera nadal jest trudno: dużo pracy idzie w UX i przepływy użytkownika. Obecne modele projektują dobre landing page, gorzej idzie im UI aplikacji. Zapotrzebowanie na inżynierów UX rośnie.
- Napisanie dobrej aplikacji z AI wymaga więcej pracy niż bez niego, bo wymagania po cichu wzrosły.

## 4. Czasem lepiej planować teraz, a budować później

- Modele są celowo ograniczane. Skoro lepszy model zrealizuje pomysł lepiej, szybciej i taniej, warto teraz rozpisywać i planować pomysły z AI, a z realizacją poczekać.
- Gdyby AI miało tani kontekst 10 razy większy, czytałoby większe projekty.
- Sam przestałem pisać kolejne aplikacje. Czekam na tańsze modele, optymalizuję zużycie tokenów w fabryce i dopracowuję makiety, żeby wydać coś porządnego, a nie slop. Więcej czasu poświęcam komunikacji.

## 5. Pracy dla programistów nie ubędzie

- Wszędzie słychać, że AI nie jest bezpieczne i trzeba zająć się safety, governance, monitoringiem. Dla mnie to brzmi jak dużo pracy dla programistów.
- AI sprawi, że będziemy produkować więcej i bardziej zaawansowanych stron i aplikacji. Praca po prostu się tam przenosi.
- Zachęcam firmy do ambitnych projektów, które wcześniej nie były możliwe. Praca programistów przenosi się na wyższy poziom złożoności.
- Programiści znikną, ale software development zostaje.

## Złożoność to nasz wybór

Zachód, a moje pokolenie szczególnie, idzie w złożoność, bo to ona daje nam pracę. Kraje takie jak Indonezja, gdzie żyje się prościej, pokazują, ile praw i obowiązków sobie dołożyliśmy, żeby mieć co robić albo żeby móc cokolwiek zrobić. Wierzę, że przejdziemy do jeszcze większej złożoności. Każda firma będzie miała własny stack technologiczny. Intranet stanie się dostępny dla mniejszych firm, bo agenci jako pracownicy potrzebują miejsca, w którym działają i się komunikują.
