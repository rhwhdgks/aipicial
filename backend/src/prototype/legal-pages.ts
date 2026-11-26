// /terms and /privacy. The contact address comes from SUPPORT_EMAIL so it is not
// kept in the repository.

const EFFECTIVE_DATE = "2026년 11월 26일";

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function page(title: string, body: string): string {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · AI피셜</title>
<style>body{margin:0;padding:28px 16px 48px;background:#161325;color:#e4e3eb;font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:640px;margin:0 auto}h1{margin:0 0 4px;color:#f8f8fc;font-size:26px}h2{margin:28px 0 8px;color:#f8f8fc;font-size:17px}
p,li{font-size:15px}ul{padding-left:20px}a{color:#f8f8fc}.date{color:#b7b5c7;font-size:14px}table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:8px 6px;border-bottom:1px solid #403b56;text-align:left;vertical-align:top}th{color:#b7b5c7;font-weight:600}</style></head>
<body><main>${body}</main></body></html>`;
}

function contact(email: string | undefined): string {
  const address = email === undefined || email === "" ? "앱 안의 문의처" : escapeHtml(email);
  return email === undefined || email === "" ? address : `<a href="mailto:${address}">${address}</a>`;
}

export function prototypeTermsPage(email: string | undefined): string {
  return page("이용약관", `<h1>이용약관</h1><p class="date">시행일 ${EFFECTIVE_DATE}</p>
<h2>1. 서비스</h2><p>AI피셜은 친구들과 한 방에 모여 답이나 사진을 내고, AI(Google Gemini)가 판정하는 파티게임이에요. 지금은 시험 운영 중이라 기능과 규칙이 예고 없이 바뀌거나 멈출 수 있어요.</p>
<h2>2. 이용 조건</h2><p>만 19세 이상만 이용할 수 있어요. 입장할 때 이 약관과 개인정보 처리방침, AI 전송에 동의해야 해요.</p>
<h2>3. 하면 안 되는 것</h2><p>아래 내용은 받아들이지 않아요.</p>
<ul><li>욕설, 혐오 표현, 특정 집단 비하</li><li>성적인 내용</li><li>다른 사람의 얼굴이나 개인정보를 동의 없이 찍거나 올리기</li><li>괴롭힘, 따돌림, 위협</li><li>서비스를 방해하거나 다른 사람인 척하기</li></ul>
<h2>4. 신고, 차단, 이용 정지</h2><p>결과 화면과 대기실에서 다른 사람의 답, 사진, 닉네임을 신고하거나 그 사람을 차단할 수 있어요. 방장은 참가자를 방에서 내보낼 수 있어요. 신고는 운영자가 24시간 안에 확인하고, 위 내용에 해당하면 그 내용을 지우고 해당 기기의 이용을 정지해요.</p>
<h2>5. AI 판정</h2><p>점수와 한마디는 재미를 위한 것이고, 정확하거나 공정하다고 보장하지 않아요.</p>
<h2>6. 책임</h2><p>이용자가 낸 답과 사진의 책임은 이용자에게 있어요. 서비스는 무료로 제공되며, 법이 허용하는 범위에서 이용 중 생긴 손해를 책임지지 않아요.</p>
<h2>7. 문의</h2><p>${contact(email)}</p>
<p><a href="/privacy">개인정보 처리방침</a></p>`);
}

export function prototypePrivacyPage(email: string | undefined): string {
  return page("개인정보 처리방침", `<h1>개인정보 처리방침</h1><p class="date">시행일 ${EFFECTIVE_DATE}</p>
<h2>1. 모으는 정보</h2><ul>
<li>닉네임, 게임에 낸 답</li>
<li>AI 연기대결과 그거 찍어와에서 찍은 사진</li>
<li>기기 식별값: 앱이나 브라우저가 처음 만든 임의의 값이에요. 서버에는 알아볼 수 없게 바꾼 값만 저장해요.</li>
<li>접속 IP의 앞부분: 요청 횟수 제한에만 쓰고, 알아볼 수 없게 바꿔서 써요.</li>
<li>신고 내용: 신고된 닉네임, 답, AI 한마디, 사진</li>
<li>사람이나 방을 알아볼 수 없는 운영 지표(게임별 진행 횟수, 판정 시간, 연결 상태)</li></ul>
<h2>2. 쓰는 곳</h2><p>게임 진행과 AI 판정, 신고 처리와 이용 제한, 서비스 남용 방지에만 써요. 광고나 마케팅에는 쓰지 않아요.</p>
<h2>3. 보관 기간</h2><table><tr><th>정보</th><th>보관</th></tr>
<tr><td>닉네임, 답, 점수</td><td>방이 끝나면 바로 지워요. 길어도 방을 만든 지 6시간 안에 지워요.</td></tr>
<tr><td>게임 사진</td><td>결과를 함께 본 뒤 30초가 지나면 지워요. "내 사진 지우기"로 바로 지울 수도 있어요.</td></tr>
<tr><td>신고 내용 / 신고된 사진</td><td>30일 / 7일</td></tr>
<tr><td>차단 기록 / 이용 정지 기록</td><td>1년 / 정지 기간(30일)</td></tr>
<tr><td>운영 지표</td><td>3개월</td></tr></table>
<h2>4. 다른 곳에 맡기는 정보 (국외 이전)</h2><table><tr><th>받는 곳</th><th>정보</th><th>목적</th></tr>
<tr><td>Google LLC (미국), Gemini API</td><td>닉네임, 답, 게임 사진</td><td>AI 판정. 판정할 때마다 전송돼요.</td></tr>
<tr><td>Cloudflare, Inc. (미국)</td><td>위 1번의 모든 정보</td><td>서버 운영과 저장. 미국 지역에서 처리해요.</td></tr></table>
<p>지금은 무료 Gemini API를 써서, 보낸 정보가 Google의 제품 개선에 쓰일 수 있어요. 민감한 정보, 실명, 연락처, 다른 사람의 얼굴은 입력하거나 찍지 마세요.</p>
<h2>5. 이용자의 권리</h2><p>방에서 나가면 그 방에 낸 정보가 정리되고, 사진은 결과 화면에서 바로 지울 수 있어요. 그 밖에 정보를 보거나 지우고 싶으면 아래로 연락해 주세요.</p>
<h2>6. 만 19세 미만</h2><p>만 19세 미만은 이용할 수 없고, 그 정보를 일부러 모으지 않아요.</p>
<h2>7. 문의</h2><p>${contact(email)}</p>
<p><a href="/terms">이용약관</a></p>`);
}
