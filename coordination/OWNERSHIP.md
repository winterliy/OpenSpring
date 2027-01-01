# 수정 권한

각 담당은 아래 경로와 본인 인계서만 수정한다. 그 외 모든 파일은 MAIN 소유다. 여러 분야가 쓰는 파일은 담당자에게 변경 요청을 인계한다. 이 표는 작업 규칙이며 파일 시스템 권한을 강제하지 않는다.

| 담당 | 전용 경로 |
| --- | --- |
| A | `wiki.ts` `scripts/wiki-inline-test.mjs` `modules/A/` |
| B | `merge.ts` `merge-core.ts` `reading.ts` `modules/B/` |
| C | `authoring.ts` `studio-tools.ts` `studio.css` `modules/C/` |
| D | `blocks.ts` `features.css` `modules/D/` |
| E | `addons.ts` `media.ts` `modules/E/` |
| F | `runner.ts` `runner.css` `compiler.worker.ts` `js.worker.ts` `sql.worker.ts` `playground.ts` `modules/F/` |
| G | `scripts/crawl.mjs` `modules/G/` |
| H | `bulk.ts` `scripts/index-web.mjs` `modules/H/` |
| I | `relevance.ts` `search.ts` `scripts/relevance-test.mjs` `modules/I/` |
| J | `youtube.ts` `modules/J/` |
| K | `answers.ts` `answers.css` `suggest.ts` `topics.ts` `modules/K/` |
| L | `rich.ts` `rich.css` `modules/L/` |
| M | `workspace.ts` `modules/M/` |
| N | `members.ts` `modules/N/` |
| O | `planner.ts` `my.ts` `my.css` `modules/O/` |
| P | `spaces.ts` `spaces.css` `community.ts` `modules/P/` |
| Q | `inbox.ts` `modules/Q/` |
| R | `forum.ts` `publish.ts` `modules/R/` |
| S | `broadcast.ts` `modules/S/` |
| T | `modules/T/` |
| U | `modules/U/` |
| V | `places.ts` `modules/V/` |
| W | `modules/W/` |
| X | `admin.ts` `admin.css` `modules/X/` |
| Y | `index.html` `style.css` `modules/Y/` |
| Z | `scripts/studio-test.mjs` `scripts/runner-test.mjs` `modules/Z/` |
| AA | `modules/AA/` |
| AB | `modules/AB/` |
| AC | `account.ts` `login.ts` `login.css` `settings.ts` `scripts/member-test.mjs` `modules/AC/` |
| AD | `modules/AD/` |
| AE | `modules/AE/` |
| AF | `modules/AF/` |
| AG | `scripts/quality-test.mjs` `modules/AG/` |
| AH | `portal.css` `shell.ts` `modules/AH/` |
| AI | `about.ts` `about.css` `projects.ts` `projects.css` `repositories.json` `modules/AI/` |
| AJ | `catalog.ts` `directory.ts` `modules/AJ/` |

기준 커밋에서 MAIN이 관리하는 파일

- `.github/CODEOWNERS`
- `.github/workflows/pages.yml`
- `.gitignore`
- `README.md`
- `STUDIO.md`
- `TASKS.md`
- `build.go`
- `cloud.css`
- `cloud.ts`
- `hub.css`
- `hub.ts`
- `limits.ts`
- `main.ts`
- `package-lock.json`
- `package.json`
- `portal.ts`
- `public/brand/openspring-dark.svg`
- `public/brand/openspring-icon.svg`
- `public/brand/openspring.svg`
- `public/brand/spring-writer-dark.svg`
- `public/brand/spring-writer-icon.svg`
- `public/brand/spring-writer.svg`
- `public/media/.gitkeep`
- `public/web-index.json`
- `scripts/catalog.mjs`
- `scripts/merge-test.mjs`
- `services.ts`
- `supabase/migrations/20270101113735_wiki_storage.sql`
- `supabase/migrations/20270101113755_wiki_publish.sql`
- `supabase/migrations/20270101115357_native_admin.sql`
- `supabase/migrations/20270101115432_qualify_audit_actor.sql`
- `supabase/migrations/20270101120249_member_portal.sql`
- `supabase/migrations/20270101120759_community_spaces.sql`
- `supabase/migrations/20270101121925_wiki_archive.sql`
- `supabase/migrations/20270101122045_wiki_media.sql`
- `supabase/migrations/20270101124024_service_hub.sql`
- `supabase/migrations/20270101132020_topics_and_notebooks.sql`
- `supabase/migrations/20270101133254_line_changes.sql`
- `supabase/migrations/20270101134623_pause_checkout_and_streaming.sql`
- `supabase/migrations/20270101141336_wiki_governance_and_portal_pages.sql`
- `test.mjs`
- `validate.rs`
