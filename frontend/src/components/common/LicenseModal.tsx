import { Alert, Checkbox, Empty, Modal, Tag } from "antd";
import { useEffect, useState } from "react";
import type { App } from "../../api/types";
import { OS_LABEL } from "../../utils/format";

interface Props {
  open: boolean;
  title: string;
  /** 고를 수 있는 앱 (그룹 라이선스는 전체 앱, 개인 라이선스는 소속 그룹 라이선스) */
  candidates: App[];
  value: number[];
  description?: string;
  onCancel(): void;
  onSubmit(appIds: number[]): Promise<void>;
}

/** 그룹·사용자 라이선스 공통 선택 모달. 비활성 앱은 새로 고를 수 없고, 이미 가진 것만 해제할 수 있다. */
export default function LicenseModal({ open, title, candidates, value, description, onCancel, onSubmit }: Props) {
  const [selected, setSelected] = useState<number[]>(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setSelected(value);
  }, [open, value]);

  const handleOk = async () => {
    setSaving(true);
    try {
      await onSubmit(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={title} open={open} onOk={handleOk} onCancel={onCancel} confirmLoading={saving} okText="저장" cancelText="취소" destroyOnHidden>
      {description && <Alert type="info" showIcon title={description} className="mb-16" />}
      {candidates.length === 0 ? (
        <Empty description="부여할 수 있는 앱이 없습니다." />
      ) : (
        <Checkbox.Group className="license-list" value={selected} onChange={(ids) => setSelected(ids as number[])}>
          {candidates.map((app) => (
            <Checkbox key={app.id} value={app.id} disabled={!app.enabled && !value.includes(app.id)}>
              {app.appName} <span className="text-secondary">{app.packageName}</span>{" "}
              <Tag>{OS_LABEL[app.osType]}</Tag>
              {!app.enabled && <Tag color="default">비활성</Tag>}
            </Checkbox>
          ))}
        </Checkbox.Group>
      )}
    </Modal>
  );
}
