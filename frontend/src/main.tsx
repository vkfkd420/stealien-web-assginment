import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// 한글 본문 글꼴. 쓰는 글자만 나눠 받는 subset 버전이라 첫 로딩이 가볍다(외부 CDN 없이 번들에 포함).
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import App from "./App";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element is missing");
}
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
