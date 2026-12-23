---
title: DevStage Catalog Coverage
tagline: A Backstage plugin that shows which repositories your catalog is missing.
problem: A developer portal is only useful when it lists everything. Nobody knows how much of the company it really covers.
icon: domain-portals
stage: release-soon
order: 60
image: ../../assets/products/devstage-catalog-coverage.webp
imageAlt: Table of repositories with their catalog status, 43 percent covered
link: https://github.com/DevStageIO/devstage-backstage-plugins
linkLabel: See the code on GitHub
tags: [Backstage, TypeScript, GitHub]
---

## The problem

I have built Backstage portals for large companies. The first question is always how many teams are in, and the honest answer is that nobody can tell. Repositories without a `catalog-info.yaml` file do not show up as missing. They do not show up at all.

## What I came up with

A plugin that reads the whole GitHub organisation and compares it with the catalog. You see one number, the share of repositories covered, and a list of those that are missing or broken. From the same table you can open a pull request that adds the missing file.

## Where it is now

The code is public. I am preparing the packages for npm.
