import { FilterOutlined } from "@ant-design/icons";
import { Button, Card, Empty, Grid, Pagination, Segmented, Spin, Table } from "antd";
import type { ReactNode } from "react";
import type { EventPage, SecurityEvent, SortDirection } from "../../api/types";
import { detectCodeLabel, formatKst, OS_LABEL } from "../../utils/format";

interface Props {
  data: EventPage | null;
  loading: boolean;
  sort: SortDirection;
  onChange(page: number, size: number, sort: SortDirection): void;
  /** 펼친 이벤트의 앱·탐지 유형으로 조건을 좁힌다. */
  onFocus?(focus: { appId: number } | { detectCode: string }): void;
}

/** OS 는 색 점 + 이름으로 조용하게 표시한다(색 태그보다 표가 덜 번잡하다). */
const osTag = (value: string) => <span className={`os-badge os-${value}`}>{OS_LABEL[value] ?? value}</span>;

const codeChip = (value: string) => <span className="code-chip">{detectCodeLabel(value)}</span>;

/** 표 칸용: 유형 이름을 앞에 굵게, 코드는 뒤에 흐리게(한 줄) */
const codeCell = (value: string) => {
  const [code, name] = detectCodeLabel(value).split(" · ");
  return name ? (
    <span className="code-cell">
      <b>{name}</b>
      <code>{code}</code>
    </span>
  ) : (
    <span className="code-cell">
      <b>{code}</b>
    </span>
  );
};

/** 날짜는 흐리게, 시각은 진하게 한 줄로 보여 시간 순서를 빨리 훑게 한다. */
const timeCell = (value: string) => {
  const [date, time] = formatKst(value).split(" ");
  return (
    <span className="cell-time">
      <span className="cell-date">{date}</span>
      {time}
    </span>
  );
};

/** 행을 펼치면 보이는 상세. 원본 시각(ISO)과 수집 시각까지 보여준다(Cloudflare Security Events 의 펼침 상세). */
function EventDetail({ event, onFocus }: { event: SecurityEvent; onFocus?: Props["onFocus"] }) {
  const rows: [string, ReactNode][] = [
    ["이벤트 ID", <span className="cell-mono">{event.eventId}</span>],
    ["발생 시각 (KST)", formatKst(event.occurredAt)],
    ["발생 시각 (원본)", <span className="cell-mono">{event.occurredAt}</span>],
    ["수집 시각 (KST)", formatKst(event.collectedAt)],
    ["앱", `${event.appName} (${event.packageName})`],
    ["버전", <span className="cell-mono">{event.appVersion}</span>],
    ["OS", osTag(event.osType)],
    ["기기", event.device],
    ["탐지 유형", <>{codeChip(event.detectCode)} <span className="cell-mono text-secondary">{event.detectCode}</span></>]
  ];
  return (
    <div className="event-detail">
      <dl className="event-detail-grid">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {onFocus && (
        <div className="event-detail-actions">
          <Button size="small" icon={<FilterOutlined />} onClick={() => onFocus({ appId: event.appId })}>
            이 앱만 보기
          </Button>
          <Button size="small" icon={<FilterOutlined />} onClick={() => onFocus({ detectCode: event.detectCode })}>
            이 유형만 보기
          </Button>
        </div>
      )}
    </div>
  );
}

/** 좁은 화면에서는 표 대신 카드 목록으로 보여준다. */
function EventCards({ data, loading, sort, onChange }: Props) {
  const events = data?.content ?? [];
  const page = data?.page ?? 0;
  const size = data?.size ?? 10;
  return (
    <Card
      size="small"
      title="이벤트 로그"
      extra={
        <Segmented
          size="small"
          value={sort}
          options={[
            { value: "desc", label: "최신순" },
            { value: "asc", label: "오래된순" }
          ]}
          onChange={(value) => onChange(0, size, value as SortDirection)}
        />
      }
    >
      <Spin spinning={loading}>
        {events.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="조건에 맞는 이벤트가 없습니다." />
        ) : (
          <ul className="event-cards">
            {events.map((event: SecurityEvent) => (
              <li key={event.id} className="event-card">
                <div className="event-card-top">
                  <span className="event-card-id">{event.eventId}</span>
                  <span className="event-card-time">{formatKst(event.occurredAt)}</span>
                </div>
                <div className="event-card-app">
                  <strong>{event.appName}</strong>
                  {osTag(event.osType)}
                </div>
                <div className="event-card-code">{detectCodeLabel(event.detectCode)}</div>
                <div className="event-card-meta">
                  <span>{event.device}</span>
                  <span>v{event.appVersion}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Spin>
      <Pagination
        className="event-cards-pagination"
        simple
        current={page + 1}
        pageSize={size}
        total={data?.totalElements ?? 0}
        onChange={(next) => onChange(next - 1, size, sort)}
      />
    </Card>
  );
}

export default function EventTable(props: Props) {
  const { data, loading, sort, onChange, onFocus } = props;
  const wide = Grid.useBreakpoint().md;
  if (wide === false) return <EventCards {...props} />;

  return (
    <Card size="small" title="이벤트 로그">
      <Table<SecurityEvent>
        className="event-table"
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={data?.content ?? []}
        scroll={{ x: 900 }}
        expandable={{ expandedRowRender: (record) => <EventDetail event={record} onFocus={onFocus} />, expandRowByClick: true }}
        locale={{ emptyText: "조건에 맞는 이벤트가 없습니다." }}
        pagination={{
          current: (data?.page ?? 0) + 1,
          pageSize: data?.size ?? 10,
          total: data?.totalElements ?? 0,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
          showTotal: (total) => `총 ${total}건`
        }}
        onChange={(pagination, _filters, sorter) => {
          const order = Array.isArray(sorter) ? sorter[0]?.order : sorter.order;
          const nextSort: SortDirection = order === "ascend" ? "asc" : "desc";
          // 정렬이 바뀌면 첫 페이지부터 본다.
          const page = nextSort !== sort ? 0 : (pagination.current ?? 1) - 1;
          onChange(page, pagination.pageSize ?? 10, nextSort);
        }}
        columns={[
          {
            title: "발생 시각 (KST)",
            dataIndex: "occurredAt",
            width: 200,
            sorter: true,
            sortOrder: sort === "asc" ? "ascend" : "descend",
            sortDirections: ["descend", "ascend", "descend"],
            render: timeCell
          },
          {
            title: "앱",
            dataIndex: "appName",
            width: 190,
            ellipsis: true,
            render: (_: string, record) => (
              <span className="cell-strong" title={record.packageName}>
                {record.appName}
              </span>
            )
          },
          { title: "탐지 유형", dataIndex: "detectCode", width: 190, render: codeCell },
          {
            title: "OS · 기기",
            dataIndex: "osType",
            width: 210,
            render: (_: string, record) => (
              <span className="cell-os">
                {osTag(record.osType)}
                <span className="cell-device">{record.device}</span>
              </span>
            )
          },
          { title: "버전", dataIndex: "appVersion", width: 80, render: (value: string) => <span className="cell-mono cell-dim">{value}</span> },
          { title: "이벤트 ID", dataIndex: "eventId", render: (value: string) => <span className="cell-mono cell-dim">{value}</span> }
        ]}
      />
    </Card>
  );
}
