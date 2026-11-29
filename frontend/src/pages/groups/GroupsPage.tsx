import { PlusOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Card, Form, Input, Modal, Popconfirm, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useState } from "react";
import type { App, Group } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import LicenseModal from "../../components/common/LicenseModal";
import { useApiError } from "../../hooks/useApiError";

/** ADMIN 전용. 그룹 생성·수정·삭제와 그룹 앱 라이선스 관리. */
export default function GroupsPage() {
  const { api } = useAuth();
  const { message } = AntApp.useApp();
  const handleError = useApiError();
  const [groups, setGroups] = useState<Group[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Group | "new" | null>(null);
  const [licenseTarget, setLicenseTarget] = useState<Group | null>(null);
  const [form] = Form.useForm<{ name: string }>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextGroups, nextApps] = await Promise.all([api.groups.list(), api.apps.list()]);
      setGroups(nextGroups);
      setApps(nextApps);
    } catch (e) {
      handleError(e);
    } finally {
      setLoading(false);
    }
  }, [api, handleError]);

  useEffect(() => {
    void load();
  }, [load]);

  const appById = new Map(apps.map((app) => [app.id, app]));

  const handleSave = async () => {
    const { name } = await form.validateFields();
    try {
      if (editing === "new") {
        await api.groups.create(name.trim());
        message.success("그룹을 만들었습니다.");
      } else if (editing) {
        await api.groups.update(editing.id, name.trim());
        message.success("그룹 이름을 바꿨습니다.");
      }
      setEditing(null);
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  const handleDelete = async (group: Group) => {
    try {
      await api.groups.remove(group.id);
      message.success("그룹을 삭제했습니다.");
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  const handleLicenses = async (appIds: number[]) => {
    if (!licenseTarget) return;
    try {
      await api.groups.setLicenses(licenseTarget.id, appIds);
      message.success("그룹 라이선스를 저장했습니다.");
      setLicenseTarget(null);
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <Typography.Title level={4}>그룹 관리</Typography.Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditing("new");
            form.setFieldsValue({ name: "" });
          }}
        >
          그룹 추가
        </Button>
      </div>
      <Card size="small">
        <Table<Group>
          rowKey="id"
          size="small"
          loading={loading}
          dataSource={groups}
          pagination={false}
          columns={[
            { title: "그룹", dataIndex: "name", width: 160 },
            { title: "소속 사용자", dataIndex: "memberCount", width: 110, render: (v: number) => `${v}명` },
            {
              title: "앱 라이선스",
              dataIndex: "licenseAppIds",
              render: (ids: number[]) =>
                ids.length ? ids.map((id) => <Tag key={id}>{appById.get(id)?.appName ?? id}</Tag>) : <span className="text-secondary">없음</span>
            },
            {
              title: "",
              width: 250,
              render: (_, record) => (
                <div className="row-actions">
                  <Button size="small" onClick={() => setLicenseTarget(record)}>
                    라이선스
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setEditing(record);
                      form.setFieldsValue({ name: record.name });
                    }}
                  >
                    이름 변경
                  </Button>
                  <Popconfirm
                    title="그룹을 삭제할까요?"
                    description="소속 사용자가 있으면 삭제할 수 없습니다."
                    onConfirm={() => handleDelete(record)}
                  >
                    <Button size="small" danger>
                      삭제
                    </Button>
                  </Popconfirm>
                </div>
              )
            }
          ]}
        />
      </Card>

      <Modal
        title={editing === "new" ? "그룹 추가" : "그룹 이름 변경"}
        open={editing !== null}
        onOk={handleSave}
        onCancel={() => setEditing(null)}
        okText="저장"
        cancelText="취소"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="그룹 이름" rules={[{ required: true, whitespace: true, max: 50, message: "그룹 이름을 입력해 주세요(50자 이하)." }]}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <LicenseModal
        open={licenseTarget !== null}
        title={`${licenseTarget?.name ?? ""} 그룹 앱 라이선스`}
        description="회수한 앱은 이 그룹 사용자들의 개인 라이선스에서도 함께 회수됩니다."
        candidates={apps}
        value={licenseTarget?.licenseAppIds ?? []}
        onCancel={() => setLicenseTarget(null)}
        onSubmit={handleLicenses}
      />
    </div>
  );
}
