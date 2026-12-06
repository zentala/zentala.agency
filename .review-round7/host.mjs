// src/components/admin/DecisionBoard.astro
import {
  Fragment as Fragment11,
  render as $$render11,
  createComponent as $$createComponent11,
  renderComponent as $$renderComponent11,
  maybeRenderHead as $$maybeRenderHead11,
  addAttribute as $$addAttribute11
} from "astro/compiler-runtime";

// src/layouts/Layout.astro
import {
  render as $$render,
  createComponent as $$createComponent,
  maybeRenderHead as $$maybeRenderHead,
  renderSlot as $$renderSlot
} from "astro/compiler-runtime";
var $$Layout = $$createComponent(($$result, $$props, $$slots) => {
  return $$render`${$$maybeRenderHead($$result)}<main>
      ${$$renderSlot($$result, $$slots["default"])}
    </main>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/layouts/Layout.astro", void 0);
var Layout_default = $$Layout;

// src/components/Hero.astro
import {
  render as $$render2,
  createAstro as $$createAstro2,
  createComponent as $$createComponent2,
  maybeRenderHead as $$maybeRenderHead2,
  renderSlot as $$renderSlot2,
  addAttribute as $$addAttribute2
} from "astro/compiler-runtime";
var $$Astro = $$createAstro2();
var $$Hero = $$createComponent2(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro, $$props, $$slots);
  Astro.self = $$Hero;
  const { title, subtitle, eyebrow } = Astro.props;
  return $$render2`${$$maybeRenderHead2($$result)}<section class="section-grid text-center text-white">
  <div class="container-padded py-responsive-lg">
    ${eyebrow && $$render2`<p class="hero-eyebrow hero-reveal text-sm font-light tracking-wide text-fg-muted sm:text-base">
          ${eyebrow}
        </p>`}
    <h1${$$addAttribute2(["hero-reveal text-4xl font-light leading-tight sm:text-5xl md:text-6xl xl:text-7xl 2xl:text-8xl", [eyebrow ? "mt-3" : ""]], "class:list")}>
      ${title}
    </h1>
    <h2 style="--reveal-index: 1" class="hero-reveal mt-6 text-xl font-light text-fg-secondary sm:text-2xl md:text-3xl xl:text-4xl">
      ${$$renderSlot2($$result, $$slots["subtitle"], $$render2`${subtitle}`)}
    </h2>
  </div>
</section>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/Hero.astro", void 0);
var Hero_default = $$Hero;

// src/components/Button.astro
import {
  render as $$render3,
  createAstro as $$createAstro3,
  createComponent as $$createComponent3,
  maybeRenderHead as $$maybeRenderHead3
} from "astro/compiler-runtime";
var $$Astro2 = $$createAstro3();
var $$Button = $$createComponent3(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro2, $$props, $$slots);
  Astro.self = $$Button;
  return $$render3`${$$maybeRenderHead3($$result)}<button>${Astro.props.text}</button>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/Button.astro", void 0);
var Button_default = $$Button;

// src/components/primitives/SiteIcon.astro
import {
  render as $$render4,
  createComponent as $$createComponent4,
  maybeRenderHead as $$maybeRenderHead4
} from "astro/compiler-runtime";
var $$SiteIcon = $$createComponent4(($$result, $$props, $$slots) => {
  return $$render4`${$$maybeRenderHead4($$result)}<i></i>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/primitives/SiteIcon.astro", void 0);
var SiteIcon_default = $$SiteIcon;

// src/components/primitives/sections/Section.astro
import {
  render as $$render5,
  createAstro as $$createAstro5,
  createComponent as $$createComponent5,
  maybeRenderHead as $$maybeRenderHead5,
  renderSlot as $$renderSlot5,
  addAttribute as $$addAttribute5
} from "astro/compiler-runtime";
var $$Astro3 = $$createAstro5();
var $$Section = $$createComponent5(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro3, $$props, $$slots);
  Astro.self = $$Section;
  const { id, class: className } = Astro.props;
  return $$render5`${$$maybeRenderHead5($$result)}<section${$$addAttribute5(id, "id")} class="section-grid">
  <div${$$addAttribute5(`container-bordered ${className || ""}`, "class")}>
    ${$$renderSlot5($$result, $$slots["default"])}
  </div>
</section>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/primitives/sections/Section.astro", void 0);
var Section_default = $$Section;

// src/components/primitives/sections/SectionHeader.astro
import {
  render as $$render7,
  createAstro as $$createAstro7,
  createComponent as $$createComponent7,
  renderComponent as $$renderComponent7,
  maybeRenderHead as $$maybeRenderHead7,
  renderSlot as $$renderSlot7,
  addAttribute as $$addAttribute7
} from "astro/compiler-runtime";

// src/components/primitives/CardBackgroundIcon.astro
import {
  render as $$render6,
  createComponent as $$createComponent6,
  maybeRenderHead as $$maybeRenderHead6
} from "astro/compiler-runtime";
var $$CardBackgroundIcon = $$createComponent6(($$result, $$props, $$slots) => {
  return $$render6`${$$maybeRenderHead6($$result)}<i></i>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/primitives/CardBackgroundIcon.astro", void 0);
var CardBackgroundIcon_default = $$CardBackgroundIcon;

// src/components/primitives/sections/SectionHeader.astro
var $$Astro4 = $$createAstro7();
var $$SectionHeader = $$createComponent7(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro4, $$props, $$slots);
  Astro.self = $$SectionHeader;
  const {
    headline,
    subhead,
    eyebrow,
    eyebrowIcon,
    compact = false,
    icon,
    logoSrc,
    logoAlt = "",
    tag = "h2",
    align = "left",
    variant = "a",
    labelIcon,
    meta
  } = Astro.props;
  const HeadingTag = tag;
  const ICON_NAME = /^[a-z][a-z0-9-]+$/;
  const fallbackIcon = [eyebrowIcon, icon].find((name) => name && ICON_NAME.test(name));
  const headlineIcon = labelIcon ?? fallbackIcon;
  return $$render7`${$$maybeRenderHead7($$result)}<div${$$addAttribute7([[
    "section-header",
    !compact && (eyebrow || icon || logoSrc) && "section-header--feature",
    compact && eyebrow && "section-header--compact-eyebrow"
  ], "astro-i3bkb5jx"], "class:list")}${$$addAttribute7(align, "data-align")}${$$addAttribute7(variant, "data-variant")}>
  ${icon && $$render7`${$$renderComponent7($$result, "CardBackgroundIcon", CardBackgroundIcon_default, { "icon": icon, "class": "astro-i3bkb5jx" })}`}
  ${logoSrc && $$render7`<img${$$addAttribute7(logoSrc, "src")}${$$addAttribute7(logoAlt, "alt")} class="section-header__logo astro-i3bkb5jx">`}
  ${eyebrow && $$render7`<p class="section-eyebrow astro-i3bkb5jx">
        ${eyebrowIcon && $$render7`${$$renderComponent7($$result, "SiteIcon", SiteIcon_default, { "name": eyebrowIcon, "size": "sm", "class": "section-eyebrow__icon astro-i3bkb5jx" })}`}
        ${eyebrow}
      </p>`}
  ${$$renderComponent7($$result, "HeadingTag", HeadingTag, { "class:list": [["section-headline", labelIcon && "section-headline--icon"], "astro-i3bkb5jx"] }, { "default": ($$result2) => $$render7`${headlineIcon && $$render7`<span class="section-headline__icon astro-i3bkb5jx">
          ${$$renderComponent7($$result2, "SiteIcon", SiteIcon_default, { "name": headlineIcon, "size": "sm", "class": "section-headline__icon-sm astro-i3bkb5jx" })}
          ${$$renderComponent7($$result2, "SiteIcon", SiteIcon_default, { "name": headlineIcon, "size": "lg", "class": "section-headline__icon-lg astro-i3bkb5jx" })}
        </span>`}${headline}` })}
  ${meta && $$render7`<p class="section-header__meta astro-i3bkb5jx">${meta}</p>`}
  ${subhead && $$render7`<p class="section-subhead astro-i3bkb5jx">${subhead}</p>`}
  ${Astro.slots.has("default") && $$render7`<div class="section-header__body astro-i3bkb5jx">
        ${$$renderSlot7($$result, $$slots["default"])}
      </div>`}
</div>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/primitives/sections/SectionHeader.astro", void 0);
var SectionHeader_default = $$SectionHeader;

// .review-round7/pack/package/src/ui/DecisionBoard.astro
import {
  render as $$render10,
  createAstro as $$createAstro10,
  createComponent as $$createComponent10,
  renderComponent as $$renderComponent10,
  maybeRenderHead as $$maybeRenderHead10,
  addAttribute as $$addAttribute10
} from "astro/compiler-runtime";

// .review-round7/pack/package/src/core/board.ts
var UNGROUPED_NAME = "Bez grupy";
function buildBoard(items, answers) {
  const answeredIds = new Set(answers.map((answer) => answer.id));
  const open = items.filter((item) => !item.done);
  const asked = open.filter((item) => !item.deferred);
  const groups = [];
  for (const item of asked) {
    const name = item.group || UNGROUPED_NAME;
    let group = groups.find((candidate) => candidate.name === name);
    if (!group) groups.push(group = { name, items: [], answered: 0 });
    group.items.push(item);
    if (answeredIds.has(item.id)) group.answered += 1;
  }
  return {
    groups,
    deferred: open.filter((item) => item.deferred),
    openCount: asked.length,
    answeredCount: groups.reduce((sum, group) => sum + group.answered, 0)
  };
}

// .review-round7/pack/package/src/ui/DecisionCard.astro
import {
  render as $$render8,
  createAstro as $$createAstro8,
  createComponent as $$createComponent8,
  renderComponent as $$renderComponent8,
  maybeRenderHead as $$maybeRenderHead8,
  addAttribute as $$addAttribute8
} from "astro/compiler-runtime";

// .review-round7/pack/package/src/core/answer-text.ts
var NOTE_ONLY_LABEL = "notatka bez wyboru";

// .review-round7/pack/package/src/ui/DecisionCard.astro
var $$Astro5 = $$createAstro8();
var $$DecisionCard = $$createComponent8(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro5, $$props, $$slots);
  Astro.self = $$DecisionCard;
  const { item, saved, Button, SiteIcon, localizeLink: localizeLink2 } = Astro.props;
  const name = `choice-${item.id}`;
  const link = localizeLink2(item.link);
  const isQuestion = item.kind === "question";
  const savedNote = typeof saved?.note === "string" ? saved.note : "";
  const noteOpen = Boolean(savedNote);
  const savedAt = saved ? new Date(saved.at).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" }) : "";
  return $$render8`${$$maybeRenderHead8($$result)}<div class="decision"${$$addAttribute8(item.id, "data-decision-id")}${$$addAttribute8(saved ? "" : void 0, "data-initially-answered")}${$$addAttribute8(item.kind === "choice" && item.options.some((option) => option.letter === saved?.choice) ? saved?.choice : "", "data-saved-choice")}${$$addAttribute8(savedNote.trim(), "data-saved-note")}>
  <div class="decision__head">
    <p class="decision__code">
      ${item.id}<span class="decision__changed"> · zmieniona, niezapisana</span>
    </p>
    <h3 class="decision__title">${item.title}</h3>
    ${item.question && $$render8`<p class="decision__question">${item.question}</p>`}
  </div>

  ${item.kind === "choice" && $$render8`<fieldset class="decision__options">
    <legend class="sr-only">Opcje ${item.id}</legend>
    ${item.options.map((option) => $$render8`<label class="option">
          <input class="sr-only" type="radio"${$$addAttribute8(name, "name")}${$$addAttribute8(option.letter, "value")}${$$addAttribute8(saved?.choice === option.letter, "checked")}>
          <span class="option__mark" aria-hidden="true">
            ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "checkbox-off", "size": "md", "class": "option__off" })}
            <span class="option__on">
              ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "done", "size": "sm" })}
            </span>
          </span>
          <span class="option__letter">${option.letter}</span>
          <span class="option__body">
            <span class="option__text">${option.text}</span>
            ${option.consequence && $$render8`<span class="option__consequence">Skutek: ${option.consequence}</span>`}
            ${option.preview && $$render8`<a${$$addAttribute8(localizeLink2(option.preview), "href")} target="_blank" rel="noopener" class="decision__link option__preview">
                Podgląd
                ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "external-link", "size": "sm" })}
              </a>`}
          </span>
          ${option.recommended && $$render8`<span class="option__recommended">
                ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "recommended", "size": "sm" })}
                rekomendowane
              </span>`}
        </label>`)}
  </fieldset>`}

  <div class="decision__note" data-note${$$addAttribute8(!noteOpen, "hidden")}>
    <div class="field field--multiline">
      <textarea${$$addAttribute8(`note-${item.id}`, "id")}${$$addAttribute8(`note-${item.id}`, "name")} rows="5" maxlength="2000" placeholder=" " class="field__control">${savedNote}</textarea>
      <label${$$addAttribute8(`note-${item.id}`, "for")} class="field__label">${isQuestion ? `Twoja odpowied\u017A na ${item.id} w\u0142asnymi s\u0142owami` : `Notatka do ${item.id} (opcjonalnie)`}</label>
      ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "comments", "size": 32, "class": "field__icon" })}
    </div>
  </div>
  <div class="decision__note-toggle" data-note-toggle${$$addAttribute8(noteOpen, "hidden")}>
    ${$$renderComponent8($$result, "Button", Button, { "type": "button", "tier": "tertiary", "text": isQuestion ? "Odpowiedz" : "Dodaj notatk\u0119", "icon": "add", "arrow": false })}
  </div>

  <dl class="decision__meta">
    ${item.blocks && $$render8`<div>
          <dt>blokuje:</dt>
          <dd>${item.blocks}</dd>
        </div>`}
    ${item.from && $$render8`<div>
          <dt>od:</dt>
          <dd>${item.from}</dd>
        </div>`}
    ${link && $$render8`<div>
          <dt>link:</dt>
          <dd>
            <a${$$addAttribute8(link, "href")} target="_blank" rel="noopener noreferrer" class="decision__link">
              ${link.replace(/^https?:\/\//, "")}
              ${$$renderComponent8($$result, "SiteIcon", SiteIcon, { "name": "external-link", "size": "sm" })}
            </a>
          </dd>
        </div>`}
  </dl>

  <p class="decision__status" data-status aria-live="polite">
    ${saved ? `odpowied\u017A: ${saved.choice ?? NOTE_ONLY_LABEL}, ${savedAt}` : ""}
  </p>
