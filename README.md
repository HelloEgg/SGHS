# 서울국제고등학교 동문회

**가슴은 한국에, 눈은 세계로**  
Our Hearts in Korea, Our Eyes to the World

동문회 소식과 인사말, 정관을 읽고 운영진에게 문의하거나 기부에 참여할 수 있습니다. 서울국제고 동문은 회원 가입을 신청하고, 관리자 승인을 받은 뒤 국GPT에서 학교 정보를 묻거나 공개에 동의한 동문을 찾을 수 있습니다.

[동문회 웹사이트](https://sghs-alumni-journal.cozy-cod-5480.chatgpt.site) · [GitHub 저장소](https://github.com/HelloEgg/SGHS)

## 개발과 운영

애플리케이션은 `alumni/`에 있습니다. React·Vinext로 만든 화면과 API를 Cloudflare Workers에서 실행하고, 회원·문의·기부 기록은 Cloudflare D1에 저장합니다. GitHub에는 소스 코드와 DB 구조를 공유합니다.

로컬 실행, DB 초기화, 관리자 지정, 국GPT와 결제 설정은 [개발·운영 안내](alumni/README.md)에 정리했습니다.

현재 정관 페이지에는 홈페이지 운영 기준을 담은 초안이 게시되어 있습니다. 동문회가 공식 원문을 제공하면 해당 문안으로 교체할 수 있습니다.
