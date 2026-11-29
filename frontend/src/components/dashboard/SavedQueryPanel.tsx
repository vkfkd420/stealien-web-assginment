import { DeleteOutlined, EditOutlined, LinkOutlined, SaveOutlined, ShareAltOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Card, Form, Input, Modal, Popconfirm, Select, Switch, Tag, Typography } from "antd";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SavedQuery, SearchCondition } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import { useApiError } from "../../hooks/useApiError";

interface Props {
  currentCondition: SearchCondition;
  onApply(query: SavedQuery): void;
}

interface EditState {
  mode: "create" | "edit";
  query?: SavedQuery;
}

/**
 * 조회 조건 저장·공유.
 * 공유한 조건은 같은 그룹 사용자에게 보이며, 실행은 보는 사람의 권한으로 한다.
 */
export default function SavedQueryPanel({ currentCondition, onApply }: Props) {
  const { api } = useAuth();
  const { message } = AntApp.useApp();
  const handleError = useApiError();
  const [queries, setQueries] = useState<SavedQuery[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ name: string; shared: boolean }>();

  const load = useCallback(async () => {
    try {
      setQueries(await api.savedQueries.list());
    } catch (e) {
      handleError(e);
    }
  }, [api, handleError]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = queries.find((q) => q.id === selectedId) ?? null;
  const options = useMemo(() => {
    const mine = queries.filter((q) => q.mine);
    const shared = queries.filter((q) => !q.mine);
    const toOption = (q: SavedQuery) => ({
      value: q.id,
      label: q.mine ? `${q.name}${q.shared ? " (공유 중)" : ""}` : `${q.name} · ${q.ownerName}`
    });
    return [
      { label: "내 조회 조건", options: mine.map(toOption) },
      { label: "공유받은 조회 조건", options: shared.map(toOption) }
    ].filter((group) => group.options.length);
  }, [queries]);

  const openModal = (state: EditState) => {
    setEdit(state);
    form.setFieldsValue({
      name: state.query?.name ?? "",
      shared: state.query?.shared ?? false
    });
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      // 수정 시에는 조건은 그대로 두고 이름·공유 여부만 바꾼다. 조건 갱신은 "현재 조건으로 덮어쓰기"를 쓴다.
      const saved =
        edit?.mode === "edit" && edit.query
          ? await api.savedQueries.update(edit.query.id, { ...values, conditions: edit.query.conditions })
          : await api.savedQueries.create({ ...values, conditions: currentCondition });
      message.success("조회 조건을 저장했습니다.");
      setEdit(null);
      await load();
      setSelectedId(saved.id);
    } catch (e) {
      handleError(e);
    } finally {
      setSaving(false);
    }
  };

  const handleOverwrite = async () => {
    if (!selected) return;
    try {
      await api.savedQueries.update(selected.id, { name: selected.name, shared: selected.shared, conditions: currentCondition });
      message.success("현재 조건으로 덮어썼습니다.");
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    try {
      await api.savedQueries.remove(selected.id);
      message.success("삭제했습니다.");
      setSelectedId(null);
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      message.success("현재 조건 링크를 복사했습니다.");
    } catch {
      message.info(window.location.href);
    }
  };

  return (
    <Card
      size="small"
      title="저장된 조회 조건"
      extra={
        <Button size="small" icon={<LinkOutlined />} onClick={handleCopyLink}>
          링크 복사
        </Button>
      }
    >
      <div className="saved-query-bar">
        <Select
          className="saved-query-select"
          placeholder={queries.length ? "저장된 조건을 선택하면 바로 적용됩니다" : "저장된 조건이 없습니다"}
          value={selectedId}
          allowClear
          options={options}
          onChange={(id: number | undefined) => {
            setSelectedId(id ?? null);
            const query = queries.find((q) => q.id === id);
            if (query) onApply(query);
          }}
        />
        <Button type="primary" icon={<SaveOutlined />} onClick={() => openModal({ mode: "create" })}>
          현재 조건 저장
        </Button>
        {selected?.mine && (
          <>
            <Popconfirm title="선택한 조건을 현재 조회 조건으로 덮어쓸까요?" onConfirm={handleOverwrite}>
              <Button icon={<SaveOutlined />}>현재 조건으로 덮어쓰기</Button>
            </Popconfirm>
            <Button icon={<EditOutlined />} onClick={() => openModal({ mode: "edit", query: selected })}>
              이름·공유 설정
            </Button>
            <Popconfirm title="삭제할까요?" onConfirm={handleDelete}>
              <Button danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </>
        )}
      </div>
      {selected && (
        <Typography.Paragraph type="secondary" className="mt-8 mb-0">
          작성자 {selected.ownerName} {selected.shared && <Tag icon={<ShareAltOutlined />} color="cyan">그룹 공유</Tag>}
          {!selected.mine && "공유받은 조건은 내 권한 범위 안에서만 조회됩니다."}
        </Typography.Paragraph>
      )}

      <Modal
        title={edit?.mode === "edit" ? "조회 조건 설정" : "현재 조회 조건 저장"}
        open={edit !== null}
        onOk={handleSave}
        onCancel={() => setEdit(null)}
        confirmLoading={saving}
        okText="저장"
        cancelText="취소"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="이름" rules={[{ required: true, whitespace: true, max: 100, message: "이름을 입력해 주세요(100자 이하)." }]}>
            <Input placeholder="예: 최근 2주 Atlas 탐지" />
          </Form.Item>
          <Form.Item name="shared" label="같은 그룹 사용자에게 공유" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
