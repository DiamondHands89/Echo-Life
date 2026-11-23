# Echo Life

A text-based life simulator for iOS and Android, built with React Native + Expo.
It's in the same genre as other life sims, with two big differences:

1. **Extended families.** You aren't just born to two parents and some siblings.
   You grow up inside a whole family tree: great-grandparents, grandparents on both
   sides, aunts and uncles (plus their spouses), cousins, and later nieces, nephews,
   in-laws and step-relatives. Families often share a multigenerational household.
   Relatives marry, have babies, feud, lend money, take you in if your parents die,
   pay for your tuition, invest in your business, and leave you inheritances.
2. **Multiple romantic partners and spouses.** Polyamory is consent-based. Every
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
| **Luxury careers (Premium)** | Business owner (9 business types; family can invest), organized crime, secret agent, assassin, pro athlete (6 sports), pro fighter (boxing/MMA/kickboxing) |
| Money & assets | Houses, cars, luxury goods, mortgages/loans, upkeep, appreciation, taxes, living costs |
| Health & activities | Gym, running, meditation, library, doctor, therapy, spa, vacations, clubbing, volunteering, worship, plastic surgery, diets, lottery, casino; illnesses |
| Random events | 26 choice-driven life events, many involving the extended family |
| Crime & prison | 8 crimes, trials with lawyers (family can pay), prison life, gangs, appeals, parole, escapes, fugitives |
| Fame & social media | Followers, viral posts, sponsorships, verification, fame tiers |
| Pets & hobbies | 8 species, 20 hobbies with skill levels and competitions |
| Generational play | When you die, continue as a child, grandchild, sibling, niece/nephew or cousin; the estate is settled and the family tree carries on |

## Running it

```bash
npm install
npx expo start        # scan the QR code with Expo Go on your phone
npm run web           # or run it in a browser
```

Other scripts:

```bash
npm test              # engine tests, including a fuzz test that plays 150 random lives
npm run typecheck
npm run sim           # print a full simulated life to the console
```

## Premium / in-app purchases

Luxury careers sit behind a one-time **Echo Life Premium** unlock. Purchases are
currently **stubbed** in `src/ui/purchases.ts`: the unlock button grants Premium
without charging. To ship real payments:

1. Create a non-consumable product `echo_life_premium` in App Store Connect and Google Play Console.
2. Replace `purchasePremium()` / `restorePurchases()` with a billing SDK such as RevenueCat
   (`react-native-purchases`). That requires a development build (`eas build`) rather than Expo Go.
3. Set `PURCHASES_ARE_STUBBED = false`.

## Project layout

```
App.tsx                 Providers + screen router
src/engine/             Pure TypeScript game engine (no React), fully serializable state
  types.ts              GameState and data model
  family.ts             Family generation, kinship labels, yearly family simulation, estates
  relationships.ts      Friends, dating, multi-partner consent model, marriage, babies
  education.ts careers.ts assets.ts health.ts crime.ts lifestyle.ts luxury.ts events.ts
  game.ts               New life, age-up loop, death, generational continuation
  prompts.ts            Choice prompts stored as data and resolved through a handler registry
src/ui/                 React Native UI (store, navigation, components, screens)
tests/                  Vitest engine tests
```