</div>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/.review-round7/pack/package/src/ui/DecisionCard.astro", void 0);
var DecisionCard_default = $$DecisionCard;

// .review-round7/pack/package/src/ui/DecisionGroup.astro
import {
  render as $$render9,
  createAstro as $$createAstro9,
  createComponent as $$createComponent9,
  renderComponent as $$renderComponent9,
  maybeRenderHead as $$maybeRenderHead9,
  addAttribute as $$addAttribute9
} from "astro/compiler-runtime";
var $$Astro6 = $$createAstro9();
var $$DecisionGroup = $$createComponent9(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro6, $$props, $$slots);
  Astro.self = $$DecisionGroup;
  const { name, items, answers, answered, Section, SectionHeader, Button, SiteIcon, localizeLink: localizeLink2 } = Astro.props;
  const countLabel = `${items.length} do podj\u0119cia, z odpowiedzi\u0105: `;
  return $$render9`${$$renderComponent9($$result, "Section", Section, {}, { "default": ($$result2) => $$render9`
  ${$$renderComponent9($$result2, "SectionHeader", SectionHeader, { "headline": name, "subhead": countLabel + answered })}
  ${$$maybeRenderHead9($$result2)}<div${$$addAttribute9(countLabel, "data-group-count-label")} class="line-grid" style="--cols-wide: 1; --cols-medium: 1; --cols-narrow: 1">
    ${items.map((item) => $$render9`${$$renderComponent9($$result2, "DecisionCard", DecisionCard_default, { "item": item, "saved": answers.get(item.id), "Button": Button, "SiteIcon": SiteIcon, "localizeLink": localizeLink2 })}`)}
  </div>
