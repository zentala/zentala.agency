---
title: pTTY
tagline: Ten terminals on your server that keep running when your connection drops.
problem: A long job or an AI agent runs over SSH. The Wi-Fi blinks, the laptop sleeps, and the session is gone.
icon: domain-devex
stage: released
order: 20
image: ../../assets/products/ptty.webp
imageAlt: pTTY site showing a server upgrade that keeps running while the laptop reconnects
link: https://github.com/zentala/pTTY
linkLabel: See pTTY on GitHub
tags: [tmux, Bash, Linux]
---

## The problem

When you work on a remote server, your programs live as long as your connection. Close the laptop on a train and an hour of work with a coding agent disappears, with everything it knew.

## What I came up with

Keep the programs on the server and make the connection replaceable. pTTY gives you ten permanent consoles, one key each: `Ctrl+F1` to `Ctrl+F10`. Lose the network, come back from another place, press the same key, and the program is where you left it.

You install it once, on the server. Your laptop needs nothing but SSH.

## Where it is now

Released, open source, and in use every day on my own servers. It does not survive a restart of the server itself, and the README says so.
