---
title: PM3
tagline: A process manager that developers and AI agents share.
problem: With several projects and several agents, nobody knows what runs on localhost:3000, who started it, or why the computer is so slow.
icon: domain-devex
stage: in-development
order: 30
tags: [Node.js, TypeScript, MCP]
---

## The problem

One project meant one dev server. Then I started working with AI agents, and each of them starts servers of its own. Ports collide. Old processes never stop and fill the memory. The agent cannot see the logs, so it asks me to copy them.

## What I came up with

One background program that owns every dev service on the machine:

- each service gets a name, such as `shop.internal`, so you never have to remember a port again;
- a crashed service restarts, and everything one agent started under its name can be stopped together;
- an agent can start, stop and restart services and read their logs by itself, through MCP, the protocol agents use to call tools;
- you see the same list as the agent, in a terminal or in a dashboard.

## Where it is now

It runs my local projects, this site included. I am preparing it for a public release.
