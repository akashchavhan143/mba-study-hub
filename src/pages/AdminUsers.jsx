import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Select, Space, Spin, Table, Tag, Typography, message } from 'antd';
import { ReloadOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { supabase } from '../lib/supabaseClient';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState();
  const [error, setError] = useState('');

  const reload = async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [profilesResult, rolesResult] = await Promise.all([
        supabase.from('user_profiles').select('user_id,email,display_name,phone_number,created_at').order('created_at', { ascending: false }),
        supabase.from('user_roles').select('user_id,role'),
      ]);
      if (profilesResult.error) throw profilesResult.error;
      if (rolesResult.error) throw rolesResult.error;
      const roleByUser = new Map((rolesResult.data || []).map(row => [row.user_id, row.role]));
      setUsers((profilesResult.data || []).map(profile => ({ ...profile, role: roleByUser.get(profile.user_id) || 'user' })));
    } catch (loadError) {
      setError(loadError.message || 'Could not load registered users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter(user => (!roleFilter || user.role === roleFilter) && (!query || [user.email, user.display_name, user.phone_number, user.user_id].some(value => value?.toLowerCase().includes(query))));
  }, [users, search, roleFilter]);

  const columns = [
    { title: 'User', key: 'user', render: (_, row) => <span className="admin-user-primary">{row.display_name || row.email || 'Unnamed user'}{row.display_name && <small>{row.email}</small>}</span> },
    { title: 'Phone number', dataIndex: 'phone_number', key: 'phone_number', render: value => value || <Typography.Text type="secondary">Not provided</Typography.Text> },
    { title: 'Role', dataIndex: 'role', key: 'role', width: 120, render: role => <Tag color={role === 'admin' ? 'magenta' : 'default'}>{role === 'admin' ? 'ADMIN' : 'USER'}</Tag> },
    { title: 'Joined', dataIndex: 'created_at', key: 'created_at', width: 150, render: date => date ? new Date(date).toLocaleDateString() : '—' },
    { title: 'User ID', dataIndex: 'user_id', key: 'user_id', width: 270, render: id => <Typography.Text copyable={{ text: id }} code>{id}</Typography.Text> },
  ];

  return (
    <section className="admin-manager admin-users-manager">
      <div className="admin-record-heading">
        <div><Typography.Title level={4}><TeamOutlined /> Registered users</Typography.Title><Typography.Text type="secondary">Read-only directory of accounts and their current roles.</Typography.Text></div>
        <Space><Tag color="blue">{users.length} users</Tag><Button icon={<ReloadOutlined />} onClick={reload}>Refresh</Button></Space>
      </div>
      <Card className="admin-users-filters" size="small">
        <Input allowClear prefix={<SearchOutlined />} placeholder="Search name, email, phone, or user ID" value={search} onChange={event => setSearch(event.target.value)} />
        <Select allowClear placeholder="All roles" value={roleFilter} options={[{ value: 'admin', label: 'Admins' }, { value: 'user', label: 'Users' }]} onChange={setRoleFilter} />
      </Card>
      {error && <Alert className="study-materials-error" type="error" showIcon message="Could not load users" description={error} action={<Button size="small" onClick={reload}>Retry</Button>} />}
      <Card className="admin-users-table-card" loading={loading}>
        {!loading && visibleUsers.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={search || roleFilter ? 'No users match these filters.' : 'No registered users found.'} /> : <Table rowKey="user_id" size="small" columns={columns} dataSource={visibleUsers} pagination={{ pageSize: 10, showSizeChanger: true }} scroll={{ x: 850 }} />}
      </Card>
      <Typography.Paragraph className="admin-users-privacy" type="secondary">User directory access is restricted by Supabase RLS to administrators. Profile information is synchronized from Supabase Auth.</Typography.Paragraph>
    </section>
  );
}
