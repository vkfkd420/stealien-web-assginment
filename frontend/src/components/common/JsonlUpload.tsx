import { InboxOutlined } from "@ant-design/icons";
import { Upload } from "antd";

interface Props {
  disabled?: boolean;
  hint: string;
  onFile(file: File): Promise<void>;
}

/** JSONL 파일 하나를 받아 바로 처리한다(antd 자동 업로드는 쓰지 않고 ApiClient 로 보낸다). */
export default function JsonlUpload({ disabled, hint, onFile }: Props) {
  return (
    <Upload.Dragger
      accept=".jsonl,.json,.txt,application/x-ndjson"
      multiple={false}
      showUploadList={false}
      disabled={disabled}
      customRequest={async ({ file, onSuccess, onError }) => {
        try {
          await onFile(file as File);
          onSuccess?.(null);
        } catch (e) {
          onError?.(e as Error);
        }
      }}
    >
      <p className="ant-upload-drag-icon">
        <InboxOutlined />
      </p>
      <p className="ant-upload-text">JSONL 파일을 끌어 놓거나 눌러서 선택하세요</p>
      <p className="ant-upload-hint">{hint}</p>
    </Upload.Dragger>
  );
}
