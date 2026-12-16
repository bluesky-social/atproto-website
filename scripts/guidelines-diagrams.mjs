#!/usr/bin/env node

/**
 * Generates the diagrams on the Product Guidelines page
 * (src/app/[locale]/guides/product-guidelines) as TSX components, in the same
 * rough.js / Excalidraw style as the Spaces guide.
 *
 * The UX mockups are deliberately abstract: they're colored by where each
 * piece of data comes from (the network, your own Lexicons, or a list you
 * curate), which is the point they make.
 *
 * Usage: node scripts/guidelines-diagrams.mjs [output dir]
 *
 * Edit the coordinates below and re-run rather than editing the generated
 * paths by hand.
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { makeDiagramFactory } from './lib/roughDiagram.mjs'

const OUT =
  process.argv[2] ??
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../src/app/[locale]/guides/product-guidelines',
  )

const diagram = makeDiagramFactory({ out: OUT, script: 'scripts/guidelines-diagrams.mjs' })

// A small avatar-and-name row, as used in the feed mockups.
const byline = (api, x, y, name, color, size = 15) => {
  api.circle(x, y, 26, color)
  api.text(x + 22, y + 6, name, color, size, 'start')
}

// 1. A copied schema starts empty; a new view on shared data starts with
// everyone already there.
{
  const d = diagram('GuidelinesSiloDiagram', {
    w: 800,
    h: 520,
    vars: ['alice', 'bob', 'carol', 'muted', 'ink', 'bg', 'good', 'bad'],
    label:
      'Two ways to build an alternative to an existing app. On the left, a new silo: your app writes its own copy of the post schema, which has no posts and no follows yet, so Alice has to start over. On the right, a new view on shared data: your app and other apps read and write the same post records, alongside existing follows, likes, and profiles, so Alice arrives with her friends.',
  })
  const { api } = d

  api.rect(20, 20, 370, 480, 'bad', { dash: '7 7' })
  api.text(205, 56, 'a new silo', 'bad', 20)
  api.rect(115, 86, 180, 56)
  api.text(205, 121, 'your app', 'ink', 19)
  api.arrow(205, 148, 205, 194)
  api.rect(60, 200, 290, 130, 'muted', { dash: '5 6' })
  api.text(205, 230, 'your own copy of posts', 'muted', 17)
  api.text(205, 270, 'no posts yet', 'muted', 18)
  api.text(205, 302, 'no follows yet', 'muted', 18)
  api.person(205, 404, 'alice', 'alice', { frown: true })
  api.text(205, 462, 'has to start over', 'alice', 18)

  api.rect(410, 20, 370, 480, 'good', { dash: '7 7' })
  api.text(595, 56, 'a new view on shared data', 'good', 20)
  api.rect(430, 86, 150, 56)
  api.text(505, 121, 'your app', 'ink', 19)
  api.rect(610, 86, 150, 56, 'muted')
  api.text(685, 121, 'other apps', 'muted', 19)
  api.arrow(505, 148, 550, 194)
  api.arrow(685, 148, 640, 194, 'muted')
  api.rect(450, 200, 290, 130)
  api.text(595, 228, 'posts on the network', 'ink', 17)
  ;[
    ['alice', 465],
    ['bob', 555],
    ['carol', 645],
  ].forEach(([c, x]) => {
    api.rect(x, 244, 80, 44, c)
    api.text(x + 40, 273, 'post', c, 18)
  })
  api.text(595, 316, '+ follows, likes, profiles', 'ink', 15)
  api.person(595, 404, 'alice', 'alice')
  api.text(595, 462, 'arrives with her friends', 'alice', 18)
  d.write()
}

// 2. Mockup: a film review app whose Discover tab mixes its own reviews and
// lists with existing posts from a curated set of critics.
{
  const d = diagram('GuidelinesCuratedDiagram', {
    w: 800,
    h: 600,
    vars: ['network', 'yours', 'curated', 'muted', 'ink', 'bg'],
    label:
      "A sketch of a film review app's Discover tab. The first card is a review with a poster, a star rating, and a quote, stored in the app's own Lexicon. The second card is an existing post from a film critic who was already on the network, picked from a list of critics the app curates. The third card is an editorial list of films, also in the app's own Lexicon.",
  })
  const { api } = d
  api.rect(20, 20, 470, 560)
  api.text(40, 56, 'Discover', 'ink', 20, 'start')
  api.line(40, 66, 126, 66, 'ink', { sw: 2.4 })
  api.text(152, 56, 'Following', 'muted', 20, 'start')
  api.line(20, 82, 490, 82, 'muted', { sw: 1 })

  // a review
  api.rect(40, 98, 430, 150, 'yours')
  api.image(56, 114, 80, 118, 'yours')
  byline(api, 172, 130, 'a film critic', 'curated')
  api.text(160, 172, 'Night Train (1957)', 'yours', 19, 'start')
  for (let i = 0; i < 4; i++) api.star(172 + i * 26, 198, 10, 'yours')
  api.text(160, 232, '"tense, funny, perfect"', 'ink', 15, 'start')

  // an existing post
  api.rect(40, 264, 430, 118, 'network')
  byline(api, 70, 294, 'a film critic', 'curated')
  api.text(60, 334, 'festival day 3: two masterpieces', 'network', 16, 'start')
  api.text(60, 358, 'and one very good nap', 'network', 16, 'start')

  // an editorial list
  api.rect(40, 398, 430, 162, 'yours')
  api.text(56, 426, 'Golden hour: 10 films', 'yours', 18, 'start')
  api.text(56, 448, 'a list from the editors', 'muted', 14, 'start')
  for (let i = 0; i < 5; i++) api.image(56 + i * 82, 462, 70, 84, 'yours')

  api.text(520, 150, 'reviews and lists:', 'yours', 16, 'start')
  api.text(520, 172, 'your own Lexicon', 'yours', 16, 'start')
  api.arrow(516, 160, 476, 170, 'yours')

  api.text(520, 238, 'who to feature:', 'curated', 16, 'start')
  api.text(520, 260, 'critics who were', 'curated', 16, 'start')
  api.text(520, 282, 'already here', 'curated', 16, 'start')
  api.arrow(516, 266, 476, 296, 'curated')

  api.text(520, 336, 'their existing posts,', 'network', 16, 'start')
  api.text(520, 358, 'shown in context', 'network', 16, 'start')
  api.arrow(516, 346, 476, 346, 'network')

  api.text(520, 476, 'editorial lists:', 'yours', 16, 'start')
  api.text(520, 498, 'your own Lexicon too', 'yours', 16, 'start')
  api.arrow(516, 486, 476, 486, 'yours')
  d.write()
}

// 3. Mockup: a sports app's team page, with the app's own scores and
// schedule, and existing posts from the network filtered to the team.
{
  const d = diagram('GuidelinesTopicalDiagram', {
    w: 800,
    h: 580,
    vars: ['network', 'yours', 'curated', 'muted', 'ink', 'bg'],
    label:
      "A sketch of a sports app's team page. The header with the team's record, the next game, and the schedule tab come from the app's own data. The posts tab is a feed of posts that were already on the network, filtered to the team by known accounts, hashtags, and keywords: a beat reporter's post, a fan's video, and a stats account's post. Highlights are video posts from accounts the app trusts.",
  })
  const { api } = d
  api.rect(20, 20, 470, 540)
  api.circle(58, 60, 40, 'yours')
  api.text(58, 66, 'TM', 'yours', 14)
  api.text(92, 58, 'your team', 'ink', 22, 'start')
  api.text(92, 82, '9-3 · next game sunday', 'muted', 14, 'start')

  ;[
    ['posts', 40, 90, 'network', 2.4],
    ['articles', 138, 90, 'network', 1.6],
    ['highlights', 236, 102, 'curated', 1.6],
    ['schedule', 346, 104, 'yours', 1.6],
  ].forEach(([t, x, w, c, sw]) => {
    api.rect(x, 104, w, 34, c, { sw })
    api.text(x + w / 2, 127, t, c, 16)
  })

  api.rect(40, 156, 430, 96, 'network')
  byline(api, 68, 184, 'a beat reporter', 'network')
  api.text(60, 220, 'huge stop on third down, and the', 'ink', 15, 'start')
  api.text(60, 240, 'defense is all over it tonight', 'ink', 15, 'start')

  api.rect(40, 266, 430, 180, 'network')
  byline(api, 68, 294, 'a fan', 'network')
  api.text(60, 328, 'THAT CATCH', 'ink', 15, 'start')
  api.rect(60, 338, 390, 94, 'network')
  api.polygon(
    [
      [246, 370],
      [246, 400],
      [272, 385],
    ],
    'network',
  )

  api.rect(40, 460, 430, 84, 'network')
  byline(api, 68, 488, 'a stats account', 'network')
  api.text(60, 526, 'on this date in 1988...', 'ink', 15, 'start')

  api.text(520, 90, 'scores, schedule,', 'yours', 16, 'start')
  api.text(520, 112, 'and favorites:', 'yours', 16, 'start')
  api.text(520, 134, 'your own data', 'yours', 16, 'start')
  api.arrow(516, 120, 456, 122, 'yours')

  api.text(520, 214, 'posts already on the', 'network', 16, 'start')
  api.text(520, 236, 'network, filtered to', 'network', 16, 'start')
  api.text(520, 258, 'the team: known', 'network', 16, 'start')
  api.text(520, 280, 'accounts, hashtags,', 'network', 16, 'start')
  api.text(520, 302, 'and keywords', 'network', 16, 'start')
  api.arrow(516, 246, 476, 214, 'network')

  api.text(520, 388, 'highlights: video', 'curated', 16, 'start')
  api.text(520, 410, 'posts from accounts', 'curated', 16, 'start')
  api.text(520, 432, 'you trust', 'curated', 16, 'start')
  api.arrow(516, 400, 476, 380, 'curated')
  d.write()
}

// 4. Mockup: a long-form article whose comments are replies to the post
// that shared it, so the discussion happens wherever people already are.
{
  const d = diagram('GuidelinesCommentsDiagram', {
    w: 800,
    h: 560,
    vars: ['network', 'yours', 'muted', 'ink', 'bg'],
    label:
      'A sketch of a long-form article page, stored in a publishing Lexicon. The article is shared as a post on the network. In any social app, people reply to that post. Those replies come back to the article page and are shown under it as its discussion, with a button to reply from any app.',
  })
  const { api } = d
  api.rect(20, 20, 440, 520, 'yours')
  api.text(40, 62, 'On slow software', 'yours', 24, 'start')
  api.text(40, 88, '@writer.example · 6 min read', 'muted', 14, 'start')
  ;[
    [116, 400],
    [134, 388],
    [152, 404],
    [170, 250],
    [196, 398],
    [214, 402],
    [232, 300],
  ].forEach(([y, len]) => api.line(40, y, 40 + len, y, 'muted', { sw: 1.2 }))
  api.line(40, 262, 440, 262, 'ink', { sw: 1 })
  api.text(40, 292, 'discussion · 2 replies', 'ink', 17, 'start')
  ;[
    [306, 'a reader', 'this matches my experience'],
    [378, 'another reader', 'saving this one'],
  ].forEach(([y, who, what]) => {
    api.rect(40, y, 400, 60, 'network')
    api.circle(64, y + 30, 24, 'network')
    api.text(88, y + 26, who, 'network', 14, 'start')
    api.text(88, y + 48, what, 'ink', 15, 'start')
  })
  api.rect(40, 456, 220, 44, 'network')
  api.text(150, 484, 'reply from any app', 'network', 16)

  api.rect(540, 150, 240, 310)
  api.text(556, 178, 'any social app', 'ink', 16, 'start')
  api.rect(556, 192, 208, 110, 'network')
  api.circle(578, 216, 24, 'network')
  api.text(596, 221, '@writer.example', 'network', 13, 'start')
  api.text(570, 250, 'new essay!', 'ink', 15, 'start')
  api.rect(570, 262, 180, 30, 'yours')
  api.text(660, 283, 'On slow software', 'yours', 14)
  api.line(566, 304, 566, 438, 'network', { sw: 1.2 })
  ;[
    [314, 'a reader', 'this matches my...'],
    [384, 'another reader', 'saving this one'],
  ].forEach(([y, who, what]) => {
    api.rect(576, y, 188, 58, 'network')
    api.circle(596, y + 29, 20, 'network')
    api.text(612, y + 24, who, 'network', 13, 'start')
    api.text(612, y + 46, what, 'ink', 13, 'start')
  })

  api.text(660, 90, 'the article is shared', 'ink', 15)
  api.text(660, 112, 'as a post', 'ink', 15)
  api.arrow(464, 64, 548, 186)
  api.arrow(536, 360, 446, 340, 'network')
  api.text(660, 494, 'replies come back', 'network', 15)
  api.text(660, 516, 'as the discussion', 'network', 15)
  d.write()
}

// 5. Reuse, extend, or define: a decision tree for picking a schema.
{
  const d = diagram('GuidelinesLexiconDecisionDiagram', {
    w: 800,
    h: 540,
    vars: ['ink', 'bg', 'good', 'bad', 'muted'],
    label:
      "A decision tree. Does an existing record already mean what you mean? If yes, reuse it as-is: same records, your own view. If no, is it the same thing with extra data of your own? If yes, extend it with open unions or sidecar records. If no, it is a genuinely new kind of thing: define your own Lexicon, and still reuse identity and the social graph. Either way, avoid copying an existing schema under a new name, or writing records into a namespace you don't own.",
  })
  const { api } = d
  const question = (y, a, b) => {
    api.rect(30, y, 430, 76)
    api.text(245, y + 32, a, 'ink', 18)
    api.text(245, y + 58, b, 'ink', 18)
  }
  const outcome = (x, y, w, h, lines) => {
    api.rect(x, y, w, h, 'good')
    lines.forEach((l, i) => api.text(x + w / 2, y + 32 + i * 26, l, i ? 'ink' : 'good', i ? 16 : 19))
  }
  question(30, 'does an existing record already', 'mean what you mean?')
  api.arrow(466, 68, 524, 68)
  api.text(495, 56, 'yes', 'ink', 16)
  outcome(530, 30, 250, 76, ['reuse it as-is', 'same records, your own view'])

  api.arrow(245, 112, 245, 164)
  api.text(258, 144, 'no', 'ink', 16, 'start')

  question(170, 'is it the same thing, with', 'extra data of your own?')
  api.arrow(466, 208, 524, 208)
  api.text(495, 196, 'yes', 'ink', 16)
  outcome(530, 170, 250, 76, ['extend it', 'open unions or sidecar records'])

  api.arrow(245, 252, 245, 304)
  api.text(258, 284, 'no', 'ink', 16, 'start')

  outcome(30, 310, 430, 100, [
    'a genuinely new kind of thing',
    'define your own Lexicon, and still reuse',
    'identity and the social graph',
  ])

  api.rect(30, 444, 750, 76, 'muted', { dash: '7 7' })
  api.text(405, 474, 'either way, avoid copying an existing schema under a new name,', 'muted', 17)
  api.text(405, 500, "or writing records into a namespace you don't own", 'muted', 17)
  d.write()
}

// 6. Sidecar records: extra data next to a shared record, under the same rkey.
{
  const d = diagram('GuidelinesSidecarDiagram', {
    w: 800,
    h: 470,
    vars: ['alice', 'bob', 'muted', 'ink', 'bg'],
    label:
      "Alice's repo holds a post record and, under the same record key in a different collection, a sidecar record written by your app with ride stats. Any other app reads the post and shows it, ignoring what it doesn't know about. Your app reads both, and shows the post together with the ride stats.",
  })
  const { api } = d
  api.rect(20, 20, 760, 190, 'alice')
  api.text(40, 50, "alice's repo", 'alice', 19, 'start')
  api.rect(50, 70, 300, 110, 'alice')
  api.text(66, 96, 'post / 3kabc', 'alice', 15, 'start')
  api.text(200, 146, '"summit at dawn!"', 'alice', 19)
  api.rect(450, 70, 300, 110, 'bob')
  api.text(466, 96, 'com.yourapp.ride / 3kabc', 'bob', 15, 'start')
  api.text(600, 146, '42 km · 1,200 m up', 'bob', 19)
  api.line(354, 125, 446, 125, 'ink', { dash: '5 6' })
  api.text(400, 114, 'same rkey', 'ink', 15)

  api.arrow(180, 214, 180, 274, 'alice')
  api.arrow(250, 214, 560, 274, 'alice')
  api.arrow(640, 214, 640, 274, 'bob')

  api.rect(30, 280, 320, 170)
  api.text(50, 308, 'any other app', 'ink', 18, 'start')
  api.rect(50, 326, 280, 50, 'alice')
  api.text(190, 358, 'summit at dawn!', 'alice', 18)
  api.text(190, 420, "ignores what it doesn't know", 'muted', 16)

  api.rect(450, 280, 320, 170)
  api.text(470, 308, 'your app', 'ink', 18, 'start')
  api.rect(470, 326, 280, 50, 'alice')
  api.text(610, 358, 'summit at dawn!', 'alice', 18)
  api.rect(470, 386, 280, 44, 'bob')
  api.text(610, 415, '42 km · 1,200 m up', 'bob', 17)
  d.write()
}

// 7. Unknown data: render what you can, and link out for the rest.
{
  const d = diagram('GuidelinesUnknownContentDiagram', {
    w: 800,
    h: 470,
    vars: ['alice', 'muted', 'ink', 'bg', 'good', 'bad'],
    label:
      "A post from another app has text, and an embed of a type your app has never seen: a recipe. On the left, the whole post fails to load, even though the text was fine. On the right, the app shows Alice's text, and a small fallback card that says it's a recipe, with a link to open it in the app that made it.",
  })
  const { api } = d
  api.rect(200, 20, 400, 120, 'alice')
  api.text(220, 50, 'a post from another app', 'alice', 17, 'start')
  api.text(400, 88, 'text: "my sourdough recipe"', 'alice', 18)
  api.text(400, 120, 'embed: com.otherapp.recipe', 'alice', 16)
  api.arrow(320, 146, 210, 196)
  api.arrow(480, 146, 590, 196)

  api.rect(20, 200, 370, 250, 'bad', { dash: '7 7' })
  api.text(205, 234, 'failing on unknown data', 'bad', 20)
  api.rect(50, 260, 310, 160, 'bad')
  api.cross(205, 318, 'bad', 14)
  api.text(205, 370, "couldn't load post", 'bad', 20)
  api.text(205, 398, '(the text was fine!)', 'muted', 15)

  api.rect(410, 200, 370, 250, 'good', { dash: '7 7' })
  api.text(595, 234, 'rendering what you can', 'good', 20)
  api.rect(440, 260, 310, 160, 'alice')
  api.text(460, 290, 'alice', 'alice', 18, 'start')
  api.text(460, 320, 'my sourdough recipe', 'ink', 18, 'start')
  api.rect(460, 340, 270, 56, 'muted', { dash: '5 6' })
  api.text(595, 364, 'a recipe', 'muted', 16)
  api.text(595, 386, 'open in otherapp', 'muted', 15)
  d.write()
}

// 8. A shared community Lexicon: two event apps and a site widget all read
// the same event and RSVP records, whichever app wrote them.
{
  const d = diagram('GuidelinesCalendarDiagram', {
    w: 800,
    h: 520,
    vars: ['carol', 'alice', 'bob', 'muted', 'ink', 'bg'],
    label:
      "Carol's repo holds a calendar event. Alice's repo holds an RSVP to it, written from Smoke Signal, and Bob's holds one written from atmo.rsvp. All of them use the community.lexicon.calendar Lexicons, so Smoke Signal, atmo.rsvp, and a schedule widget on your own site read the same records, and each one shows the event with both people going.",
  })
  const { api } = d
  ;[
    [20, 'carol', "carol's repo", 'calendar.event', 'book club · thu 7pm', null],
    [280, 'alice', "alice's repo", 'calendar.rsvp', 'going → book club', 'written from Smoke Signal'],
    [540, 'bob', "bob's repo", 'calendar.rsvp', 'going → book club', 'written from atmo.rsvp'],
  ].forEach(([x, c, repo, nsid, value, via]) => {
    api.rect(x, 20, 240, 140, c)
    api.text(x + 16, 48, repo, c, 17, 'start')
    api.rect(x + 16, 62, 208, 80, c)
    api.text(x + 30, 86, nsid, c, 14, 'start')
    api.text(x + 120, 124, value, c, 16)
    if (via) api.text(x + 120, 186, via, 'muted', 14)
    api.arrow(x + 120, 196, x + 120, 236)
  })

  api.rect(20, 240, 760, 56, 'ink', { dash: '7 7' })
  api.text(400, 274, 'community.lexicon.calendar records, on the network', 'ink', 17)
  ;[
    [20, 'Smoke Signal'],
    [280, 'atmo.rsvp'],
    [540, 'a widget on your site'],
  ].forEach(([x, app]) => {
    api.arrow(x + 120, 300, x + 120, 340)
    api.rect(x, 346, 240, 154)
    api.text(x + 16, 374, app, 'ink', 17, 'start')
    api.rect(x + 16, 388, 208, 96, 'carol')
    api.text(x + 120, 416, 'book club · thu 7pm', 'carol', 15)
    api.circle(x + 44, 456, 26, 'alice')
    api.circle(x + 70, 456, 26, 'bob')
    api.text(x + 94, 462, '2 going', 'ink', 15, 'start')
  })
  d.write()
}

// 9. Define your own: a forge's records in its own Lexicons, with private
// repositories in a Space, all under the identity people already have.
{
  const d = diagram('GuidelinesForgeDiagram', {
    w: 800,
    h: 490,
    vars: ['alice', 'bob', 'yours', 'muted', 'ink', 'bg'],
    label:
      "Alice signs in to a code forge with the same identity she uses in every app. Her public records, a repository, an issue, and a pull request, use the forge's own Lexicons, and anyone can read them from any app. A second repository and its issue are in a Space whose members are Alice and Bob, so only they can read it.",
  })
  const { api } = d
  api.text(400, 40, '@alice.example.com: the same identity in every app', 'alice', 18)
  api.arrow(300, 54, 205, 96, 'alice')
  api.arrow(500, 54, 595, 96, 'alice')

  api.rect(20, 100, 370, 230)
  api.text(205, 132, "public, in the forge's own Lexicons", 'yours', 16)
  ;[
    [150, 'repo · my-project'],
    [204, 'issue · build fails on arm64'],
    [258, 'pull · fix the arm64 build'],
  ].forEach(([y, t]) => {
    api.rect(40, y, 330, 44, 'yours')
    api.text(56, y + 28, t, 'yours', 15, 'start')
  })

  api.rect(410, 100, 370, 230, 'bob', { dash: '7 7' })
  api.text(595, 132, 'a Space, for members only', 'bob', 17)
  ;[
    [150, 'repo · secret-project'],
    [204, 'issue · launch checklist'],
  ].forEach(([y, t]) => {
    api.rect(430, y, 330, 44, 'yours')
    api.text(446, y + 28, t, 'yours', 15, 'start')
  })
  api.circle(450, 290, 26, 'alice')
  api.circle(476, 290, 26, 'bob')
  api.text(498, 296, 'members: alice, bob', 'bob', 15, 'start')

  api.arrow(205, 336, 205, 386)
  api.text(205, 414, 'anyone, from any app', 'ink', 18)
  ;[165, 205, 245].forEach((x) => api.circle(x, 452, 30, 'muted'))

  api.arrow(595, 336, 595, 386, 'bob')
  api.text(595, 414, 'only alice and bob', 'bob', 18)
  api.circle(575, 452, 30, 'alice')
  api.circle(615, 452, 30, 'bob')
  d.write()
}
