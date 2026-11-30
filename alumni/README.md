# 서울국제고등학교 동문회 웹사이트 개발·운영 안내

학교 로고로 시작하는 첫 화면에서 스크롤하거나 입장 버튼을 누르면 동문회 홈페이지가 열립니다. 국문·영문 표어는 첫 화면과 국GPT의 학교 안내가 함께 참조하는 [표어 파일](lib/school.ts)에 있습니다.

> 가슴은 한국에, 눈은 세계로  
> Our Hearts in Korea, Our Eyes to the World

[공개 홈페이지](https://sghs-alumni-journal.cozy-cod-5480.chatgpt.site) · [GitHub 저장소](https://github.com/HelloEgg/SGHS)

## 로컬 실행

Node.js 22.13 이상과 npm이 필요합니다. 저장소를 받은 뒤 `alumni` 디렉터리에서 작업합니다.

```sh
git clone https://github.com/HelloEgg/SGHS.git
cd SGHS/alumni
npm run install:ci
npm run build
```

처음 빌드하면 로컬 D1·R2 바인딩이 적힌 `dist/server/wrangler.json`이 생성됩니다. 새 로컬 DB에는 아래 마이그레이션을 순서대로 한 번씩 적용합니다. 기존 DB에서는 아직 적용하지 않은 파일부터 실행합니다.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_closed_blizzard.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_member_field_visibility.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_news_photos.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_editable_news.sql
```

로컬 설정 파일을 만들고 개발 서버를 시작합니다. 복사 명령은 이미 존재하는 설정 파일을 보호합니다.

```sh
node -e "const fs=require('node:fs'); fs.copyFileSync('.dev.vars.example','.dev.vars',fs.constants.COPYFILE_EXCL)"
npm run dev
```

브라우저에서 터미널에 표시된 로컬 주소를 엽니다. 기본 포트는 5173입니다. 로컬 D1 데이터는 `.wrangler/state/`에 저장되며 서버를 다시 시작해도 유지됩니다.

### 회원 승인 흐름 확인

1. 루프백 주소에서 실행하는 개발 서버의 `.dev.vars`에 `SITES_TRUST_IDENTITY=true`를 설정합니다. 관리자 화면도 확인하려면 `ADMIN_EMAILS=seedy@sites.test`를 설정합니다. 이 이메일은 로컬 로그인 모의 계정입니다. 설정을 바꾼 뒤 개발 서버를 다시 시작합니다.
2. `/join`에서 로그인하고 이름, 기수, 직업, 소개글을 입력해 신청합니다. 이메일은 로그인한 계정에서 가져옵니다. 학위별 학교·학과와 동문 검색 공개 여부도 여기서 설정합니다.
3. `/account`에서 승인 대기 상태를 확인한 후 `/admin`에서 해당 신청을 승인합니다. 승인된 계정으로 `/gpt`에서 학교 표어를 묻거나 가입할 때 입력한 기수로 동문을 검색합니다.

동문 검색과 항목별 공개 설정을 자동으로 확인하려면 `npm run build` 후 `npm run test:directory`를 실행합니다. 테스트는 별도의 로컬 DB와 가상 회원을 사용합니다.

사진이 있는 소식의 게시·수정·삭제와 권한 검사는 빌드 후 `npm run test:news`로 확인합니다. 이 검사는 임시 DB와 파일 저장소를 사용합니다.

모의 로그인은 개인 PC의 `npm run dev`에서 제공합니다. `npm start`는 빌드한 Worker를 미리 보는 명령입니다. 운영 서비스의 로그인은 Sites가 담당합니다.

## 서버 환경 설정

운영 값은 해당 Site의 서버 환경 변수·시크릿 설정에서 관리합니다. 공개 저장소에는 이름과 빈 값이 담긴 [예시 파일](.dev.vars.example)만 포함합니다.

운영 국GPT의 키를 연결하려면 Codex에서 OpenAI Developers 플러그인을 활성화한 뒤 ‘서울국제고 동문회 국GPT에 운영 API 키를 연결해줘’라고 요청합니다. 키 발급을 승인하면 Codex가 Sites의 서버 시크릿 `OPENAI_API_KEY`에 저장하고 배포에 적용합니다. 키 문자열은 채팅에 입력할 필요가 없습니다.

기존 키를 개인 PC에서 시험할 때는 Git이 무시하는 `.dev.vars`의 `OPENAI_API_KEY=` 뒤에 값을 입력하고 개발 서버를 다시 시작합니다. 이 파일은 로컬 서버에만 적용됩니다. GitHub에 올라가는 `.dev.vars.example`에는 빈 값만 둡니다.

| 변수 | 운영 설정 |
| --- | --- |
| `SITES_TRUST_IDENTITY` | Sites가 인증 헤더를 검증하고 전달하는 운영 환경에서 `true`로 설정합니다. 외부 요청이 Worker에 직접 도달하는 호스팅에서는 비활성 상태를 유지합니다. |
| `ADMIN_EMAILS` | 가입 승인·반려, 공지 게시, 문의·기부 기록 관리를 맡을 운영진의 ChatGPT 로그인 이메일을 쉼표로 구분합니다. 비어 있으면 관리자 권한을 가진 계정이 없습니다. |
| `OPENAI_API_KEY` | 국GPT의 OpenAI Responses API 호출에 쓰는 서버 시크릿입니다. 키를 연결하기 전에도 승인 회원은 기본 안내와 기수·이름·직업·전공 검색을 이용할 수 있습니다. |
| `OPENAI_MODEL` | 모델을 바꾸려면 해당 API 프로젝트가 이용할 수 있는 Responses API 함수 호출 지원 모델 ID를 지정합니다. 기본값은 `gpt-4.1-mini`입니다. |
| `TOSS_CLIENT_KEY` | 토스페이먼츠 결제창용 API 개별 연동 클라이언트 키입니다. 카드 주문을 생성하면 결제창 초기화를 위해 브라우저에 전달됩니다. |
| `TOSS_SECRET_KEY` | 같은 상점·모드의 시크릿 키입니다. 서버가 원화 주문 금액과 토스페이먼츠 승인 결과를 대조할 때 사용합니다. |

로그인한 방문자는 가입을 신청할 수 있습니다. 승인 여부는 서버에서 요청마다 확인합니다. 국GPT의 동문 검색 결과에는 공개에 동의한 승인 회원의 이름, 기수, 직업을 표시합니다. 내 계정에서 이메일과 학력의 공개 여부를 각각 선택합니다. 기존 회원의 두 설정은 모두 꺼진 상태로 시작합니다. 동문 한 명을 특정해 요청하면 동의한 항목만 조회하며, 학력 공개에 동의한 경우 학교·학과로도 검색할 수 있습니다. 동문 조회는 서버에서 직접 처리하고 후속 질문은 현재 설정을 다시 확인합니다. 모델을 연결하면 일반 질문과 최근 대화 일부가 OpenAI로 전송되며 동문 조회 답변은 해당 문맥에서 제외합니다.

기부 금액은 10만 원, 100만 원, 500만 원, 1,000만 원 또는 직접 입력할 수 있습니다. 최소 금액은 10만 원입니다. 결제 키를 연결하기 전에는 기부 의사와 연락처를 약정으로 접수합니다. 카드 결제는 같은 모드의 두 키를 설정한 뒤 이용할 수 있습니다. 운영 전 테스트 상점 키로 성공·취소를 점검하고, 실제 결제에는 동문회 상점의 운영 키를 사용합니다. [토스페이먼츠 결제창 연동 문서](https://docs.tosspayments.com/guides/v2/payment-window/integration)

## DB와 배포

회원 신청·공개 설정, 문의, 기부, 관리자 게시물, 요청 횟수 제한에 D1 바인딩 `DB`를 사용합니다. [테이블 정의](db/schema.ts)와 [서비스 테이블](db/services.ts)을 바꾸면 `npm run db:generate`로 새 SQL을 생성하고 로컬 DB에 적용해 확인합니다. 첫 마이그레이션에 사용한 명령의 `--file` 인수를 새 파일 경로로 바꿉니다. 생성된 SQL과 `drizzle/meta/`를 함께 버전 관리합니다.

동문회 소식에 첨부한 사진은 R2 바인딩 `BUCKET`에 저장합니다. 게시물별 사진 순서와 대체 텍스트는 D1에 저장합니다.

운영 배포는 이 디렉터리의 [.openai/hosting.json](.openai/hosting.json)에 연결된 Sites 프로젝트에서 진행합니다. 다음 릴리스는 로컬 시크릿 파일이 없는 작업 사본에서 빌드하고, 동일 소스로 만든 버전을 저장해 배포합니다. Sites가 운영 D1에 대기 중인 마이그레이션을 적용합니다. GitHub 코드 공개와 운영 버전 배포는 별도로 진행합니다.

## 콘텐츠와 자료

- [관리자 페이지](https://sghs-alumni-journal.cozy-cod-5480.chatgpt.site/admin)의 **동문회 소식 → 새 소식 작성 → 사진 추가**에서 JPEG(`.jpg`, `.jpeg`, `.jfif`), PNG, WebP 사진을 최대 5장까지 첨부할 수 있습니다. 한 장은 5 MiB, 합계는 15 MiB까지입니다. 첫 사진은 홈페이지와 소식 목록의 대표 사진으로 표시됩니다. 글을 열면 첨부한 사진과 설명을 모두 볼 수 있습니다.
- 이미 게시한 글은 같은 목록에서 **수정**을 눌러 제목, 분류, 요약, 본문, 사진을 변경합니다. 사진을 추가·교체·삭제하고 설명도 수정할 수 있습니다. 게시물을 내리려면 **삭제**를 누르고 글 제목을 확인한 뒤 삭제를 확정합니다.
- 학교 사진과 로고는 제공받은 원본을 사용했습니다. 스크롤 로고 연출은 [입장 화면](components/BrandEntrance.tsx)에서 수정할 수 있습니다.
- [정관 페이지](app/charter/page.tsx)는 공식 정관 원문이 전달될 때까지 홈페이지 운영 기준을 담은 초안을 표시합니다. 소식 목록에는 [기본 안내 기사](lib/editorial.ts) 세 편이 처음 등록됩니다. 운영진은 이 글들도 관리자 페이지에서 수정하거나 삭제할 수 있습니다.
- 소식에 사용한 이미지는 내용을 설명하는 예시 사진입니다. [Pexels 267885](https://images.pexels.com/photos/267885/pexels-photo-267885.jpeg) · [Pexels 7972949](https://images.pexels.com/photos/7972949/pexels-photo-7972949.jpeg) · [Pexels 46274](https://images.pexels.com/photos/46274/pexels-photo-46274.jpeg)
- Pretendard와 Noto Serif KR은 SIL Open Font License 1.1로 배포됩니다. [Pretendard 라이선스](public/fonts/Pretendard-LICENSE.txt) · [Noto Serif KR 라이선스](public/fonts/NotoSerifKR-LICENSE.txt)
