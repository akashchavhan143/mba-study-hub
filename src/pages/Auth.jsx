import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Segmented,
  Typography,
  message,
} from "antd";
import {
  BookOutlined,
  LockOutlined,
  MailOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { supabase } from "../lib/supabaseClient";

export default function Auth({
  session,
  supabaseReady,
  redirectToAdmin = false,
  redirectTo,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(() => new URLSearchParams(location.search).get("mode") === "reset" ? "reset" : "login");
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm();
  const isProtectedAdmin = redirectToAdmin || location.pathname === "/admin";
  const requestedResetDestination = new URLSearchParams(location.search).get("next");
  const resetDestination = redirectTo || (requestedResetDestination?.startsWith("/") && !requestedResetDestination.startsWith("//") && !requestedResetDestination.includes("\\") ? requestedResetDestination : isProtectedAdmin ? "/admin" : "/");

  useEffect(() => {
    if (session && mode !== "reset") navigate(redirectTo || "/admin", { replace: true });
  }, [session, mode, navigate, redirectTo]);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
    });
    return () => subscription.unsubscribe();
  }, []);

  const submit = async ({ email, password, phone_number }) => {
    if (!supabase)
      return message.error(
        "Authentication is unavailable. Configure the Supabase URL and anon key.",
      );
    setBusy(true);
    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        message.success("Password updated. You can now sign in with your new password.");
        navigate(resetDestination, { replace: true });
      } else if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { phone_number: phone_number.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          message.success("Account created. You are signed in.");
          navigate(redirectTo || "/admin", { replace: true });
        } else {
          message.success(
            "Account created. Check your email to confirm it, then sign in.",
          );
          setMode("login");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        message.success("Signed in successfully.");
        navigate(redirectTo || "/admin", { replace: true });
      }
    } catch (error) {
      message.error(error.message || "Could not authenticate.");
    } finally {
      setBusy(false);
    }
  };

  const requestPasswordReset = async () => {
    if (!supabase) return message.error("Authentication is unavailable. Configure Supabase first.");
    try {
      const { email } = await form.validateFields(["email"]);
      setBusy(true);
      const recoveryUrl = new URL("/auth", window.location.origin);
      recoveryUrl.searchParams.set("mode", "reset");
      recoveryUrl.searchParams.set("next", redirectTo || (isProtectedAdmin ? "/admin" : "/"));
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: recoveryUrl.toString(),
      });
      if (error) throw error;
      message.success("If an account uses that email, a password reset link has been sent.");
    } catch (error) {
      if (error?.errorFields) return;
      message.error(error.message || "Could not send a password reset link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <Card className="auth-card">
        <div className="auth-brand">
          <span className="auth-emblem">
            <BookOutlined />
          </span>
          <span className="auth-brand-name">MBA STUDY HUB</span>
        </div>
        <Typography.Title level={4}>
          {mode === "reset" ? "Choose a new password" :""}
        </Typography.Title>
        <Typography.Paragraph>
          {mode === "reset"
            ? "Use a new password to secure your account."
            : mode === "login"
            ? "Welcome back! Sign in to explore your MBA subjects, study notes, learning resources and more."
            : "Create an account to access your study materials and resources."}
        </Typography.Paragraph>
        {mode !== "reset" && <Segmented
          className="auth-mode"
          block
          value={mode}
          onChange={setMode}
          options={[
            { label: "Login", value: "login" },
            { label: "Register", value: "register" },
          ]}
        />}
        {!supabaseReady && (
          <Alert
            className="auth-alert"
            type="warning"
            showIcon
            message="Supabase authentication is not configured"
            description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable login and registration."
          />
        )}
        <Form form={form} layout="vertical" onFinish={submit} requiredMark={false}>
          {mode === "register" && (
            <Form.Item
              name="phone_number"
              label="Phone number"
              rules={[
                { required: true, whitespace: true, message: "Enter your phone number" },
                {
                  validator: (_, value) => {
                    const phone = String(value || "").trim();
                    const digits = phone.replace(/\D/g, "");
                    return digits.length >= 7 && digits.length <= 15 && /^\+?[\d\s().-]+$/.test(phone)
                      ? Promise.resolve()
                      : Promise.reject(new Error("Enter a valid phone number with 7 to 15 digits"));
                  },
                },
              ]}
            >
              <Input
                type="tel"
                inputMode="tel"
                prefix={<UserOutlined />}
                autoComplete="tel"
                placeholder="+91 98765 43210"
              />
            </Form.Item>
          )}
          {mode !== "reset" && <Form.Item
            name="email"
            label="Email address"
            rules={[
              { required: true, message: "Enter your email address" },
              { type: "email", message: "Enter a valid email address" },
            ]}
          >
            <Input prefix={<MailOutlined />} autoComplete="email" placeholder="you@example.com" />
          </Form.Item>}
          <Form.Item
            name="password"
            label={mode === "reset" ? "New password" : "Password"}
            rules={[
              { required: true, message: "Enter your password" },
              ...(mode === "register"
                ? [{ min: 6, message: "Use at least 6 characters" }]
                : mode === "reset"
                  ? [{ min: 8, message: "Use at least 8 characters" }]
                  : []),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder="Enter password"
            />
          </Form.Item>
          {(mode === "register" || mode === "reset") && (
            <Form.Item
              name="confirmPassword"
              label={mode === "reset" ? "Confirm new password" : "Confirm password"}
              dependencies={["password"]}
              rules={[
                { required: true, message: "Confirm your password" },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    return !value || getFieldValue("password") === value
                      ? Promise.resolve()
                      : Promise.reject(new Error("Passwords do not match"));
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<UserOutlined />}
                autoComplete="new-password"
                placeholder="Repeat password"
              />
            </Form.Item>
          )}
          {mode === "login" && <div className="auth-forgot-row"><Button type="link" disabled={busy} onClick={requestPasswordReset}>Forgot password?</Button></div>}
          <Button type="primary" htmlType="submit" block loading={busy}>
            {mode === "login" ? "Sign in" : mode === "reset" ? "Update password" : "Create account"}
          </Button>
        </Form>
        {!isProtectedAdmin && (
          <Link className="auth-home-link" to="/">
            Back to the study hub
          </Link>
        )}
      </Card>
    </main>
  );
}
