import { PlusOutlined } from "@ant-design/icons";
import { App as AntApp, Button, Card, Form, Grid, Input, Modal, Select, Switch, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { App, Group, Role, User } from "../../api/types";
import { useAuth, useMe } from "../../auth/AuthContext";
import LicenseModal from "../../components/common/LicenseModal";
import MobileList from "../../components/common/MobileList";
import { useApiError } from "../../hooks/useApiError";
import { ROLE_COLOR, ROLE_LABEL } from "../../utils/format";

interface UserForm {
  loginId: string;
  password?: string;
  name: string;
  role: Role;
  groupId: number | null;
  enabled: boolean;
}

/**
 * ADMIN: 모든 그룹의 그룹관리자·일반 사용자 관리
 * GROUP_ADMIN: 자기 그룹 일반 사용자만 관리 (역할·그룹 변경 불가)
 */
export default function UsersPage() {
  const { api, refresh } = useAuth();
  const { user: me } = useMe();
  const { message } = AntApp.useApp();
  const handleError = useApiError();
  const isAdmin = me.role === "ADMIN";

  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(false);
  // 좁은 화면(md 미만)에서는 표 대신 카드 목록으로 보여준다.
  const narrow = Grid.useBreakpoint().md === false;
  const [groupFilter, setGroupFilter] = useState<number | null>(null);
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [licenseTarget, setLicenseTarget] = useState<User | null>(null);
  const [form] = Form.useForm<UserForm>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextUsers, nextGroups, nextApps] = await Promise.all([api.users.list(), api.groups.list(), api.apps.list()]);
      setUsers(nextUsers);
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

  const appById = useMemo(() => new Map(apps.map((app) => [app.id, app])), [apps]);
  const visibleUsers = groupFilter ? users.filter((u) => u.groupId === groupFilter) : users;
  const licenseGroup = groups.find((g) => g.id === licenseTarget?.groupId);
  const licenseCandidates = (licenseGroup?.licenseAppIds ?? []).map((id) => appById.get(id)).filter((app): app is App => !!app);

  const openEdit = (target: User | "new") => {
    setEditing(target);
    form.setFieldsValue(
      target === "new"
        ? { loginId: "", password: "", name: "", role: "USER", groupId: isAdmin ? groupFilter ?? groups[0]?.id ?? null : me.groupId, enabled: true }
        : { ...target, password: "" }
    );
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    try {
      if (editing === "new") {
        await api.users.create({
          loginId: values.loginId.trim(),
          password: values.password ?? "",
          name: values.name.trim(),
          role: values.role,
          groupId: isAdmin ? values.groupId : me.groupId
        });
        message.success("사용자를 만들었습니다.");
      } else if (editing) {
        await api.users.update(editing.id, {
          name: values.name.trim(),
          password: values.password || null,
          role: values.role,
          groupId: values.groupId,
          enabled: values.enabled
        });
        message.success("사용자 정보를 저장했습니다.");
      }
      setEditing(null);
      await load();
    } catch (e) {
      handleError(e);
    }
  };

  const handleLicenses = async (appIds: number[]) => {
    if (!licenseTarget) return;
    try {
      await api.users.setLicenses(licenseTarget.id, appIds);
      message.success("개인 라이선스를 저장했습니다.");
      setLicenseTarget(null);
      await Promise.all([load(), refresh()]);
    } catch (e) {
      handleError(e);
    }
  };

  const canManage = (target: User) =>
    target.role !== "ADMIN" && (isAdmin || (target.role === "USER" && target.groupId === me.groupId));

  // 표의 "조회 가능 앱" 칸과 모바일 카드 본문이 같이 쓴다.
  const accessibleApps = (record: User) => {
    if (record.role === "ADMIN") return <span className="text-secondary">전체 앱 조회</span>;
    if (record.role === "GROUP_ADMIN") return <span className="text-secondary">그룹 라이선스 전체</span>;
    return record.licenseAppIds.length ? (
      record.licenseAppIds.map((id) => <Tag key={id}>{appById.get(id)?.appName ?? id}</Tag>)
    ) : (
      <span className="text-secondary">조회 가능 앱 없음</span>
    );
  };

  const rowActions = (record: User, size?: "small") =>
    canManage(record) && (
      <>
        {record.role === "USER" && (
          <Button size={size} onClick={() => setLicenseTarget(record)}>
            라이선스
          </Button>
        )}
        <Button size={size} onClick={() => openEdit(record)}>
          수정
        </Button>
      </>
    );

  const statusTag = (enabled: boolean) => (enabled ? <Tag color="green">활성</Tag> : <Tag>비활성</Tag>);

  return (
    <div className="page">
      <div className="page-header">
        <Typography.Title level={4}>사용자 관리</Typography.Title>
        <div className="page-actions">
          {isAdmin && (
            <Select
              allowClear
              placeholder="전체 그룹"
              className="w-160"
              value={groupFilter}
              onChange={(v: number | undefined) => setGroupFilter(v ?? null)}
              options={groups.map((g) => ({ value: g.id, label: g.name }))}
            />
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEdit("new")} disabled={isAdmin && groups.length === 0}>
            사용자 추가
          </Button>
        </div>
      </div>
      {!isAdmin && (
        <Typography.Paragraph type="secondary">
          {me.groupName} 그룹의 사용자를 관리합니다. 일반 사용자에게는 그룹이 보유한 앱 라이선스 안에서만 부여할 수 있습니다.
        </Typography.Paragraph>
      )}
      <Card size="small" className={narrow ? "list-card" : undefined}>
        {narrow ? (
          <MobileList
            loading={loading}
            emptyText="사용자가 없습니다."
            items={visibleUsers.map((user) => ({
              key: user.id,
              title: user.name,
              subtitle: `${user.loginId}${user.groupName ? ` · ${user.groupName}` : ""}`,
              extra: statusTag(user.enabled),
              body: (
                <>
                  <Tag color={ROLE_COLOR[user.role]}>{ROLE_LABEL[user.role]}</Tag>
                  {accessibleApps(user)}
                </>
              ),
              actions: rowActions(user) || undefined
            }))}
          />
        ) : (
          <Table<User>
            rowKey="id"
            size="small"
            loading={loading}
            dataSource={visibleUsers}
            pagination={{ pageSize: 20, hideOnSinglePage: true }}
            scroll={{ x: 900 }}
            columns={[
              { title: "아이디", dataIndex: "loginId", width: 130 },
              { title: "이름", dataIndex: "name", width: 140 },
              { title: "역할", dataIndex: "role", width: 110, render: (role: Role) => <Tag color={ROLE_COLOR[role]}>{ROLE_LABEL[role]}</Tag> },
              { title: "그룹", dataIndex: "groupName", width: 90, render: (v: string | null) => v ?? "-" },
              { title: "조회 가능 앱", render: (_, record) => accessibleApps(record) },
              { title: "상태", dataIndex: "enabled", width: 80, render: statusTag },
              { title: "", width: 160, render: (_, record) => <div className="row-actions">{rowActions(record, "small")}</div> }
            ]}
          />
        )}
      </Card>

      <Modal
        title={editing === "new" ? "사용자 추가" : "사용자 수정"}
        open={editing !== null}
        onOk={handleSave}
        onCancel={() => setEditing(null)}
        okText="저장"
        cancelText="취소"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="loginId"
            label="아이디"
            rules={[
              { required: true, message: "아이디를 입력해 주세요." },
              { pattern: /^[a-z0-9._-]{3,50}$/, message: "영문 소문자, 숫자, '.', '_', '-' 3~50자" }
            ]}
          >
            <Input disabled={editing !== "new"} />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing === "new" ? "비밀번호" : "새 비밀번호"}
            extra={editing === "new" ? undefined : "비워 두면 변경하지 않습니다."}
            rules={[{ required: editing === "new", message: "비밀번호를 입력해 주세요." }, { min: 8, message: "8자 이상" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="name" label="이름" rules={[{ required: true, whitespace: true, max: 50, message: "이름을 입력해 주세요." }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="role"
            label="역할"
            extra={isAdmin && editing !== "new" ? "역할이나 그룹을 바꾸면 개인 라이선스가 초기화됩니다." : undefined}
          >
            <Select
              disabled={!isAdmin}
              options={(["GROUP_ADMIN", "USER"] as Role[]).map((role) => ({ value: role, label: ROLE_LABEL[role] }))}
            />
          </Form.Item>
          <Form.Item name="groupId" label="소속 그룹" rules={[{ required: isAdmin, message: "그룹을 선택해 주세요." }]}>
            <Select disabled={!isAdmin} options={groups.map((g) => ({ value: g.id, label: g.name }))} />
          </Form.Item>
          {editing !== "new" && (
            <Form.Item name="enabled" label="활성" valuePropName="checked" extra="비활성 사용자는 로그인할 수 없고, 로그인 중인 세션도 즉시 차단됩니다.">
              <Switch />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <LicenseModal
        open={licenseTarget !== null}
        title={`${licenseTarget?.name ?? ""} 개인 앱 라이선스`}
        description={`${licenseGroup?.name ?? ""} 그룹이 보유한 앱 안에서만 부여할 수 있습니다.`}
        candidates={licenseCandidates}
        value={licenseTarget?.licenseAppIds ?? []}
        onCancel={() => setLicenseTarget(null)}
        onSubmit={handleLicenses}
      />
    </div>
  );
}
