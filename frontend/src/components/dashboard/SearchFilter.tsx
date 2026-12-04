import { DownOutlined, FilterOutlined, ReloadOutlined, SearchOutlined, UpOutlined } from "@ant-design/icons";
import { Badge, Button, Card, DatePicker, Form, Grid, Input, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import type { App, EventOptions } from "../../api/types";
import { EMPTY_FILTERS, type DashboardFilters } from "../../utils/conditions";
import { detectCodeLabel, OS_LABEL } from "../../utils/format";

interface FormValues {
  range?: [Dayjs | null, Dayjs | null] | null;
  appIds: number[];
  osType?: string;
  appVersion?: string;
  detectCodes: string[];
  device?: string;
  keyword?: string;
}

interface Props {
  filters: DashboardFilters;
  apps: App[];
  options: EventOptions | null;
  onSearch(filters: DashboardFilters): void;
}

function toFormValues(filters: DashboardFilters): FormValues {
  return {
    range: filters.dateFrom || filters.dateTo
      ? [filters.dateFrom ? dayjs(filters.dateFrom) : null, filters.dateTo ? dayjs(filters.dateTo) : null]
      : null,
    appIds: filters.appIds,
    osType: filters.osType,
    appVersion: filters.appVersion,
    detectCodes: filters.detectCodes,
    device: filters.device,
    keyword: filters.keyword
  };
}

/** 적용 중인 조건 개수(모바일에서 접힌 필터에 표시) */
export function countActive(filters: DashboardFilters): number {
  return [
    filters.dateFrom || filters.dateTo,
    filters.appIds.length,
    filters.osType,
    filters.appVersion,
    filters.detectCodes.length,
    filters.device,
    filters.keyword
  ].filter(Boolean).length;
}

export default function SearchFilter({ filters, apps, options, onSearch }: Props) {
  const [form] = Form.useForm<FormValues>();
  // 좁은 화면에서는 조건 영역을 접어 두고 필요할 때 펼친다.
  const narrow = Grid.useBreakpoint().md === false;
  const [open, setOpen] = useState(false);
  const activeCount = countActive(filters);

  // URL 이나 저장된 조건으로 필터가 바뀌면 폼에도 반영한다.
  useEffect(() => {
    form.setFieldsValue(toFormValues(filters));
  }, [filters, form]);

  const handleFinish = (values: FormValues) => {
    onSearch({
      dateFrom: values.range?.[0]?.format("YYYY-MM-DD"),
      dateTo: values.range?.[1]?.format("YYYY-MM-DD"),
      appIds: values.appIds ?? [],
      osType: values.osType,
      appVersion: values.appVersion,
      detectCodes: values.detectCodes ?? [],
      device: values.device,
      keyword: values.keyword
    });
    setOpen(false);
  };

  return (
    <Card
      size="small"
      title={
        <span className="filter-title">
          <FilterOutlined /> 조회 조건 {activeCount > 0 && <Badge count={activeCount} color="var(--accent)" />}
        </span>
      }
      extra={
        narrow && (
          <Button type="text" size="small" onClick={() => setOpen(!open)} icon={open ? <UpOutlined /> : <DownOutlined />}>
            {open ? "접기" : "펼치기"}
          </Button>
        )
      }
      className={narrow && !open ? "filter-card collapsed" : "filter-card"}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={toFormValues(filters)} className="filter-grid">
        <Form.Item name="range" label="발생 기간 (KST)">
          <DatePicker.RangePicker allowEmpty={[true, true]} className="w-full" />
        </Form.Item>
        <Form.Item name="appIds" label="앱">
          <Select
            mode="multiple"
            allowClear
            placeholder="조회 가능한 전체 앱"
            optionFilterProp="label"
            options={[
              ...apps.map((app) => ({ value: app.id, label: `${app.appName} (${app.packageName})` })),
              // 공유받은 조건에 권한 밖의 앱이 들어 있으면 id 대신 안내 문구로 보여준다.
              ...filters.appIds
                .filter((id) => !apps.some((app) => app.id === id))
                .map((id) => ({ value: id, label: `조회 권한 없는 앱 (#${id})` }))
            ]}
          />
        </Form.Item>
        <Form.Item name="detectCodes" label="탐지 유형">
          <Select
            mode="multiple"
            allowClear
            placeholder="전체"
            options={[
              ...(options?.detectCodes ?? []).map((code) => ({ value: code, label: detectCodeLabel(code) })),
              // 공유받은 조건의 탐지 유형이 내 조회 범위에 없어도 코드 대신 이름으로 보여준다.
              ...filters.detectCodes
                .filter((code) => !options?.detectCodes.includes(code))
                .map((code) => ({ value: code, label: detectCodeLabel(code) }))
            ]}
          />
        </Form.Item>
        <Form.Item name="osType" label="OS">
          <Select allowClear placeholder="전체" options={Object.entries(OS_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="appVersion" label="앱 버전">
          <Select allowClear placeholder="전체" options={(options?.appVersions ?? []).map((v) => ({ value: v, label: v }))} />
        </Form.Item>
        <Form.Item name="device" label="기기">
          <Input allowClear placeholder="예: SM-F956N, iPhone16" />
        </Form.Item>
        <Form.Item name="keyword" label="이벤트 ID">
          <Input allowClear placeholder="예: evt-0060" />
        </Form.Item>
        <div className="filter-actions">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              form.setFieldsValue(toFormValues(EMPTY_FILTERS));
              onSearch(EMPTY_FILTERS);
            }}
          >
            초기화
          </Button>
          <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
            조회
          </Button>
        </div>
      </Form>
    </Card>
  );
}
