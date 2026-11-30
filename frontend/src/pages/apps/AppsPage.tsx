import { ImportOutlined, PlusOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Card, Form, Grid, Input, Modal, Select, Switch, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useState } from "react";
import type { App, AppImportResult } from "../../api/types";
import { useAuth } from "../../auth/AuthContext";
import ImportResultView from "../../components/common/ImportResultView";
import JsonlUpload from "../../components/common/JsonlUpload";
import MobileList from "../../components/common/MobileList";
import { useApiError } from "../../hooks/useApiError";
import { OS_LABEL } from "../../utils/format";

interface AppForm {
  packageName: string;
  appName: string;
  osType: "aos" | "ios";
  enabled: boolean;
}

/** ADMIN 전용. 앱 등록·수정·비활성화와 이벤트 JSONL 에서 앱 일괄 등록. */
const statusTag = (enabled: boolean) => (enabled ? <Tag color="green">활성</Tag> : <Tag>비활성</Tag>);

export default function AppsPage() {
  const { api, refresh } = useAuth();
  const { message } = AntApp.useApp();
  const handleError = useApiError();
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(false);
  // 좁은 화면(md 미만)에서는 표 대신 카드 목록으로 보여준다.
  const narrow = Grid.useBreakpoint().md === false;
  const [editing, setEditing] = useState<App | "new" | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<AppImportResult | null>(null);
  const [form] = Form.useForm<AppForm>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setApps(await api.apps.list());
    } catch (e) {
      handleError(e);
    } finally {
      setLoading(false);
    }
  }, [api, handleError]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEdit = (target: App | "new") => {
    setEditing(target);
    form.setFieldsValue(target === "new" ? { packageName: "", appName: "", osType: "aos", enabled: true } : target);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    try {
      if (editing === "new") {
        await api.apps.create({ packageName: values.packageName.trim(), appName: values.appName.trim(), osType: values.osType });
        message.success("앱을 등록했습니다.");
      } else if (editing) {
        await api.apps.update(editing.id, { appName: values.appName.trim(), enabled: values.enabled });
        message.success("앱 정보를 수정했습니다.");
      }
      setEditing(null);
      await Promise.all([load(), refresh()]);
    } catch (e) {
      handleError(e);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const result = await api.apps.importFile(file);
      setImportResult(result);
      message.success(`앱 ${result.created}개를 등록했습니다.`);
      await Promise.all([load(), refresh()]);
    } catch (e) {
      handleError(e);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <Typography.Title level={4}>앱 관리</Typography.Title>
        <div className="page-actions">
          <Button icon={<ImportOutlined />} onClick={() => { setImportResult(null); setImportOpen(true); }}>
            JSON에서 가져오기
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEdit("new")}>
            앱 등록
          </Button>
        </div>
      </div>
      <Card size="small" className={narrow ? "list-card" : undefined}>
        {narrow ? (
          <MobileList
            loading={loading}
            emptyText="등록된 앱이 없습니다."
            items={apps.map((app) => ({
              key: app.id,
              title: app.appName,
              subtitle: app.packageName,
              extra: statusTag(app.enabled),
              body: <Tag>{OS_LABEL[app.osType] ?? app.osType}</Tag>,
              actions: <Button onClick={() => openEdit(app)}>수정</Button>
            }))}
          />
        ) : (
          <Table<App>
            rowKey="id"
            size="small"
            loading={loading}
            scroll={{ x: "max-content" }}
            dataSource={apps}
            pagination={false}
            columns={[
              { title: "앱 이름", dataIndex: "appName" },
              { title: "패키지명", dataIndex: "packageName" },
              { title: "OS", dataIndex: "osType", width: 100, render: (v: string) => OS_LABEL[v] ?? v },
              {
                title: "상태",
                dataIndex: "enabled",
                width: 100,
                render: statusTag
              },
              {
                title: "",
                width: 80,
                render: (_, record) => (
                  <Button size="small" onClick={() => openEdit(record)}>
                    수정
                  </Button>
                )
              }
            ]}
          />
        )}
      </Card>

      <Modal
        title={editing === "new" ? "앱 등록" : "앱 수정"}
        open={editing !== null}
        onOk={handleSave}
        onCancel={() => setEditing(null)}
        okText="저장"
        cancelText="취소"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="packageName"
            label="패키지명"
            extra={editing === "new" ? "이벤트의 package_name 과 같아야 하며 등록 후 변경할 수 없습니다." : undefined}
            rules={[
              { required: true, message: "패키지명을 입력해 주세요." },
              { pattern: /^[A-Za-z0-9_.]+$/, message: "영문, 숫자, '.', '_' 만 사용할 수 있습니다." }
            ]}
          >
            <Input disabled={editing !== "new"} placeholder="com.example.app.android" />
          </Form.Item>
          <Form.Item name="appName" label="앱 이름" rules={[{ required: true, whitespace: true, max: 100, message: "앱 이름을 입력해 주세요." }]}>
            <Input />
          </Form.Item>
          <Form.Item name="osType" label="OS" rules={[{ required: true }]}>
            <Select disabled={editing !== "new"} options={Object.entries(OS_LABEL).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          {editing !== "new" && (
            <Form.Item
              name="enabled"
              label="활성"
              valuePropName="checked"
              extra="비활성 앱은 새 이벤트 수집과 새 라이선스 부여가 막히고, 기존 이벤트 조회는 유지됩니다."
            >
              <Switch />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal title="JSON에서 앱 가져오기" open={importOpen} onCancel={() => setImportOpen(false)} footer={null} width={720} destroyOnHidden>
        <JsonlUpload
          disabled={importing}
          hint="events.jsonl 의 package_name · app_name · osType 으로 미등록 앱만 등록합니다. 이미 등록된 앱은 건너뜁니다."
          onFile={handleImport}
        />
        {importResult && (
          <div className="mt-16">
            <ImportResultView
              items={[
                { label: "등록", value: importResult.created },
                { label: "건너뜀(기존)", value: importResult.skipped },
                { label: "오류", value: importResult.errors.length }
              ]}
              errors={importResult.errors}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