` })}`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/.review-round7/pack/package/src/ui/DecisionGroup.astro", void 0);
var DecisionGroup_default = $$DecisionGroup;

// .review-round7/pack/package/src/ui/DecisionBoard.astro
var $$Astro7 = $$createAstro10();
var $$DecisionBoard = $$createComponent10(($$result, $$props, $$slots) => {
  const Astro = $$result.createAstro($$Astro7, $$props, $$slots);
  Astro.self = $$DecisionBoard;
  const { Button, SiteIcon, Section, SectionHeader, localizeLink: localizeLink2, endpoint = "/__admin/answers" } = Astro.props;
  const reader = typeof Astro.props.reader === "function" ? Astro.props.reader() : Astro.props.reader;
  const decide = reader ? reader.readDecisions() : Astro.props.decide;
  const answers = reader ? reader.readAnswers() : Astro.props.answers;
  const board = buildBoard(decide.items, answers);
  const answerById = new Map(answers.map((answer) => [answer.id, answer]));
  const fileDate = decide.modifiedAt ? new Date(decide.modifiedAt).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" }) : "";
  return $$render10`${$$maybeRenderHead10($$result)}<div class="decide-board" data-decide-board${$$addAttribute10(Astro.props.externalTotalId, "data-external-total-id")}>
  ${decide.missing ? $$render10`${$$renderComponent10($$result, "Section", Section, { "id": "missing" }, { "default": ($$result2) => $$render10`
        <div class="line-grid" style="--cols-wide: 1; --cols-medium: 1; --cols-narrow: 1">
          <div class="content-grid__text">
            <p class="text-fg-secondary">
              Nie znaleziono pliku z decyzjami. Szukałem w <code>${decide.path}</code>. Ustaw${" "}
              <code>ADMIN_PLAN_DIR</code> na folder planu albo utwórz w nim DECIDE.md.
            </p>
          </div>
        </div>
      ` })}` : $$render10`<div class="admin-board"${$$addAttribute10(endpoint, "data-board-endpoint")}>
        <div class="admin-content">
        ${$$renderComponent10($$result, "Section", Section, { "id": "summary" }, { "default": ($$result2) => $$render10`
          <div class="line-grid line-grid--fill-last">
            <div class="content-grid__text">
              <p class="figure">${board.openCount}</p>
              <p class="label">Otwarte pytania</p>
            </div>
            <div class="content-grid__text">
              <p class="figure" data-answered-total>${board.answeredCount}</p>
              <p class="label">Z zapisaną odpowiedzią</p>
            </div>
            <div class="content-grid__text">
              <p class="label">DECIDE.md zmieniony</p>
              <p class="text-fg-secondary">${fileDate}</p>
            </div>
            ${board.groups.map((group) => $$render10`<div class="content-grid__text">
                <p class="figure">${group.items.length}</p>
                <p class="label">${group.name}</p>
              </div>`)}
          </div>
        ` })}

        ${board.groups.map((group) => $$render10`${$$renderComponent10($$result, "DecisionGroup", DecisionGroup_default, { "name": group.name, "items": group.items, "answers": answerById, "answered": group.answered, "Section": Section, "SectionHeader": SectionHeader, "Button": Button, "SiteIcon": SiteIcon, "localizeLink": localizeLink2 })}`)}

        ${board.deferred.length > 0 && $$render10`${$$renderComponent10($$result, "Section", Section, { "id": "deferred" }, { "default": ($$result2) => $$render10`
            <details class="deferred">
              <summary class="deferred__summary">Na później (${board.deferred.length})</summary>
              <div class="line-grid" style="--cols-wide: 1; --cols-medium: 1; --cols-narrow: 1">
                ${board.deferred.map((item) => $$render10`${$$renderComponent10($$result2, "DecisionCard", DecisionCard_default, { "item": item, "saved": answerById.get(item.id), "Button": Button, "SiteIcon": SiteIcon, "localizeLink": localizeLink2 })}`)}
              </div>
            </details>
          ` })}`}

        ${decide.errors.length > 0 && $$render10`${$$renderComponent10($$result, "Section", Section, { "id": "unreadable" }, { "default": ($$result2) => $$render10`
            ${$$renderComponent10($$result2, "SectionHeader", SectionHeader, { "headline": "Nie uda\u0142o si\u0119 odczyta\u0107", "subhead": "Te linie z DECIDE.md maj\u0105 b\u0142\u0105d formatu. S\u0105 pokazane tak, jak stoj\u0105 w pliku." })}
            <div class="line-grid" style="--cols-wide: 1; --cols-medium: 1; --cols-narrow: 1">
              ${decide.errors.map((error) => $$render10`<div class="content-grid__text">
                  <p class="label">linia ${error.line}: ${error.error}</p>
                  <p class="raw">${error.raw}</p>
                </div>`)}
            </div>
          ` })}`}

        </div>

        <div class="admin-bar-wrap">
          <div class="container-bordered">
            <div class="admin-bar">
              <p class="admin-bar__status" data-board-status role="status" aria-live="polite"></p>
              <div class="admin-bar__fallback" data-copy-fallback hidden>
                <p class="admin-bar__hint">Schowek jest zablokowany na tym adresie. Tekst jest zaznaczony: naciśnij Ctrl+C.</p>
                <textarea class="admin-bar__text" data-copy-text readonly rows="4" aria-label="Odpowiedzi jako tekst"></textarea>
              </div>
              <div class="admin-bar__buttons">
                <div data-action="save">
                  ${$$renderComponent10($$result, "Button", Button, { "type": "button", "text": "Zapisz", "tier": "primary", "icon": "save", "arrow": false })}
                </div>
                <div data-action="copy">
                  ${$$renderComponent10($$result, "Button", Button, { "type": "button", "text": "Kopiuj", "tier": "secondary", "icon": "copy", "arrow": false })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`}

</div>`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/.review-round7/pack/package/src/ui/DecisionBoard.astro", void 0);
var DecisionBoard_default = $$DecisionBoard;

// wire:reader
var getDecisionReader = () => globalThis.round7Reader;

// src/lib/admin/local-link.ts
var DEV_HOSTS = /* @__PURE__ */ new Set(["agency.internal", "agency.matx.lan", "agency.matx.lan:4300"]);
function localizeLink(url) {
  if (!url) return void 0;
  const match = /^https?:\/\/([^/?#]+)([/?#].*)?$/i.exec(url);
  if (!match || !DEV_HOSTS.has(match[1].toLowerCase())) return url;
  const rest = match[2] ?? "";
  return rest.startsWith("/") ? rest : `/${rest}`;
}

// src/components/admin/DecisionBoard.astro
var $$DecisionBoard2 = $$createComponent11(($$result, $$props, $$slots) => {
  const reader = getDecisionReader();
  const decide = reader.readDecisions();
  const answers = reader.readAnswers();
  const board = buildBoard(decide.items, answers);
  const heroTotalId = "decision-hero-answered";
  return $$render11`${$$renderComponent11($$result, "Layout", Layout_default, { "title": "Decyzje do podj\u0119cia", "description": "Pytania do w\u0142a\u015Bciciela. Tylko dev.", "noindex": true }, { "default": ($$result2) => $$render11`
  ${$$renderComponent11($$result2, "Hero", Hero_default, { "eyebrow": "Tylko dev", "title": "Decyzje do podj\u0119cia" }, { "subtitle": ($$result3) => $$render11`${$$renderComponent11($$result3, "Fragment", Fragment11, { "slot": "subtitle" }, { "default": ($$result4) => $$render11`${decide.missing ? "Brak pliku DECIDE.md" : $$render11`${$$renderComponent11($$result4, "Fragment", Fragment11, {}, { "default": ($$result5) => $$render11`${board.openCount} otwartych, ${$$maybeRenderHead11($$result5)}<span${$$addAttribute11(heroTotalId, "id")} data-answered-total>${board.answeredCount}</span> z odpowiedzią` })}`}` })}` })}
  ${$$renderComponent11($$result2, "SharedDecisionBoard", DecisionBoard_default, { "decide": decide, "answers": answers, "Button": Button_default, "SiteIcon": SiteIcon_default, "Section": Section_default, "SectionHeader": SectionHeader_default, "localizeLink": localizeLink, "externalTotalId": heroTotalId })}
` })}`;
}, "/home/zentala/code/zentala.agency/.plan/worktrees/cms-board-count-review/src/components/admin/DecisionBoard.astro", void 0);
var DecisionBoard_default2 = $$DecisionBoard2;
export {
  DecisionBoard_default2 as default
};
