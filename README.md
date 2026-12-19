# NotebookLM-Youtube Skill

YouTube 인기 영상 URL 일괄 수집 → NotebookLM 소스 통합·보완·내보내기(본문 전사 + 소스 가이드) → 사실 기반 `research_brief.md` 작성을 한 번에 수행하는 범용 AI 에이전트 스킬입니다.

별도의 API 키, Python/Node 패키지 설치, 쿠키 파일 없이 **사용자 본인의 브라우저 로그인 세션**에서 동작하는 순수 JavaScript 스크립트 2개와 `SKILL.md`로 구성되어 있습니다.

## 폴더 구조

```text
NotebookLM-Youtube/
├── .gitignore
├── LICENSE
├── README.md
├── SKILL.md
├── references/
│   └── research_brief_template.md
└── scripts/
    ├── youtube_link_extractor.js        # YouTube 검색/채널/재생목록 일반 영상 URL 추출
    └── notebooklm_source_extractor.js   # NotebookLM 전사 본문 + 소스 가이드 병렬 추출(.md)
```

## 다른 Gemini / 에이전트 사용자가 사용하는 방법

### 1. Antigravity / 로컬 에이전트 (권장)

1. 저장소를 클론하거나 ZIP으로 내려받습니다.
   ```bash
   git clone https://github.com/nanbada/NotebookLM-Youtube.git
   ```
2. 사용 중인 에이전트의 스킬 디렉터리에 복사(또는 심볼릭 링크)합니다.
   - **Antigravity**: `~/.gemini/config/skills/notebooklm-youtube/`
   - **기타 `SKILL.md` 호환 에이전트(Gemini CLI, Claude Code 등)**: 해당 도구의 커스텀 스킬 경로
   ```bash
   cp -r NotebookLM-Youtube ~/.gemini/config/skills/notebooklm-youtube
   ```
3. 에이전트에게 다음처럼 요청하면 스킬이 자동 로드됩니다.
   - `"<주제> 유튜브 자료조사해서 research_brief.md 만들어줘"`
   - `"이 NotebookLM 노트북 소스들을 마크다운으로 추출해줘"`

### 2. 웹 Gemini 사용자 (스킬 로더가 없는 환경)

웹 Gemini는 로컬 스킬 폴더를 직접 설치할 수 없으므로 아래 방식으로 활용합니다.

1. `SKILL.md`와 `references/research_brief_template.md` 내용을 **Gem의 지침(Instructions)** 또는 대화 프롬프트로 붙여넣습니다.
2. YouTube URL 수집 및 NotebookLM 마크다운 추출은 아래 **3. 브라우저 직접 실행**으로 수행한 뒤, 내려받은 `*_전사_YYYYMMDD.md` 파일을 Gemini(또는 Gem)에 첨부하여 분석합니다.
3. 특정 노트북 결과물을 함께 봐야 할 경우, NotebookLM의 자체 **공유(Viewer/Editor)** 기능으로 노트북 링크를 별도로 공유합니다. (개인 계정 vs 비즈니스/엔터프라이즈 계정 간 공유 제한에 유의하세요.)

### 3. 브라우저 DevTools 콘솔에서 직접 실행 (의존성 0)

#### A. YouTube 일반 영상 URL 일괄 추출
1. YouTube에서 검색 결과(`/results`), 채널 `[동영상]` 탭, 또는 재생목록을 열고 원하는 만큼 스크롤합니다.
2. 개발자 도구(`F12` / `Cmd+Option+I`) → `Console` 탭에 `scripts/youtube_link_extractor.js` 내용을 붙여넣습니다.
3. 아래 명령을 실행합니다.
   ```js
   await extractYouTubeLinks({ maxCount: 30, copyToClipboard: true, showAlert: true });
   ```
   - 쇼츠(`/shorts/`), 광고, 숨김 항목, 셸프를 자동으로 제외하고 `https://www.youtube.com/watch?v=<id>` 형식만 중복 제거해 반환·복사합니다.

#### B. NotebookLM 소스 전사 + 소스 가이드 일괄 추출
1. `https://notebooklm.google.com/notebook/<uuid>` 화면을 엽니다. (오류 시 한 번 새로고침 후 실행하세요.)
2. `Console` 탭에 `scripts/notebooklm_source_extractor.js` 내용을 붙여넣습니다.
3. 아래 명령을 실행합니다.
   ```js
   await extractNotebookLMSources({ mode: 'both', tidy: true, download: true });
   ```
   - `mode`: `'both'`(본문 + 소스 가이드) · `'body'`(본문만) · `'guide'`(소스 가이드만)
   - `tidy`: `true` 시 CJK 띄어쓰기, 중복 URL, 단순 인용 숫자 등을 자동 정리합니다.
   - 완료되면 `<노트북제목>_전사_YYYYMMDD.md` 파일이 자동 다운로드됩니다.

> **참고**: `scripts/*.js` 파일을 원하는 경우 Chrome 북마크릿으로 감싸서 클릭 한 번으로 실행할 수도 있습니다.

## 주요 스크립트 옵션 요약

| 스크립트 | 함수 | 주요 옵션 |
| :--- | :--- | :--- |
| `scripts/youtube_link_extractor.js` | `extractYouTubeLinks(options)` | `onlyViewport` (기본 `false`), `maxCount` (기본 `0` = 전체), `copyToClipboard` (기본 `false`), `showAlert` (기본 `false`) |
| `scripts/notebooklm_source_extractor.js` | `extractNotebookLMSources(options)` | `mode` (`'both'`/`'body'`/`'guide'`), `tidy` (기본 `true`), `workers` (기본 `3`), `download` (기본 `false`) |

## 주의사항 및 제한

- **보안/인증 분리**: 각 사용자가 자신의 Google/NotebookLM 로그인 세션으로 직접 실행합니다. 쿠키, 토큰, 개인 노트북 ID, API 키를 저장소에 커밋하지 마세요.
- **저작권 및 이용약관**: YouTube 영상 자막·메타데이터 수집 및 NotebookLM 활용·재배포 시 각 플랫폼의 이용약관과 원작자 저작권을 준수하세요. 내려받은 `01_sources/`, `02_brief/`, `*_전사_*.md`는 `.gitignore`에 기본 제외되어 있습니다.
- **비공식 내부 RPC 의존**: `notebooklm_source_extractor.js`는 브라우저 내부 `batchexecute` RPC(`rLM1Ne`, `hizoJc`, `tr032e`)를 사용합니다. Google이 NotebookLM 웹 UI 내부 스펙을 변경할 경우 스크립트 업데이트가 필요할 수 있습니다.
- **저장소 공개 범위**: 현재 원격 저장소가 `PRIVATE`인 경우, 다른 사용자가 클론하려면 GitHub `Settings → Collaborators`에 초대하거나 저장소를 `Public`으로 전환해야 합니다.

## 라이선스

[MIT License](LICENSE) © 2026 nanbada
