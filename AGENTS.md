# Repository instructions

이 저장소는 EMTforge 교육용 응급의료 시뮬레이터 프로젝트다. 제품 방향과 세부 원칙은 저장소 루트의 `PROJECT_GUIDELINES.md`에 정의되어 있다. EMTforge 기능을 수정하기 전에 이 파일과 `PROJECT_GUIDELINES.md`를 먼저 읽는다.

## 허용 도구

프로젝트 기획·개발·검토에는 **Claude, ChatGPT, GitHub만 사용한다.** GitHub `main`이 코드의 기준 원본이다. 같은 파일을 여러 AI가 동시에 수정하지 않는다. 한 AI의 변경이 GitHub에 반영된 뒤 다른 AI가 검토한다. 사용하지 않을 외부 플랫폼의 전용 워크플로를 새 작업의 필수 조건으로 만들지 않는다.

## Current simulator architecture

- Main simulator: `public/emtforge.html` (self-contained vanilla HTML/JS page).
- Root route: `src/routes/index.tsx` redirects `/` to `/emtforge.html`.
- Implement simulator gameplay changes in `public/emtforge.html` unless a separate architecture proposal justifies otherwise.
- Do not rewrite the simulator in React or wrap it in an iframe as an incidental feature change. Preserve saved profiles, existing routes, responsive layouts, and device safe-area behavior.
- Existing integrations and generated files may still be used by the current application. Do not delete or replace them merely because the project no longer uses the platform that originally generated the project. Inspect dependencies and propose a migration before removing them.

## Change management

- Read the latest files from GitHub `main` before editing; do not rely on stale chat snippets.
- Keep changes minimal and within the user's request. Avoid unrelated refactors.
- Never rewrite published Git history with force push, rebase, amend, or squash.
- Preserve stable IDs and stored-data formats. For schema or persistence changes, provide compatibility, migration, and rollback plans.
- Do not alter database schemas, migrations, or generated files without first understanding their generation and deployment path and documenting risks.
- Never commit API keys, passwords, tokens, or server secrets. If a secret is exposed, revoke and rotate it; deleting the visible copy is not sufficient.
- Report exactly which checks were run. Do not claim that an unrun test, build, browser check, commit, or deployment succeeded.

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`. Run it after changing code and fix each finding rather than disabling rules or adding ignores.

Common findings:

- Unhandled promise: `await` it, return it, or handle it with `.catch()`.
- `as` cast: validate the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values, and refs in an effect or handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: consider moving a component, hook, or helper into its own file, but do not restructure the standalone simulator without a separate plan.

## Project guidance

`PROJECT_GUIDELINES.md` is the authoritative product, clinical, education, architecture, AI-collaboration, and QA guideline. Follow it together with this file. When instructions conflict, prioritize patient safety, current verified Korean laws and official clinical guidance, then preservation of existing working behavior. Record unresolved conflicts instead of guessing.
