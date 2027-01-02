# Echo Life

A text-based life simulator for iOS and Android, built with React Native + Expo.
It's in the same genre as other life sims, with two big differences:

1. **Extended families.** You aren't just born to two parents and some siblings.
   You grow up inside a whole family tree: great-grandparents, grandparents on both
   sides, aunts and uncles (plus their spouses), cousins, and later nieces, nephews,
   in-laws and step-relatives. Families often share a multigenerational household.
   Relatives marry, have babies, feud, lend money, take you in if your parents die,
   pay for your tuition, invest in your business, and leave you inheritances.
2. **Multiple romantic partners and spouses** (unlocked with **The Lovers**). Polyamory is consent-based. Every
   partner has an *openness* trait and tracks two things: whether they **know** about
   your other partners and whether they **accept** a non-exclusive relationship.
   - Be honest and ask for everyone's blessing, or keep it secret and risk being found out.
   - Partners who know but don't accept get jealous.
   - Marrying again needs your current spouses' consent, or they will be furious.
   - Partners can get along with or clash with each other.
   - Several co-parents can each have children with you.

## Features

| System | What's in it |
| --- | --- |
| Life & stats | Age up year by year; happiness, health, smarts, looks, karma |
| Family | Generated extended family tree, kinship labels, household, reunions, family events, inheritance, guardianship |
| Relationships | Family, friends, best friends, enemies, flings, partners, fiancé(e)s, spouses, exes; dating app or family matchmaking; babies & adoption |
| Education | Elementary → middle → high school, GED, university (16 majors), community college, trade school (10 trades), online/part-time certifications (12), graduate school (law, medicine, MBA, PhD, master's, pharmacy, vet) |
| Careers | 59 jobs incl. part-time teen jobs, trades, certificate jobs, degree careers, talent careers; interviews, promotions, raises, layoffs, retirement & pension |
| **Luxury careers (paid)** | Business owner (9 business types; family can invest), organized crime, secret agent, assassin, pro athlete (6 sports), pro fighter (boxing/MMA/kickboxing), movie star (5 genres), music superstar (6 genres) |
| Money & assets | Houses, cars, luxury goods, mortgages/loans, upkeep, appreciation, taxes, living costs |
| Health & activities | Gym, running, meditation, library, doctor, therapy, spa, vacations, clubbing, volunteering, worship, plastic surgery, diets, lottery, casino; illnesses |
| Random events & moral dilemmas | 26 life events plus 37 moral dilemmas across childhood, school, work, family, relationships, politics, the military, royalty and fame. Some choices come back years later (a lie surfaces, a cover-up is exposed, a whistleblower case pays out). Every year gets a diary entry, even quiet ones |
| Crime & prison | 8 crimes, trials with lawyers (family can pay), prison life, gangs, appeals, parole, escapes, fugitives |
| Fame & social media | Followers, viral posts, sponsorships, verification, fame tiers |
| Pets & hobbies | 8 species, 20 hobbies with skill levels and competitions |
| Generational play | When you die, continue as a child, grandchild, sibling, niece/nephew or cousin; the estate is settled (by your will, if you wrote one) and the family tree carries on |
| Countries & emigration (18+) | 8 fictional countries with their own laws: plural marriage legal or not, voting and drinking ages, cannabis, conscription, salaries, cost of living and taxes. Emigrate with visa odds; your extended family stays behind |
| Politics (16+) | Parties, volunteering, protests, op-eds, voting at the national voting age; run for council, school board, mayor, regional legislator, parliament/congress, governor, senator and head of state, each with the country's minimum age. Campaigns (rallies, fundraisers, ads, debates, family canvassing), elections, approval, policies, scandals, re-election and term limits |
| Military (18+) | Army, Navy, Air Force, Marines, Coast Guard; enlisted or officer ranks, deployments, medals, PTSD, officer school, promotion boards, desertion, veterans' benefits, a 20-year pension, and conscription in some countries |
| Royalty | Be born into a royal house in a monarchy. The line of succession runs through your family tree; royal duties, approval, allowances, coronation, abdication, renouncing your title |
| Investing (14+) | 10 securities (index fund, bonds, stocks, crypto) with booms and crashes; custodial account until 18; rent out houses you own |
| Wills & prenups (25+) | Leave everything to one person, split among children, spouses and children, or donate to charity. Ask a fiancé(e) for a prenup to protect you in a divorce |
| Identity | Sexuality shapes who you meet; come out to your extended family (each relative reacts individually); religions run through each side of the family; convert or leave your faith |
| Substances (14+) | Alcohol, nicotine, cannabis, party drugs, opioids, plus gambling: dependence, addiction, overdoses, legality by country and age, rehab, quitting cold turkey |
| Fertility | IVF with a partner, donor IVF for solo parents, surrogacy, twins |
| Ribbons & challenges | A ribbon at every death (21 kinds), a trophy case across lives, and 9 challenges with scenario setups |
| School & work rosters | See your classmates, teachers and principal, or coworkers, manager and director, before interacting; teachers help with grades, coworkers with projects, and your manager's opinion affects promotions |
| Mini-games | Every effort-based activity, sport and skill has a mini-game (timing, sprint, sequence memory, reaction, quiz, breathing, moving target, color match). Your score scales the boost from ×0.3 to ×1.5 |
| Household finances | Childhood comes with a household financial status (struggling → wealthy). Until 18, the adults you live with pay for activities and purchases based on what they can afford and how generous they are |
| **Character design (Diamond Engine)** | A 3D character creator before you are born: frame, 8 physiques, height, 8 face shapes, eyes, nose, lips, brows, marks, 51 hairstyles in 4 textures, beards, skin/hair/eye colours, a favourite colour you wear, and 20 fine-tune sliders, plus bust and hips sliders for feminine frames (grown into through the teens). Preview yourself at any age. Skip it and you inherit a look from your parents |
| Heredity & aging | Everyone in the family tree has a look inherited from their parents (skin between theirs, the darker eyes and hair more often, features from either side) and hidden genes for when hair greys and whether it thins. People grow up, grey, soften and get the lines of the years. Clothes follow your life: scrubs, uniforms, suits, a chef's toque, a prison jumpsuit, a crown |
| Appearance & salon | See yourself in 3D, beside your family, or in 20 years; see which traits came from which parent; change your hairstyle, colour and beard at the salon (your guardians pay while you're a kid); plastic surgery reshapes a feature; see anyone in your life in 3D |
| Custom scenarios | Choose country, family wealth, family size, royal birth, sexuality and religion when starting a life |
| Paid extras | See *Monetization* below: itemized careers, The Lovers, Too Adorable, Time Machine, God Mode, bundles, gems and quick revives |

## Running it

```bash
npm install
npx expo start        # scan the QR code with Expo Go on your phone
npm run web           # or run it in a browser
```

## Play in a browser (GitHub Pages)

A ready-to-serve web build lives in `docs/`. To publish it:

1. On GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then pick the branch
   (e.g. `main` after merging) and the **/docs** folder, and save.
3. After a minute the game is live at `https://<your-username>.github.io/Echo-Life/`.

After changing the game, run `npm run build:pages` and commit `docs/` to update the site.

Other scripts:

```bash
npm test              # engine tests, including a fuzz test that plays 150 random lives
npm run typecheck
npm run sim           # print a full simulated life to the console
npm run longevity     # lifespan under passive vs. careful play (balance check)
npm run balance       # ribbon / milestone distribution across 200 random lives
npx tsx scripts/dilemma-stats.ts  # how often each moral dilemma comes up
npm run lint
```

## Monetization

Every paid feature is a separate one-time unlock priced between $1 and $10, and
each category has a discounted bundle. Purchases are **stubbed** in
`src/ui/purchases.ts` (unlocks are granted without charging) and rewarded ads are
**stubbed** in `src/ui/ads.ts` (a placeholder ad with a 5-second countdown).

| Category | Feature | Price |
| --- | --- | --- |
| Careers | Business Owner, Organized Crime, Secret Agent, Assassin, Movie Star, Music Superstar | $2.99 each |
| Careers | Pro Athlete, Pro Fighter | $1.99 each |
| Relationships | **The Lovers** — more than one partner/spouse at a time (free players can have one) | $3.99 |
| World | **The Real World** — 19 real countries with states/provinces and cities, and their laws (marriage incl. same-sex and polygyny-only rules, voting, drinking, cannabis, conscription, office ages). Laws live in `src/engine/realworld.ts` (as of November 2026). Has an on/off switch | $4.99 |
| Relationships | **Too Adorable** — relationships never fall below good standing (50%); nobody breaks up with you, divorces you or becomes your enemy. Has an on/off switch | $2.99 |
| Abilities | Time Machine — go back up to 5 years when you die | $3.99 |
| Abilities | God Mode — edit stats, cure illness/addiction, reshape relationships | $4.99 |

| Bundle | Contents | Price |
| --- | --- | --- |
| Careers Bundle | All 8 careers | $9.99 |
| Relationships Bundle | The Lovers + Too Adorable | $5.99 |
| Abilities Bundle | Time Machine + God Mode | $6.99 |
| Everything Bundle | All 13 features + 100 gems | $19.99 |

**Gems** (consumable): 50 for $1.99, 150 for $4.99, 350 for $9.99. Players also earn
5 gems per finished life and 20 per completed challenge.

**Quick revive** (on the death screen, separate from the Time Machine): come back to
life immediately at the same age, either for gems (30, doubling with each gem
revive in the same life) or by watching a rewarded ad (once per life).

To ship real payments and ads:

1. Create one non-consumable product per feature and per bundle, and one consumable per
   gem pack, in App Store Connect and Google Play Console (`storeProductId()` gives the ids).
2. Replace `purchase()` / `restorePurchases()` with a billing SDK such as RevenueCat
   (`react-native-purchases`), and `store.showRewardedAd()` with an ad SDK such as
   `react-native-google-mobile-ads`. Both need a development build (`eas build`) rather than Expo Go.
3. Set `PURCHASES_ARE_STUBBED` / `ADS_ARE_STUBBED` to `false`.

Players who bought the earlier single "Premium" unlock are migrated to all 8 careers.

Countries in the game are fictional, so their laws can be designed for gameplay
without misrepresenting any real country's legal system.

## Project layout

```
App.tsx                 Providers + screen router
src/engine/             Pure TypeScript game engine (no React), fully serializable state
  types.ts              GameState and data model
  family.ts             Family generation, kinship labels, yearly family simulation, estates
  relationships.ts      Friends, dating, multi-partner consent model, marriage, babies
  education.ts careers.ts assets.ts health.ts crime.ts lifestyle.ts luxury.ts events.ts
  world.ts identity.ts substances.ts investing.ts military.ts politics.ts royalty.ts
  legacy.ts             Wills, estates, ribbons, challenges
  entitlements.ts godmode.ts
  appearance.ts         Looks, heredity, aging, clothes by role, the salon (data only: no three.js)
  game.ts               New life & scenarios, age-up loop, death, generational continuation
  prompts.ts            Choice prompts stored as data and resolved through a handler registry
src/ui/                 React Native UI (store, navigation, components, screens)
  figure/               The 3D view: an iframe on web, a WebView on iOS/Android
  designer.tsx          Character design controls (chips, swatches, sliders)
public/figure/          The Diamond Engine viewer page and a compiled copy of the engine
tests/                  Vitest engine tests
```

### Diamond Engine

Characters are drawn by [Diamond Engine](https://github.com/DiamondHands89/Diamond-Engine), the engine of Warrior Legacy. `public/figure/diamond-engine.full.js` is a copy of its compiled `dist/diamond-engine.full.js` (three.js included). To update it, copy a new build over it and run `npm test`: a test checks that the option lists in `src/engine/appearance.ts` still match the engine's. On iOS and Android the viewer is loaded from the published site (`HOSTED_FIGURE_URL` in `src/ui/figure/shared.ts`), so the 3D view there needs a connection and the Pages site to be live.

[Echo Lively](https://github.com/DiamondHands89/Echo-Lively) is the open-world version: this engine, unchanged, in a 3D city. It copies `src/engine/` with its `npm run sync`, so changes here reach it from there.
