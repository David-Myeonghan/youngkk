import ClientApp from "./ClientApp";

export default function Page() {
  return (
    <>
      <div id="root">
        <ClientApp />
      </div>
      <noscript>이 앱은 자바스크립트가 필요해요. 브라우저 설정에서 켜 주세요.</noscript>
    </>
  );
}
