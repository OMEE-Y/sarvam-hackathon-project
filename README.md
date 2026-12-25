<div align="center">

# चिट्ठी Chitthi

### अपनी भाषा में बोलिए, उनकी भाषा में पहुँचे

**Speak yours, they hear theirs.** Voice letters and two-way conversations across Indian languages.

Built with

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://assets.sarvam.ai/assets/brand/logos/sarvam-wordmark-white.svg">
  <img alt="Sarvam AI" src="https://assets.sarvam.ai/assets/brand/logos/sarvam-wordmark-black.svg" width="180">
</picture>

Sarvam Year-End Hackathon · Track: **Call Family More** (Resolution 06)

Next.js · TypeScript · Tailwind CSS · MongoDB

[Live App](https://chitthi-voice.vercel.app) · [Demo Post on X](https://x.com/omee_y/status/2136384613778084308)

</div>

---

## The problem

Lots of us grew up away from our grandparents' language. The love is there, the words aren't.
So calls get short, and their stories never get written down.

"Call family more" is an easy resolution to make. It's hard to keep when you can't say what you mean.

## How Chitthi answers it

| What stops the call | What Chitthi does |
|---|---|
| "I forget" | Shows who is due, birthdays, a streak and calendar reminders |
| "I can't speak their language well" | Turns your words into theirs, with a voice |
| "They won't install an app" | They open a link, listen, and reply by speaking |
| "I don't know what to say" | Suggests questions, writes a letter from rough points, suggests replies |
| "Their stories will be lost" | Records them in their own voice, with a written copy |

## Who it's for

- A grandchild who grew up in another state and wants to talk to Nani properly
- A student or worker living away from home
- A family with two mother tongues, like after an inter-state marriage
- An elder who finds reading hard and wants a notice or wedding card read out
- Anyone who wants to keep family history
- Friends or old teachers you'd like to thank in their language

## Features

| Screen | What you get | Sarvam APIs |
|---|---|---|
| **लिखिए** Write | Speak or type, AI letter writer and polish, tone, 10 festival and occasion templates, English-letter reading, postcard, audio download | Saaras v3, Mayura, Bulbul, Sarvam 105B, Transliterate |
| **Share link** | A page they open without an app, kept for 14 days | Bulbul |
| **Voice replies** | They speak (up to 28s, 3 replies per letter), you read it in your language and hear their voice | Saaras v3, Mayura |
| **डाक** Inbox | Replies, AI reply suggestions, delete a link any time | Sarvam 105B, Bulbul |
| **साथ** Live talk | Two people, two languages, one phone | Saaras v3, Mayura, Bulbul |
| **पढ़िए** Read | Photo or PDF of a letter or notice, read aloud and explained | Document AI, Mayura, Bulbul, Sarvam 105B |
| **बात** Ideas | Questions to ask on a call, plus ask anything | Sarvam 105B, Bulbul |
| **यादें** Memories | Record stories up to 5 minutes, titled, searchable, translated | Saaras v3, Sarvam 105B, Mayura |
| **परिवार** Family | Reminders, birthdays, streak, profile, backup | None, runs in the browser |

Also: landing page (`chitthi-film-720p.mp4` demo section), light and dark themes, mobile-first layout.

- **Languages:** Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia and English.
- **Voices:** Bulbul v3 speakers in every language, plus a few Bulbul v4 Flash personas for Hindi and English.

## How it works

```mermaid
flowchart LR
  A["You speak / type"] --> B["Saaras v3<br/>speech to text"]
  B --> C1["Sarvam 105B<br/>compose / polish"]
  C1 --> C2["Mayura<br/>translation"]
  C2 --> D["Bulbul<br/>voice"]
  D --> E["Share link<br/>(/l/id)"]
  E --> F["They listen &<br/>reply by voice"]
  F --> B2["Saaras v3 +<br/>Mayura"]
  B2 --> G["Your inbox"]

  P["Photo / PDF notice"] --> Q["Document AI<br/>extract text"]
  Q --> R["Sarvam 105B<br/>plain explanation"]
  R --> S["Mayura + Bulbul<br/>read aloud"]
```

## Run it

You need Node 20.19 or newer and a key from [Sarvam's Indus dashboard](https://indus.sarvam.ai).

```bash
git clone https://github.com/OMEE-Y/chitthi.git
cd chitthi
npm install
cp .env.example .env    # paste your key after SARVAM_API_KEY=
npm run dev             # http://localhost:3000
```


| Variable | Needed? | What it does |
|---|---|---|
| `SARVAM_API_KEY` | Yes | Your Sarvam key |
| `MONGODB_URI` | For share links when deployed | Stores shared letters. Empty locally means the `.data` folder |


## Deploy on Vercel

1. Import the repo. Vercel detects Next.js.
2. Add `SARVAM_API_KEY` and `MONGODB_URI` (a free MongoDB Atlas cluster is enough). Don't set `DEMO`.
3. In Atlas, allow network access from Vercel.
4. Deploy, then send yourself a letter and reply to it from your phone.


## Project structure

```
app/             landing page, /app, /l/[id], API routes
components/      UI pieces and the seven screens
lib/client/      audio, storage, API helpers
lib/server/      Sarvam calls, prompts, shared letters
lib/schemas.ts   input validation (zod), used by forms and API
```

## Accessibility

- Larger text toggle and dark theme
- Big touch targets, visible keyboard focus, skip link
- Labelled fields, errors and status messages announced to screen readers
- Animations stop if your device asks for reduced motion
- Every letter can be heard as well as read


## Privacy and safety

- No accounts. Your family list, letters and stories stay in your browser.
- A **shared** letter is stored on the server for 14 days: text, audio, the two names and any replies.
- Anyone who has the link can hear the letter. Only the sender's browser can see replies.
- The key to your inbox lives in that browser. Clear its data and you lose access to the replies.
- Audio, text and scans are sent to Sarvam for processing.
- Ask people before you record them.
- AI can misread and mistranslate. Check dates, amounts and medicine names on the original.

## License

[MIT](LICENSE). The Sarvam name and logo belong to Sarvam AI and aren't covered by this license
