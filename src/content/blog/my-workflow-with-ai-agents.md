---
title: 'Mój flow pracy z agentami AI: od głosówki na spacerze do artykułu'
date: '2026-12-18'
category: 'Innovation'
excerpt: 'Wszystkie te artykuły są pisane za pomocą AI, ale wszystkie pomysły są moje. Tak wygląda system: głosówka, punkty, artykuł — i nic nie ginie.'
published: false
---

<!-- NOTE(intent): Polish draft from owner dictation 2026-12-18. Verify tool names (T3, Agentation) and security details before publishing; do not publish network details that compromise security. -->

Wszystkie te artykuły są pisane za pomocą AI. Wszystkie pomysły są moje.

Opłaca się dzielić swoimi pomysłami i prosić AI, żeby je rafinowała, walidowała, zrobiła research i przygotowała szkice. Dokładnie tak robię.

## Strumień świadomości, zapisany

Mój flow zaczyna się od głosówki. Dyktuję bezpośrednio do agenta, kiedy chodzę po mieście, po centrum handlowym, wychodzę na kawę. Strumień świadomości jest zapisany, agent pomaga go porządkować i weryfikować, a ja dopiero później dopracowuję tekst przed komputerem.

Z człowieka, który spędzał przed komputerem dwanaście godzin dziennie, stałem się człowiekiem, który spędza przed nim sześć godzin — i kolejne cztery z telefonem, nawet nie patrząc w niego, tylko dyktując.

## Architektura sidecarów: trzy levele

Żeby nic nie ginęło, każdy artykuł ma trzy warstwy:

1. **Głosówka** zapisana do pliku tak, jak leci. Surowy materiał, nigdy nie tracony.
2. **Punkty** — agent rozpisuje głosówkę na tezy. Edytuję je i rozwijam; na punktach widzę, ile jest wartościowego, merytorycznego contentu.
3. **Artykuł** — na podstawie punktów agent pisze szkic, a na końcu pracujemy nad poprawą tekstu.

Kolejne głosówki dokładają się do tego samego tematu i rewidują artykuł. Za rok lepszy model napisze z tego lepszy tekst, bo surowiec został.

## Infrastruktura, która pozwala pracować z telefonu

Agenci działają na moich maszynach, a ja łączę się z nimi przez własny VPN i wewnętrzny DNS. Usługi wystawiam jako strony internetowe pod własnymi domenami, więc zamiast bloków tekstu dostaję aplikacje, które mogę otworzyć na telefonie, wyklikać i dać feedback wprost na interfejsie.

Filozofia jest prosta: agent od razu tworzy makietę jako aplikację webową w docelowym stacku technologicznym, dzięki czemu nie duplikujemy komponentów. Tekst w Markdownie jest prosty do edycji dla agenta, więc warstwa wizualna jest reużywalna, a warstwa tekstu wymienna. Stronę mogę edytować przez przeglądarkę.

Tak samo skonfigurowałem Home Assistanta i urządzenia Zigbee, serwer plików, praktyki bezpieczeństwa i backupów: mówię, co ma działać, agent konfiguruje, ja nadzoruję.

## Co to daje firmie

Ten flow nie jest ciekawostką o mnie. To jest prototyp tego, co firma może mieć u siebie: ludzie dyktują pomysły i wiedzę, agenci porządkują, weryfikują i produkują formaty, a człowiek decyduje i dopracowuje. Content, prototypy, dokumentacja, obsługa klienta — wszędzie tam, gdzie dziś wiedza ginie w głowach i czatach.

---

*Takie flow projektuję i wdrażam dla firm: od głosówki pracownika po gotowy content, prototyp albo system. Jeśli chcesz, żeby Twoi ludzie pracowali w ten sposób, mogę to dla Ciebie zbudować.*
