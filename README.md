<div align="center">

<img src="docs/logo.jpg" width="110" alt="Puldosh logo">

# Puldosh

**A money tracker inside Telegram that understands plain words and voice messages, in Uzbek, Russian and English.**

[**Try it in Telegram**](https://t.me/puldoshbot)

[![Tests](https://github.com/mabdumalikov/puldosh/actions/workflows/test.yml/badge.svg)](https://github.com/mabdumalikov/puldosh/actions/workflows/test.yml) ![License: MIT](https://img.shields.io/badge/license-MIT-c9a227)

</div>

## Why I made it

I wanted to track what I spend and receive without filling in forms, and get weekly and monthly reports. With Puldosh you write it the way you would say it, and the bot does the counting.

| You send | Puldosh saves |
|---|---|
| `25000 coffee` | Spending, 25 000 so'm, Food |
| `+500000 maosh` | Income, 500 000 so'm, Salary |
| `$12 book` | Spending, $12, Study |
| *taxi was 12 thousand and lunch 30 thousand* | Two separate entries |
| A voice message | The same, from speech |

## What it does

- **Reports** for the day, week and month: income, spending, balance, and categories. Weekly and monthly ones also show the change from last time.
- **Limits** per day, week or month for each category. Every spending shows how much is left.
- **Automatic messages** in the evening: limit results from 23:58 and reports from 23:59, Tashkent time.
- **Month-end carry-over:** asks whether to continue with the money left from last month.
- **Any date:** write `20 december` or pick a day from a calendar.
- **Easy fixes:** every entry has Delete and Edit buttons, and the bot remembers a corrected category.
- **Two currencies,** so'm and US dollars, counted separately.

## Security and privacy decisions

| Risk | What the bot does |
|---|---|
| Someone could send fake updates to the bot | Every webhook request must carry a secret token, or it is refused. |
| One user could reach another user's entries | Every read, edit and delete of an entry checks the user's ID as well as the entry's. A test covers this. |
| Text from a user could break a query or a message | Values are passed to the database as parameters, and notes are escaped before they are shown. |
| The AI could return something wrong | Amounts, currencies, categories and dates are checked before saving, and each saved entry is shown with a Delete button. |
| One person could use up the free AI quota | Each user has a daily limit for AI messages. Simple entries work without AI. |
| Keys could leak through the code | Tokens and keys are Cloudflare secrets and are not in this repository. |
| People may want their data gone | `/delete` erases the user's entries, limits and settings. |

**What is stored:** the Telegram user ID, language and settings, plus each entry's amount, category, date and short note. Voice messages are not stored. AI services (Cloudflare Workers AI, and Google Gemini for voice) process messages to read them.

## How it works

```mermaid
flowchart LR
  U[User in Telegram] -->|text or voice| B[Bot<br>Cloudflare Worker]
  B -->|voice| G[Gemini<br>Whisper as backup]
  B -->|whole sentences| A[Workers AI]
  B <-->|entries and limits| D[(D1 database)]
  C[Cron triggers] -->|every evening| B
  B -->|replies and reports| U
```

| Part | File |
|---|---|
| The bot | `bot/worker.js` |
| Tests, with a fake Telegram and an in-memory database | `bot/worker.test.mjs` |

It has no framework and no dependencies, and runs on free plans. `bot/worker.js` is the deployed code with its layout expanded, so many names in it are short.

## Run it yourself

**The tests:** `node --test bot/worker.test.mjs` (Node 22.13 or newer).

**Your own copy:**
1. Create a bot with [@BotFather](https://t.me/BotFather) and a D1 database in Cloudflare.
2. Put the database ID in `wrangler.toml`. In `bot/worker.js`, change the name `Puldosh` to yours.
3. Run `npx wrangler secret put BOT_TOKEN`. For better voice recognition, add a `GEMINI_KEY` secret too.
4. Run `npx wrangler deploy`, then open `/setup` on the worker's address once.

## Credits

Idea, product decisions and testing by [Mustafo Abdumalikov](https://mustafo.pages.dev). The code was written with [Claude](https://claude.ai).

Released under the [MIT License](LICENSE).
