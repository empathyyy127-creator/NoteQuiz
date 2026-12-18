# NoteQuiz

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Built with React and Vite](https://img.shields.io/badge/React-Vite-61DAFB?logo=react)](https://vitejs.dev/)

**NoteQuiz** is a minimal, open-source, local-first quiz app. Turn a Markdown question bank into a practice session, then revisit the questions you missed. No account, backend, telemetry, or cloud sync.

## Why NoteQuiz?

Rereading notes is easy; finding out what you can recall without looking is harder. NoteQuiz gives you a short feedback loop: answer one question, see why, and keep the mistakes that need another pass. Your question bank stays in a text file you can edit and keep.

## Features

- **Markdown import:** paste text, choose a UTF-8 `.md` or `.txt` file, or load the [five-question sample bank](src/sample.md).
- **Three question types:** single choice, multiple choice, and short-answer flashcards.
- **One question at a time:** automatic grading for choice questions, self-grading for flashcards, and progress and accuracy for the current round.
- **Mistake review:** wrong answers are saved automatically. Practice just your mistakes and mark questions as mastered when you want to remove them.
- **Local storage and export:** keep your bank, progress, and settings in your browser; export mistakes as re-importable Markdown.
- **Responsive layout:** designed for desktop and phones, with light and dark themes.

<!-- Add real screenshots when available:
![NoteQuiz home](docs/screenshot-home.png)
![A NoteQuiz practice session](docs/screenshot-quiz.png)
-->

## Quick start

Install a supported Node.js LTS release, such as Node.js 22.12 or newer on the 22.x line. In the project directory:

```sh
npm install
npm run dev
```

Open the address shown in your terminal, usually `http://localhost:5173`. Select **Load sample bank**, then **Start practice**.

```sh
npm test         # Run the core tests
npm run build    # Type-check and build to dist/
npm run preview  # Serve the production build locally
```

To deploy, serve `dist/` on a static host. Do not open the built index page directly with `file://`. There is no service worker, so the app must load from its host before you can use it.

## Markdown format

```markdown
# Web fundamentals

## [Single] What does HTTP status 404 mean?
A. Internal server error
B. The requested resource was not found
C. Authentication is required
Answer: B
Explanation: 404 means the server could not find the requested resource.

## [Multiple] Which are core technologies of the web platform?
A. HTML
B. PostgreSQL
C. CSS
D. JavaScript
Answer: A,C,D
Explanation: HTML describes the structure, CSS styles it, and JavaScript adds behavior.

## [Card] What does idempotency mean?
Answer: Repeating an operation has the same intended effect as performing it once.
Explanation: For example, deleting the same resource twice leaves it deleted.
```

- The `# Bank title` is optional. Each question starts with `## [Single]`, `## [Multiple]`, or `## [Card]`, followed by a one-line prompt.
- Write choice options as `A. Option text` with distinct uppercase letters A–Z. Provide one correct choice for a single-choice question and at least two for a multiple-choice question.
- Cards use a reference answer instead of options. Card answers and optional explanations may span multiple lines. Headings and field labels are reserved syntax. Checkbox options, images, and embedded HTML are not supported.
- Existing Chinese-format banks remain compatible. See the supported labels in [the parser](src/markdown.ts).
- Import up to 1,000 questions and 512 KiB per bank. Invalid imports leave your previous bank unchanged.

## Keyboard shortcuts

- **1–9:** select a single-choice answer or toggle an option in a multiple-choice question.
- **Enter:** check a multiple-choice answer, reveal a card, or advance after grading. When a button or link has focus, Enter activates that control normally.
- **M:** mark a correctly answered question as mastered during mistake review.
- Shortcuts do not intercept typing in inputs or text areas.

## Where your data lives

NoteQuiz uses browser \`localStorage\`. Each bank keeps its own graded round progress, and mistake review has a separate round. Imports add to your library rather than replacing other banks. Reopening an identical import reuses its existing bank. Removing a bank removes its round, but keeps questions already in Mistakes. Unconfirmed selections and drafts are not saved.

On the same browser and origin, v0.2 reads your existing v0.1 bank, progress, mistakes, and theme. The old save is not overwritten. Different browsers or origins do not share data, and clearing site data deletes it. Keep original Markdown and export important mistakes. Use one tab at a time; this version does not merge edits across tabs.

## Tech stack

React and TypeScript on Vite, Tailwind CSS for styling, and browser `localStorage` for persistence. See [src/](src/) for the app and [tests/](tests/) for the core regression tests.

## Roadmap

These are proposed milestones, not release commitments.

| Version | Scope |
| --- | --- |
| **v0.1 · Available** | Import, practice, mistake review, Markdown export, and basic line-numbered import errors. |
| **v0.2 · Available** | Multiple banks with separate progress, actionable import errors, and practice shortcuts. |
| **v0.3 · Planned** | KaTeX math rendering and code highlighting. |
| **v0.4 · Planned** | Anki-friendly CSV/TSV export and a static deployment guide for GitHub Pages and Vercel. |

Tags and spaced-repetition reminders are later ideas, not part of the MVP.

## Contributing

Bug reports and pull requests are welcome. For a parsing issue, include the smallest failing Markdown example, what you expected, and what happened. Use sample data, not a private question bank. Before opening a pull request, run `npm test` and `npm run build`.

## License

[MIT](LICENSE).
