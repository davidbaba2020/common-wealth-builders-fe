import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { noticeApi } from '../../api/services';
import { DataTable } from '../../components/common/DataTable';
import { format } from 'date-fns';

const PAGE_SIZE = 10;

export default function PublicNotices() {
  const [page, setPage] = useState(0);

  const { data: allNotices = [], isLoading } = useQuery({
    queryKey: ['public-notices'],
    queryFn: () => noticeApi.getPublic(0),
  });

  const totalPages = Math.max(1, Math.ceil(allNotices.length / PAGE_SIZE));
  const pagedNotices = allNotices.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const columns = [
    { header: 'ID', accessor: 'id' },
    { header: 'Title', accessor: 'title' },
    { header: 'Type', accessor: 'type' },
    {
      header: 'Date',
      accessor: 'createdDate',
      cell: (v: string) => format(new Date(v), 'dd/MM/yyyy'),
    },
    {
      header: 'Pinned',
      accessor: 'pinned',
      cell: (_: any, row: any) => (row?.pinned ? '📌' : '—'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notices</h1>
      </div>

      <DataTable
        columns={columns}
        data={pagedNotices}
        loading={isLoading}
        pagination={{
          page,
          totalPages,
          onPageChange: setPage,
        }}
      />
    </div>
  );
}