import { ArrowLeft } from "lucide-react";
import { InteriorPage } from "@/components/InteriorPage";

export default function ArticleNotFound() {
  return (
    <InteriorPage
      eyebrow="ALUMNI NEWS"
      title="소식을 찾을 수 없습니다"
      description="주소를 확인하거나 소식 목록에서 다른 글을 찾아 주세요."
    >
      <a className="interior-secondary" href="/news">
        <ArrowLeft size={16} /> 소식 목록
      </a>
    </InteriorPage>
  );
}
