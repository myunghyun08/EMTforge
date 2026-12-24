import { createFileRoute } from "@tanstack/react-router";

const TITLE = "EMTforge — 모바일 응급의료 시뮬레이터";
const DESCRIPTION =
  "현장평가부터 병원 인계까지 훈련하는 응급구조사 임상 시뮬레이터. 코인으로 처치 숙련도를 올려 보세요.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

// The simulator is a self-contained page in public/emtforge.html.
function Index() {
  return (
    <iframe
      src="/emtforge.html"
      title="EMTforge 응급의료 시뮬레이터"
      className="fixed inset-0 h-dvh w-full border-0"
      allow="autoplay"
    />
  );
}
