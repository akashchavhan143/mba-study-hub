import React, { useEffect, useState } from 'react';
import { Alert, Avatar, Button, Descriptions, Form, Input, Modal, Space, Spin, Tag, Typography, message } from 'antd';
import { EditOutlined, MailOutlined, PhoneOutlined, UserOutlined } from '@ant-design/icons';
import { supabase } from '../lib/supabaseClient';

function validPhone(value) {
  const phone = String(value || '').trim();
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^\+?[\d\s().-]+$/.test(phone);
}

export default function UserProfileModal({ open, onClose, user, role }) {
  const [form] = Form.useForm();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    const fallback = {
      email: user.email || '',
      display_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
      phone_number: user.user_metadata?.phone_number || '',
      created_at: user.created_at,
    };
    setProfile(fallback);
    setLoadError('');
    setEditing(false);
    setLoading(true);
    form.setFieldsValue({ full_name: fallback.display_name, phone_number: fallback.phone_number });
    supabase?.from('user_profiles')
      .select('email,display_name,phone_number,created_at')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setLoadError(error.message || 'Could not load the profile record.');
        if (data) {
          setProfile(data);
          form.setFieldsValue({ full_name: data.display_name || '', phone_number: data.phone_number || '' });
        }
      })
      .catch(error => { if (active) setLoadError(error.message || 'Could not load the profile record.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, user?.id]);

  const startEditing = () => {
    form.setFieldsValue({ full_name: profile?.display_name || '', phone_number: profile?.phone_number || '' });
    setEditing(true);
  };

  const saveProfile = async values => {
    if (!supabase) return message.error('Supabase is not configured.');
    setSaving(true);
    try {
      const metadata = {
        ...(user.user_metadata || {}),
        full_name: values.full_name.trim(),
        phone_number: values.phone_number.trim(),
      };
      const { data, error } = await supabase.auth.updateUser({ data: metadata });
      if (error) throw error;
      const nextProfile = {
        ...profile,
        email: data.user?.email || user.email,
        display_name: data.user?.user_metadata?.full_name || metadata.full_name,
        phone_number: data.user?.user_metadata?.phone_number || metadata.phone_number,
      };
      setProfile(nextProfile);
      setEditing(false);
      message.success('Profile updated.');
    } catch (error) {
      message.error(error.message || 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      className="user-profile-modal"
      title={null}
      open={open}
      onCancel={onClose}
      footer={null}
      width={460}
      destroyOnClose
    >
      {loading && !profile ? <div className="user-profile-loading"><Spin /></div> : <>
        <div className="user-profile-heading">
          <Avatar size={56} icon={<UserOutlined />} />
          <div><Typography.Title level={4}>Your profile</Typography.Title><Tag color={role === 'admin' ? 'magenta' : 'blue'}>{role === 'admin' ? 'ADMIN' : 'USER'}</Tag></div>
        </div>
        {loadError && <Alert className="user-profile-alert" type="warning" showIcon message="Using account details" description="The saved profile could not be loaded. You can still edit the details below." />}
        {editing ? (
          <Form form={form} layout="vertical" onFinish={saveProfile} requiredMark={false}>
            <Form.Item name="full_name" label="Name" rules={[{ required: true, whitespace: true, message: 'Enter your name' }, { max: 100, message: 'Name must be 100 characters or fewer' }]}>
              <Input prefix={<UserOutlined />} autoComplete="name" placeholder="Your name" />
            </Form.Item>
            <Form.Item name="phone_number" label="Phone number" rules={[{ required: true, whitespace: true, message: 'Enter your phone number' }, { validator: (_, value) => validPhone(value) ? Promise.resolve() : Promise.reject(new Error('Enter a valid phone number with 7 to 15 digits')) }]}>
              <Input type="tel" inputMode="tel" prefix={<PhoneOutlined />} autoComplete="tel" placeholder="+91 98765 43210" />
            </Form.Item>
            <Space className="user-profile-actions">
              <Button onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving}>Save profile</Button>
            </Space>
          </Form>
        ) : (
          <>
            <Descriptions className="user-profile-details" column={1} size="small">
              <Descriptions.Item label={<><UserOutlined /> Name</>}>{profile?.display_name || 'Add your name'}</Descriptions.Item>
              <Descriptions.Item label={<><MailOutlined /> Email</>}>{profile?.email || user?.email || '—'}</Descriptions.Item>
              <Descriptions.Item label={<><PhoneOutlined /> Phone</>}>{profile?.phone_number || 'Add your phone number'}</Descriptions.Item>
              <Descriptions.Item label="Member since">{profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}</Descriptions.Item>
            </Descriptions>
            <Button block icon={<EditOutlined />} onClick={startEditing}>Edit profile</Button>
          </>
        )}
      </>}
    </Modal>
  );
}
