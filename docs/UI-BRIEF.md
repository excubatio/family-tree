# UI brief: family tree viewer

First-pass static viewer for Garret's family. It should feel like a simple view app, similar to garretpatten.com: easy to browse, readable, and honest about sources.

## Audience

Family members, often on a phone, who want to move through the tree, open a person, see that person's life in order, and see the sources behind each fact.

## Home and search

- Start with a short introduction and a search box.
- Search matches names, including alternate names, and can filter by tree.
- Show both trees, Buff and Patten, as starting points.
- Do not list living placeholders as search results with any detail beyond "Living". Prefer leaving them out of search. A living person who was explicitly opted in (`living_published: true`) can appear in search like other people.

## Tree navigation

- **Pedigree view:** a person with parents and grandparents, following `parent_families`.
- **Descendants view:** a person with spouses and children, following `spouse_families` and family `children`.
- Each person card links to the person page and lets the user recenter the view.
- Provide a jump between the Buff and Patten trees. The connection between the trees is through living people, who are placeholders unless explicitly opted in, so the jump is a navigation choice, not a labeled relationship.
- Mark adopted parent or child links as adopted.

## Person page

- **Header:** display name, alternate names, and lifespan from birth and death summaries.
- **Vitals:** birth, death, and burial, each with its citations.
- **Family links:** parents, spouses, children, and siblings, with adopted links labeled.
- **Life timeline:** `timeline` in order. Each event shows label, date, place, notes, and its citations. Each citation shows the source title, the page or detail, and links to available citation media.
- **Media gallery:** the person's media. Show unavailable media as "not published" rather than a broken image.
- **Notes:** person notes, with conflict, unverified, and flagged notes clearly labeled.

## Source page

- Source title, author, publication, and notes.
- Everyone the source supports, from `supports`, linking to those people and families.
- Do not link out to Ancestry.

## Components and layout

- Keep components simple: search box, person card, tree panel, timeline item, citation list, media gallery, note.
- Mobile-friendly layout. Tree views should scroll or stack on small screens instead of requiring a wide canvas.
- Use relative links so the site works on GitHub Pages project paths and on another static host.

## Special cases

- **Approximate dates:** show the original date text, such as `ABT 1882` or `BEF 1900`, or a clear "about", "before", "after", or "between" wording. Do not present an approximate date as exact.
- **Adopted links:** label them "adopted" in text, not by color alone.
- **Living placeholders:** show "Living" only. No dates, places, notes, media, or guessed names.
- **Published living people:** a person with `living_published: true` is shown with their name, facts, timeline, sources, and media, like a deceased person, but with no death event and no death date in the lifespan. Show birth and later life events only.

## Constraints

Follow [AGENTS.md](../AGENTS.md): static site, no analytics, no Ancestry hotlinks, citations shown with facts, relative media paths, and basic accessibility.
