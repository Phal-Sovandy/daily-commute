# Contributing

Thanks for helping. Small changes are welcome: a missing tree, a wrong wall colour, a better Khmer sentence.

## Set up

```bash
npm ci
npx playwright install chromium
npm start
```

If you already have Chrome, you can skip the second line and set `CHROME_PATH` to it.

## Make a change

1. Find something to do in the [issues](https://github.com/Phal-Sovandy/daily-commute/issues) or the [help wanted list](README.md#what-is-next-help-wanted). Comment on the issue so two people do not do the same work. Open an issue first if the change is big.
2. Fork the repository, and make a branch from `main` (see below).
3. Find the right file in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
4. Look at your work with `npm run look` or in the browser, from rider height.
5. Run `npm run check`, `npm test` and `npm run format`.
6. Open a pull request to `main` with a picture from before and one from after. Write `Closes #12` in it to close issue 12 when it is merged.
7. Vercel adds a preview link to the pull request, so anyone can play your version before it is merged. For a pull request from a fork, the maintainer may have to approve the preview first.

## Branches

`main` is always playable, and it is what the live game runs. Nobody works on it directly: every change comes from a short branch, through a pull request, with the checks passing. Branches are deleted after they are merged.

| Name          | For                                                    | Example                |
| ------------- | ------------------------------------------------------ | ---------------------- |
| `feature/...` | Something new                                          | `feature/night-riding` |
| `fix/...`     | A bug, or something that does not match the real place | `fix/idg-door-colour`  |
| `docs/...`    | Text only                                              | `docs/khmer-readme`    |

Keep one subject in each branch. Small pull requests are merged faster.

## Rules

- **Make it yourself, in code.** Do not add downloaded models, textures, photos, fonts or sounds. Even free ones often forbid sharing the file itself.
- **No real brands**, logos, adverts, number plates or phone numbers.
- **No private people.** Students in the game are nobody in particular.
- **Match the real campus.** If you change a building, say how you know, for example "I study there" or with your own photo in the pull request. Do not commit the photo.
- **Keep it fast.** It should run on a student laptop.

## Working with a coding agent

Agents should read [AGENTS.md](AGENTS.md). Claude Code picks it up through `CLAUDE.md` and finds the skills in `.claude/skills/` by itself. You are responsible for what you submit, so play your change before you send it.

By contributing you agree that your work is shared under the [MIT licence](LICENSE).
