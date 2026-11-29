import { Card, Table, Tag } from "antd";
import type { EventPage, SecurityEvent, SortDirection } from "../../api/types";
import { detectCodeLabel, formatKst, OS_LABEL } from "../../utils/format";

interface Props {
  data: EventPage | null;
  loading: boolean;
  sort: SortDirection;
  onChange(page: number, size: number, sort: SortDirection): void;
}

export default function EventTable({ data, loading, sort, onChange }: Props) {
  return (
    <Card size="small" title="이벤트 로그">
      <Table<SecurityEvent>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={data?.content ?? []}
        scroll={{ x: 900 }}
        locale={{ emptyText: "조건에 맞는 이벤트가 없습니다." }}
        pagination={{
          current: (data?.page ?? 0) + 1,
          pageSize: data?.size ?? 20,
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
          onChange(page, pagination.pageSize ?? 20, nextSort);
        }}
        columns={[
          {
            title: "발생 시각 (KST)",
            dataIndex: "occurredAt",
            width: 170,
            sorter: true,
            sortOrder: sort === "asc" ? "ascend" : "descend",
            sortDirections: ["descend", "ascend", "descend"],
            render: (value: string) => formatKst(value)
          },
          { title: "이벤트 ID", dataIndex: "eventId", width: 110 },
          {
            title: "앱",
            dataIndex: "appName",
            render: (_: string, record) => (
              <>
                <div>{record.appName}</div>
                <div className="text-secondary">{record.packageName}</div>
              </>
            )
          },
          { title: "버전", dataIndex: "appVersion", width: 80 },
          {
            title: "OS",
            dataIndex: "osType",
            width: 90,
            render: (value: string) => <Tag color={value === "ios" ? "geekblue" : "green"}>{OS_LABEL[value] ?? value}</Tag>
          },
          { title: "기기", dataIndex: "device", width: 120 },
          { title: "탐지 유형", dataIndex: "detectCode", width: 170, render: (value: string) => detectCodeLabel(value) }
        ]}
      />
    </Card>
  );
}
