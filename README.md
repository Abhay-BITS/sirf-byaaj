# Sirf Byaaj (सिर्फ़ ब्याज)

**Keep your FD safe. Invest only the interest.**

Team **Tokenmaxxers**: Abhay Kumar Maddheshiya and Roopal Sharma
Paytm Build for India AI Hackathon, Gurugram. Theme: Investments and Wealth

## The problem

Many people in India keep money in an FD because they are scared of the share market. Fewer than 10 in 100 homes invest (SEBI Investor Survey 2025).

## Our idea

₹1,00,000 in an FD at 6.5% earns about ₹542 a month. We leave the FD alone and invest only some of that ₹542.

**Himmat**, our AI, does the main job:

1. He asks what scares you, by voice or text, in your language.
2. He shows you the March 2020 crash as a 10-second game, with real prices.
3. He picks how much of this month's interest to invest. He starts small and adds more only when you are calm.
4. When the market falls, he talks to you first.

## Try it

**Live app: https://sirf-byaaj.vercel.app** (open it in Chrome)

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.12 or newer, and a key from [console.groq.com/keys](https://console.groq.com/keys).

```bash
cp .env.example .env   # then paste your key in .env
npm start
```

Open http://localhost:3000 in Chrome. There is nothing to install.

## What the AI does

| Job | Model |
|---|---|
| Understand the fear and mood, reply, pick the percent | `openai/gpt-oss-120b` on Groq |
| Turn speech into text | `whisper-large-v3-turbo` on Groq |
| Speak the reply | The voice built into your browser |

Without an AI key, Himmat sleeps and the app does not work. That is on purpose.

## Rules the AI cannot break

These are plain code in [`rules.js`](rules.js), checked by tests:

- Only the interest can be invested. Never the FD.
- Month 1: at most 10% of the interest.
- Scared: cut to half or less. Not sure: never goes up. Calm: goes up by at most 20 points a month.
- Market fell today: never goes up, even if you are calm.
- The person can always stop.
- The AI never picks a share or a fund.

## Put it online

The app runs on [Vercel](https://vercel.com) as it is. Add `GROQ_API_KEY` in the project's Environment Variables, then run `npx vercel --prod`. The key stays on the server and never reaches the browser. Each person can send 30 messages a minute.

## Test it

```bash
npm test
```

The tests use a fake AI, so they need no key.

## What is not real yet

- No real money moves. There is no link to a bank, UPI or Paytm Money yet.
- "Next month" and "Market fell today!" are buttons, so you can see a year in minutes.
- Before real use, SEBI rules must be checked: is picking the amount "investment advice"?

## Data

`public/crash-2020.json` uses Nifty 50 closing prices from Yahoo Finance. The font is [Anek Devanagari](https://github.com/EkType/Anek) (SIL Open Font License). This is a hackathon demo, not an official Paytm app.
