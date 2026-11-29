import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Segmented, Typography, message } from 'antd';
import { BookOutlined, LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import { supabase } from '../lib/supabaseClient';

export default function Auth({ session, supabaseReady, redirectToAdmin = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const isProtectedAdmin = redirectToAdmin || location.pathname === '/admin';

  useEffect(() => {
    if (session) navigate('/admin', { replace: true });
  }, [session, navigate]);

  const submit = async ({ email, password }) => {
    if (!supabase) return message.error('Authentication is unavailable. Configure the Supabase URL and anon key.');
    setBusy(true);
    try {
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          message.success('Account created. You are signed in.');
          navigate('/admin', { replace: true });
        } else {
          message.success('Account created. Check your email to confirm it, then sign in.');
          setMode('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        message.success('Signed in successfully.');
        navigate('/admin', { replace: true });
      }
    } catch (error) {
      message.error(error.message || 'Could not authenticate.');
    } finally { setBusy(false); }
  };

  return <main className="auth-page">
    <Card className="auth-card">
      <div className="auth-emblem"><BookOutlined /></div>
      <span className="admin-eyebrow">MBA STUDY HUB</span>
      <Typography.Title level={2}>{isProtectedAdmin ? 'Sign in to Admin' : 'Welcome'}</Typography.Title>
      <Typography.Paragraph>{mode === 'login' ? 'Sign in to manage semesters, subjects and study material.' : 'Create an account to access the admin workspace.'}</Typography.Paragraph>
      <Segmented className="auth-mode" block value={mode} onChange={setMode} options={[{ label: 'Login', value: 'login' }, { label: 'Register', value: 'register' }]} />
      {!supabaseReady && <Alert className="auth-alert" type="warning" showIcon message="Supabase authentication is not configured" description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable login and registration." />}
      <Form layout="vertical" onFinish={submit} requiredMark={false}>
        <Form.Item name="email" label="Email address" rules={[{ required: true, message: 'Enter your email address' }, { type: 'email', message: 'Enter a valid email address' }]}><Input prefix={<MailOutlined />} autoComplete="email" placeholder="you@example.com" /></Form.Item>
        <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Enter your password' }, ...(mode === 'register' ? [{ min: 6, message: 'Use at least 6 characters' }] : [])]}><Input.Password prefix={<LockOutlined />} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder="Enter password" /></Form.Item>
        {mode === 'register' && <Form.Item name="confirmPassword" label="Confirm password" dependencies={['password']} rules={[{ required: true, message: 'Confirm your password' }, ({ getFieldValue }) => ({ validator(_, value) { return !value || getFieldValue('password') === value ? Promise.resolve() : Promise.reject(new Error('Passwords do not match')); } })]}><Input.Password prefix={<UserOutlined />} autoComplete="new-password" placeholder="Repeat password" /></Form.Item>}
        <Button type="primary" htmlType="submit" block loading={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
      </Form>
      {!isProtectedAdmin && <Link className="auth-home-link" to="/">Back to the study hub</Link>}
    </Card>
  </main>;
}
