---
title: 'Backstage Is the Agentic Gateway'
status: draft — not for publication without Paweł's approval
source: Paweł's voice answers, 2026-12-18; expands autonomous-agents-on-backstage.md
todo:
  - verify and link any statistics before publishing (none used in this draft)
  - Paweł: when plain Backstage despite the Red Hat recommendation?
  - Paweł: confirm how agent identity/permissions work in current Backstage/RHDH policies
---

# Backstage Is the Agentic Gateway

Your agents do not need a chatbot in the developer portal. They need the portal itself — as their gateway to your infrastructure and your system.

That distinction matters. "Agents in the portal" means another chat window. "Agents using the portal" means an agent can explore what your organisation already has, connect to it, and avoid building it again. The second one is infrastructure. The first one is decoration.

## There is no other central catalog

In most companies there is no other place that is the central catalog of entities: services, libraries, APIs, systems, owners. That is what Backstage holds. A human developer uses it occasionally, when they remember it exists. An agent can check it every time, before it writes anything.

That changes what the catalog is for. Through the gateway, an agent can:

- **Explore the catalog** and find existing libraries, modules and services instead of duplicating work that already exists somewhere in the organisation.
- **Use software templates** and scaffold a new repository from the organisation's own patterns, instead of inventing a project structure from scratch.
- **Read TechDocs** and the documentation attached to the entities it is about to touch.
- **Discover APIs and integrations** — how things connect, what is available, what it is allowed to use.
- **Give feedback on a repository directly**, evaluating it against the organisation's standards. This is where scorecards come in: automated checks of production readiness, ownership, documentation and security, visible per entity. An agent that can read them can also report what is missing.

The bigger the company and the more microservices it runs, the more this matters. Nobody holds that map in their head. The catalog is the map, and the agent is the first user who will actually consult it every time.

## The human decides what the agent may do

A gateway is also a control point, and that is the point. What an agent is allowed to do is a human decision, defined by the organisation's policies — not something the agent negotiates.

My default: **read-only access, plus generating new things from software templates. No destructive actions.** An agent may explore, read, scaffold and propose. It may not delete, overwrite or tear down.

Ownership does not move either. The owner is always a human or a team — whoever owns the entity in Backstage. Agents do not work autonomously in an organisation; a human accepts the work. The gateway gives the agent context and reach, not authority.

## The onboarding test

Here is a scenario I use to test whether a portal works. A new developer joins, gets access to the developer portal and a task — and almost nothing else. Can they find the infrastructure they need? The documentation? How to get access to the systems behind the links? If they were onboarded badly, can they onboard themselves through Backstage?

Now run the same test for an agent. It is creating a new project. Does it know which software template to use, and that it should use one at all? Does it know which ready modules exist in the catalog, can it fetch their documentation, and does it know which APIs to connect to?

If the answer is no, the problem is not the agent. The problem is that your organisation's knowledge is not behind a gateway anyone can walk through — human or agent.

## Where to start

1. **Connect your entities to the catalog.** Services, libraries, APIs, owners. Without entities, there is nothing to explore.
2. **Connect user authentication and users.** Ownership and permissions need real people and teams behind them.
3. **Expose software templates** if you already have defined patterns; if not, define the first one for the most common kind of service.
4. **Review the ready plugins and configure them** for your infrastructure. Exhaust what the existing plugins give you before building anything custom.
5. **Only then** move to expansion, customisation and deeper integration.

One practical recommendation: I advise Red Hat Developer Portal instead of plain Backstage. It is much more developed and polished, with better design and user experience, so there is far less work to turn it into something valuable. Starting from a nicer, more finished product matters when the portal has to win adoption, not just exist.

## The portal was built for humans. The agent is its most frequent user.

People say agents already use developer portals far more than humans do, and I would not be surprised. An agent checks what is available constantly: which tools exist, which libraries can be reused, how APIs connect. That is exactly the behaviour the catalog was built for — it just took a non-human user to do it consistently.

So the question for a platform team is no longer whether to put a chatbot in the portal. It is whether your portal is a gateway your agents can actually walk through: a complete catalog, templates they can scaffold from, documentation they can read, permissions a human defined, and an owner who accepts the result.

If it is not, your agents are working blind in your own organisation — and duplicating, at machine speed, work you already paid for once.
