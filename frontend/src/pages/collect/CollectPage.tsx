import { App as AntApp, Card, Typography } from "antd";
import { useState } from "react";
import type { EventImportResult } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import ImportResultView from "../../components/common/ImportResultView";
import JsonlUpload from "../../components/common/JsonlUpload";
import { useApiError } from "../../hooks/useApiError";

/** ADMIN 전용. 이벤트 JSONL 수집. */
export default function CollectPage() {
  const { api } = useAuth();
  const { message } = AntApp.useApp();
  const handleError = useApiError();
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<EventImportResult | null>(null);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const next = await api.events.importFile(file);
      setResult(next);
      message.success(`${next.inserted}건을 수집했습니다.`);
    } catch (e) {
      handleError(e);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="page">
      <Typography.Title level={4}>이벤트 수집</Typography.Title>
      <Card size="small">
        <JsonlUpload
          disabled={uploading}
          hint="한 줄에 이벤트 하나(JSON Lines). 등록된 활성 앱의 이벤트만 수집합니다."
          onFile={handleFile}
        />
        <ul className="rule-list">
          <li>이미 수집한 event_id 는 중복으로 세고 다시 저장하지 않습니다. 같은 파일을 다시 올려도 안전합니다.</li>
          <li>미등록·비활성 앱, 앱의 OS와 다른 osType, 필수 값 누락 줄은 거부하고 사유를 보여줍니다.</li>
          <li>detect_code 는 앞자리 0을 보존해야 하므로 문자열만 허용합니다.</li>
        </ul>
      </Card>
      {result && (
        <Card size="small" title="수집 결과">
          <ImportResultView
            items={[
              { label: "전체 줄", value: result.total },
              { label: "수집", value: result.inserted },
              { label: "중복", value: result.duplicated },
              { label: "거부", value: result.rejected }
            ]}
            errors={result.errors}
          />
        </Card>
      )}
    </div>
  );
}
